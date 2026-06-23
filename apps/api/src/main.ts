import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app/app.module';
import * as helmet from 'helmet';
import * as compression from 'compression';
import * as cookieParser from 'cookie-parser';
import { HttpExceptionFilter } from './app/common/filters/http-exception.filter';
import { LoggingInterceptor } from './app/common/interceptors/logging.interceptor';
import { TransformInterceptor } from './app/common/interceptors/transform.interceptor';
import { createLogger } from './app/config/logger.config';

async function bootstrap() {
  const logger = createLogger('Bootstrap');
  const app = await NestFactory.create(AppModule, {
    logger: createLogger('NestApplication'),
    cors: false,
  });

  // ─── Security Middleware ───────────────────────────────────────────
  app.use(
    (helmet as any).default({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", 'https://s3.tradingview.com'],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: [
            "'self'",
            'wss:',
            'ws:',
            'https://api.anthropic.com',
            'https://generativelanguage.googleapis.com',
            'https://api.openai.com',
            'https://api.polygon.io',
          ],
          frameSrc: ["'self'", 'https://s3.tradingview.com'],
        },
      },
      crossOriginEmbedderPolicy: false,
      hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
    }),
  );

  app.use((compression as any)());
  app.use((cookieParser as any)(process.env.COOKIE_SECRET));

  // ─── CORS ─────────────────────────────────────────────────────────
  const allowedOrigins = [
    process.env.FRONTEND_URL || 'http://localhost:4200',
    ...(process.env.EXTRA_ORIGINS?.split(',') ?? []),
  ];

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
    exposedHeaders: ['X-RateLimit-Remaining'],
  });

  // ─── API Versioning ────────────────────────────────────────────────
  app.enableVersioning({ type: VersioningType.URI });
  app.setGlobalPrefix('api');

  // ─── Validation ───────────────────────────────────────────────────
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: { enableImplicitConversion: true },
      stopAtFirstError: true,
    }),
  );

  // ─── Global Filters & Interceptors ────────────────────────────────
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new LoggingInterceptor(), new TransformInterceptor());

  // ─── Swagger (Dev only) ───────────────────────────────────────────
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('AI Stock Dashboard API')
      .setDescription(
        'AI-powered stock market intelligence platform — 70+ features across 9 modules',
      )
      .setVersion('1.0')
      .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'access-token')
      .addCookieAuth('refresh_token')
      .addTag('auth', 'Authentication & session management')
      .addTag('stocks', 'Stock quotes, fundamentals, technicals')
      .addTag('ai', 'AI scoring, summaries, price targets')
      .addTag('news', 'News feed, sentiment, analyst ratings')
      .addTag('market-intelligence', 'Block trades, insiders, institutional 13F')
      .addTag('portfolio', 'Portfolio tracking & P&L')
      .addTag('screener', 'Multi-filter stock screener')
      .addTag('alerts', 'Price & signal alerts')
      .addTag('watchlist', 'Watchlist management')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    });
    logger.log(`📚 Swagger: http://localhost:${process.env.PORT || 3000}/api/docs`);
  }

  // ─── Start Server ─────────────────────────────────────────────────
  const port = parseInt(process.env.PORT || '3000', 10);
  await app.listen(port, '0.0.0.0');

  logger.log(`🚀 API running at http://localhost:${port}/api/v1`);
  logger.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
}

bootstrap().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
