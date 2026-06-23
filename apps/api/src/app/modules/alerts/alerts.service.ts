import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Cron, CronExpression } from '@nestjs/schedule';
import * as nodemailer from 'nodemailer';
import { ConfigService } from '@nestjs/config';

interface AlertCondition {
  field: 'price' | 'percent_change' | 'volume' | 'rsi' | 'macd_cross' | 'ai_score' | 'week52';
  operator: 'gte' | 'lte' | 'equals' | 'crosses_above' | 'crosses_below';
  value: number;
}

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);
  private mailer!: nodemailer.Transporter;

  constructor(
    private prisma: PrismaService,
    private events: EventEmitter2,
    private config: ConfigService,
  ) {
    this.initMailer();
  }

  private initMailer() {
    const smtp = this.config.get('apiKeys.smtp');
    if (!smtp?.host) return;
    this.mailer = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: { user: smtp.user, pass: smtp.pass },
    });
  }

  async listAlerts(userId: string) {
    return this.prisma.alert.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createAlert(userId: string, data: {
    ticker?: string;
    type: string;
    conditions: AlertCondition[];
    channels: string[];
  }) {
    return this.prisma.alert.create({
      data: {
        userId,
        ticker: data.ticker?.toUpperCase(),
        type: data.type as any,
        conditions: data.conditions as any,
        channels: data.channels,
        isActive: true,
      },
    });
  }

  async updateAlert(id: string, userId: string, data: { isActive?: boolean; conditions?: any }) {
    await this.assertOwnership(id, userId);
    return this.prisma.alert.update({ where: { id }, data });
  }

  async deleteAlert(id: string, userId: string) {
    await this.assertOwnership(id, userId);
    await this.prisma.alert.delete({ where: { id } });
  }

  // ─── Alert Evaluation (runs on schedule) ─────────────────────────────────

  @Cron(CronExpression.EVERY_MINUTE)
  async evaluateAlerts() {
    if (!this.isMarketOpen()) return;

    const alerts = await this.prisma.alert.findMany({
      where: { isActive: true },
      include: { user: { select: { email: true } } },
    });

    if (alerts.length === 0) return;

    // Group by ticker for batch evaluation
    const byTicker = new Map<string, typeof alerts>();
    alerts.forEach((a: (typeof alerts)[number]) => {
      const key = a.ticker || '_global';
      byTicker.set(key, [...(byTicker.get(key) ?? []), a]);
    });

    for (const [ticker, tickerAlerts] of byTicker) {
      // In production: pull live quote from Polygon WebSocket cache
      // For now we'll skip the actual evaluation and just log
      this.logger.debug(`Evaluating ${tickerAlerts.length} alerts for ${ticker}`);
    }
  }

  async triggerAlert(alertId: string, triggerData: Record<string, unknown>) {
    const alert = await this.prisma.alert.findUnique({
      where: { id: alertId },
      include: { user: { select: { email: true } } },
    });
    if (!alert) return;

    // Mark as triggered
    await this.prisma.alert.update({
      where: { id: alertId },
      data: { triggeredAt: new Date(), isActive: false },
    });

    // WebSocket push
    this.events.emit('alert.triggered', {
      userId: alert.userId,
      alertId,
      ticker: alert.ticker,
      type: alert.type,
      ...triggerData,
    });

    // Email delivery
    if (alert.channels.includes('email') && alert.user.email) {
      await this.sendAlertEmail(alert.user.email, alert, triggerData);
    }
  }

  private async sendAlertEmail(
    email: string,
    alert: any,
    data: Record<string, unknown>,
  ) {
    if (!this.mailer) return;

    const smtp = this.config.get('apiKeys.smtp');
    const subject = `🚨 Alert Triggered: ${alert.ticker || 'Market'} — ${alert.type}`;
    const html = `
      <div style="font-family:monospace;background:#060C16;color:#EDF2FF;padding:24px;border-radius:8px">
        <h2 style="color:#00C4FF;margin:0 0 16px">AI Stock Dashboard Alert</h2>
        <p><strong>Ticker:</strong> ${alert.ticker || 'N/A'}</p>
        <p><strong>Type:</strong> ${alert.type}</p>
        <p><strong>Triggered:</strong> ${new Date().toLocaleString()}</p>
        <pre style="background:#0A1220;padding:12px;border-radius:4px;color:#8895AE">${JSON.stringify(data, null, 2)}</pre>
        <p style="color:#4B5A72;font-size:12px;margin-top:16px">AI Stock Dashboard — Manage alerts at your dashboard</p>
      </div>
    `;

    try {
      await this.mailer.sendMail({ from: smtp.from, to: email, subject, html });
      this.logger.log(`Alert email sent to ${email}`);
    } catch (err: unknown) {
      this.logger.error(`Alert email failed: ${(err as Error).message}`);
    }
  }

  private async assertOwnership(id: string, userId: string) {
    const alert = await this.prisma.alert.findFirst({ where: { id, userId } });
    if (!alert) throw new ForbiddenException('Alert not found or access denied');
  }

  private isMarketOpen(): boolean {
    const now = new Date();
    const ny = new Date(now.toLocaleString('en-US', { timeZone: 'America/New_York' }));
    const day = ny.getDay();
    const mins = ny.getHours() * 60 + ny.getMinutes();
    return day >= 1 && day <= 5 && mins >= 570 && mins < 960;
  }
}
