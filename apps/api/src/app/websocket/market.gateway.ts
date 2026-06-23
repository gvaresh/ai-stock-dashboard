import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  MessageBody,
  ConnectedSocket,
  WsException,
} from '@nestjs/websockets';
import { Logger, UseGuards } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { Interval } from '@nestjs/schedule';
import { EventEmitter2 } from '@nestjs/event-emitter';

interface ClientState {
  userId: string;
  subscribedTickers: Set<string>;
  lastPing: Date;
}

@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:4200',
    credentials: true,
  },
  namespace: '/market',
  transports: ['websocket', 'polling'],
})
export class MarketGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(MarketGateway.name);
  private clients = new Map<string, ClientState>();

  constructor(
    private jwt: JwtService,
    private events: EventEmitter2,
  ) {}

  afterInit(server: Server) {
    this.logger.log('⚡ Market WebSocket gateway initialized');
    server.use(this.authMiddleware.bind(this));
  }

  private authMiddleware(socket: Socket, next: (err?: Error) => void) {
    try {
      const token =
        socket.handshake.auth.token ||
        socket.handshake.headers.authorization?.replace('Bearer ', '');

      if (!token) throw new WsException('Missing auth token');
      const payload = this.jwt.verify(token, { secret: process.env.JWT_SECRET });
      (socket as any).userId = payload.sub;
      next();
    } catch {
      next(new Error('Authentication failed'));
    }
  }

  handleConnection(socket: Socket) {
    const userId = (socket as any).userId;
    this.clients.set(socket.id, {
      userId,
      subscribedTickers: new Set(),
      lastPing: new Date(),
    });
    this.logger.log(`Client connected: ${socket.id} (user: ${userId})`);

    // Send welcome with market status
    socket.emit('connected', {
      message: 'Connected to AI Stock Dashboard',
      marketOpen: this.isMarketOpen(),
      timestamp: new Date().toISOString(),
    });
  }

  handleDisconnect(socket: Socket) {
    this.clients.delete(socket.id);
    this.logger.log(`Client disconnected: ${socket.id}`);
  }

  // ─── Subscription Management ──────────────────────────────────────────────

  @SubscribeMessage('subscribe:ticker')
  handleSubscribeTicker(
    @ConnectedSocket() socket: Socket,
    @MessageBody() data: { tickers: string[] },
  ) {
    const state = this.clients.get(socket.id);
    if (!state) return;

    data.tickers.forEach((t) => {
      state.subscribedTickers.add(t.toUpperCase());
      socket.join(`ticker:${t.toUpperCase()}`);
    });

    this.logger.debug(`${socket.id} subscribed to: ${data.tickers.join(', ')}`);
    return { event: 'subscribed', tickers: [...state.subscribedTickers] };
  }

  @SubscribeMessage('unsubscribe:ticker')
  handleUnsubscribeTicker(
    @ConnectedSocket() socket: Socket,
    @MessageBody() data: { tickers: string[] },
  ) {
    const state = this.clients.get(socket.id);
    if (!state) return;

    data.tickers.forEach((t) => {
      state.subscribedTickers.delete(t.toUpperCase());
      socket.leave(`ticker:${t.toUpperCase()}`);
    });
  }

  @SubscribeMessage('subscribe:alerts')
  handleSubscribeAlerts(@ConnectedSocket() socket: Socket) {
    const state = this.clients.get(socket.id);
    if (!state) return;
    socket.join(`alerts:${state.userId}`);
  }

  @SubscribeMessage('ping')
  handlePing(@ConnectedSocket() socket: Socket) {
    const state = this.clients.get(socket.id);
    if (state) state.lastPing = new Date();
    return { event: 'pong', timestamp: new Date().toISOString() };
  }

  // ─── Broadcast Methods (called from other services) ───────────────────────

  broadcastQuote(ticker: string, quote: any) {
    this.server.to(`ticker:${ticker}`).emit('quote:update', { ticker, ...quote, ts: Date.now() });
  }

  broadcastAlert(userId: string, alert: any) {
    this.server.to(`alerts:${userId}`).emit('alert:triggered', alert);
  }

  broadcastInsiderFiling(filing: any) {
    this.server.emit('insider:filing', filing);
  }

  broadcastBreakingNews(news: any) {
    this.server.emit('news:breaking', news);
  }

  // ─── Scheduled Market Data Pushes ────────────────────────────────────────

  @Interval(30_000) // Every 30 seconds during market hours
  async pushQuoteUpdates() {
    if (!this.isMarketOpen()) return;

    // Collect all subscribed tickers across clients
    const allTickers = new Set<string>();
    this.clients.forEach((state) => state.subscribedTickers.forEach((t) => allTickers.add(t)));

    if (allTickers.size === 0) return;

    // Emit price simulation (in production: fetch from Polygon WebSocket feed)
    allTickers.forEach((ticker) => {
      const mockChange = (Math.random() - 0.5) * 0.5;
      this.server.to(`ticker:${ticker}`).emit('quote:tick', {
        ticker,
        changePercent: mockChange,
        timestamp: Date.now(),
      });
    });
  }

  @Interval(60_000)
  broadcastMarketStatus() {
    this.server.emit('market:status', {
      isOpen: this.isMarketOpen(),
      connectedClients: this.clients.size,
      timestamp: new Date().toISOString(),
    });
  }

  @Interval(300_000) // Prune stale connections every 5 min
  pruneStaleClients() {
    const cutoff = new Date(Date.now() - 10 * 60 * 1000); // 10 min stale
    this.clients.forEach((state, socketId) => {
      if (state.lastPing < cutoff) {
        this.server.sockets.sockets.get(socketId)?.disconnect(true);
        this.clients.delete(socketId);
      }
    });
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────

  private isMarketOpen(): boolean {
    const now = new Date();
    const nyTime = new Date(now.toLocaleString('en-US', { timeZone: 'America/New_York' }));
    const day = nyTime.getDay();
    const hour = nyTime.getHours();
    const min = nyTime.getMinutes();
    const timeMinutes = hour * 60 + min;

    return day >= 1 && day <= 5 && timeMinutes >= 570 && timeMinutes < 960; // 9:30–16:00 ET
  }
}
