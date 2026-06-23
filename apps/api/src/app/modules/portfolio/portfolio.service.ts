import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { StocksService } from '../stocks/stocks.service';

@Injectable()
export class PortfolioService {
  constructor(private prisma: PrismaService, private stocks: StocksService) {}

  async listPortfolios(userId: string) {
    return this.prisma.portfolio.findMany({
      where: { userId },
      include: { positions: true, _count: { select: { transactions: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  async getPortfolio(id: string, userId: string) {
    const portfolio = await this.prisma.portfolio.findFirst({
      where: { id, userId },
      include: { positions: true, transactions: { orderBy: { executedAt: 'desc' }, take: 50 } },
    });
    if (!portfolio) throw new NotFoundException('Portfolio not found');
    return portfolio;
  }

  async create(userId: string, data: { name: string; currency?: string }) {
    return this.prisma.portfolio.create({ data: { ...data, userId } });
  }

  async addPosition(portfolioId: string, userId: string, data: {
    ticker: string; shares: number; price: number; fees?: number;
  }) {
    await this.assertOwnership(portfolioId, userId);

    const { ticker, shares, price, fees = 0 } = data;

    // Record transaction
    await this.prisma.transaction.create({
      data: {
        portfolioId,
        ticker: ticker.toUpperCase(),
        type: 'BUY',
        shares: shares,
        price,
        fees,
        executedAt: new Date(),
      },
    });

    // Upsert position with updated average cost
    const existing = await this.prisma.portfolioPosition.findUnique({
      where: { portfolioId_ticker: { portfolioId, ticker: ticker.toUpperCase() } },
    });

    if (existing) {
      const totalShares = Number(existing.shares) + shares;
      const newAvg = (Number(existing.avgCostBasis) * Number(existing.shares) + price * shares) / totalShares;
      return this.prisma.portfolioPosition.update({
        where: { portfolioId_ticker: { portfolioId, ticker: ticker.toUpperCase() } },
        data: { shares: totalShares, avgCostBasis: newAvg },
      });
    }

    return this.prisma.portfolioPosition.create({
      data: { portfolioId, ticker: ticker.toUpperCase(), shares, avgCostBasis: price },
    });
  }

  async removePosition(portfolioId: string, userId: string, ticker: string) {
    await this.assertOwnership(portfolioId, userId);
    await this.prisma.portfolioPosition.delete({
      where: { portfolioId_ticker: { portfolioId, ticker: ticker.toUpperCase() } },
    });
  }

  async calculatePnL(portfolioId: string, userId: string) {
    const portfolio = await this.getPortfolio(portfolioId, userId);
    const tickers = portfolio.positions.map((p: any) => p.ticker);

    if (tickers.length === 0) return { positions: [], summary: { totalValue: 0, totalCost: 0, totalGain: 0, totalGainPct: 0 } };

    // Batch fetch quotes
    const quotes = await Promise.allSettled(tickers.map((t: any) => this.stocks.getQuote(t)));

    const positions = portfolio.positions.map((pos: any, i: number) => {
      const quote = quotes[i].status === 'fulfilled' ? quotes[i].value : null;
      const currentPrice = quote?.price ?? Number(pos.avgCostBasis);
      const shares       = Number(pos.shares);
      const costBasis    = Number(pos.avgCostBasis);
      const currentValue = currentPrice * shares;
      const costValue    = costBasis * shares;
      const gain         = currentValue - costValue;
      const gainPct      = costValue > 0 ? (gain / costValue) * 100 : 0;

      return {
        ticker:    pos.ticker,
        shares,
        avgCost:   costBasis,
        currentPrice,
        currentValue,
        costValue,
        gain,
        gainPct:   Math.round(gainPct * 100) / 100,
        dayChange: quote?.changePercent ?? 0,
        weight:    0, // calculated below
      };
    });

    const totalValue = positions.reduce((s: number, p: any) => s + p.currentValue, 0);
    const totalCost  = positions.reduce((s: number, p: any) => s + p.costValue, 0);
    const totalGain  = totalValue - totalCost;

    // Add weights
    positions.forEach((p: any) => {
      p.weight = totalValue > 0 ? Math.round((p.currentValue / totalValue) * 10000) / 100 : 0;
    });

    return {
      positions: positions.sort((a: any, b: any) => b.currentValue - a.currentValue),
      summary: {
        totalValue: Math.round(totalValue * 100) / 100,
        totalCost:  Math.round(totalCost * 100) / 100,
        totalGain:  Math.round(totalGain * 100) / 100,
        totalGainPct: totalCost > 0 ? Math.round((totalGain / totalCost) * 10000) / 100 : 0,
        positions: positions.length,
      },
    };
  }

  async importCsv(portfolioId: string, userId: string, csv: string) {
    await this.assertOwnership(portfolioId, userId);
    const rows = csv.trim().split('\n').slice(1); // skip header
    const results: Array<{ row: number; status: string; error?: string }> = [];

    for (let i = 0; i < rows.length; i++) {
      const cols = rows[i].split(',').map((c) => c.trim().replace(/"/g, ''));
      try {
        const [ticker, shares, price, date] = cols;
        await this.addPosition(portfolioId, userId, {
          ticker, shares: parseFloat(shares), price: parseFloat(price),
        });
        results.push({ row: i + 2, status: 'imported' });
      } catch (e: any) {
        results.push({ row: i + 2, status: 'error', error: e.message });
      }
    }

    return { imported: results.filter((r) => r.status === 'imported').length, results };
  }

  private async assertOwnership(portfolioId: string, userId: string) {
    const portfolio = await this.prisma.portfolio.findFirst({ where: { id: portfolioId, userId } });
    if (!portfolio) throw new ForbiddenException('Portfolio not found or access denied');
  }
}
