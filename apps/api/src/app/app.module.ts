import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { WinstonModule } from 'nest-winston';
import { ScheduleModule } from '@nestjs/schedule';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { AuthModule } from './modules/auth/auth.module';
import { StocksModule } from './modules/stocks/stocks.module';
import { AiModule } from './modules/ai/ai.module';
import { NewsModule } from './modules/news/news.module';
import { MarketIntelligenceModule } from './modules/market-intelligence/market-intelligence.module';
import { PortfolioModule } from './modules/portfolio/portfolio.module';
import { AlertsModule } from './modules/alerts/alerts.module';
import { ScreenerModule } from './modules/screener/screener.module';
import { WatchlistModule } from './modules/watchlist/watchlist.module';
import { PrismaModule } from './prisma/prisma.module';
import { WebSocketModule } from './websocket/websocket.module';
import { appConfig, authConfig, apiKeysConfig, aiConfig } from './config/app.config';
import { createWinstonOptions } from './config/logger.config';

@Module({
  imports: [
    // ─── Config ──────────────────────────────────────────────────────
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, authConfig, apiKeysConfig, aiConfig],
      envFilePath: ['.env.local', '.env'],
      cache: true,
    }),

    // ─── Logging ─────────────────────────────────────────────────────
    WinstonModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => createWinstonOptions(config),
    }),

    // ─── Rate Limiting ───────────────────────────────────────────────
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [
          {
            name: 'default',
            ttl: config.get('THROTTLE_TTL', 60) * 1000,
            limit: config.get('THROTTLE_LIMIT', 100),
          },
          {
            name: 'ai',
            ttl: 60_000,
            limit: config.get('AI_THROTTLE_LIMIT', 20),
          },
        ],
      }),
    }),

    // ─── Scheduling & Events ─────────────────────────────────────────
    ScheduleModule.forRoot(),
    EventEmitterModule.forRoot({ wildcard: true, delimiter: '.', maxListeners: 20 }),

    // ─── Core Modules ────────────────────────────────────────────────
    PrismaModule,
    WebSocketModule,

    // ─── Feature Modules ─────────────────────────────────────────────
    AuthModule,
    StocksModule,
    AiModule,
    NewsModule,
    MarketIntelligenceModule,
    PortfolioModule,
    AlertsModule,
    ScreenerModule,
    WatchlistModule,
  ],
})
export class AppModule {}
