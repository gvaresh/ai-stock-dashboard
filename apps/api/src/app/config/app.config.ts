import { registerAs } from '@nestjs/config';
import * as winston from 'winston';
import { ConfigService } from '@nestjs/config';

// ─── App Config ─────────────────────────────────────────────────────────────
export const appConfig = registerAs('app', () => ({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:4200',
  encryptionKey: process.env.ENCRYPTION_KEY || '',
  bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || '12', 10),
  cache: {
    stockQuoteTtl: parseInt(process.env.CACHE_STOCK_QUOTE_TTL || '60', 10),
    financialsTtl: parseInt(process.env.CACHE_FINANCIALS_TTL || '3600', 10),
    newsTtl: parseInt(process.env.CACHE_NEWS_TTL || '300', 10),
    aiAnalysisTtl: parseInt(process.env.CACHE_AI_ANALYSIS_TTL || '1800', 10),
    insiderTtl: parseInt(process.env.CACHE_INSIDER_TTL || '900', 10),
  },
}));

// ─── Auth Config ─────────────────────────────────────────────────────────────
export const authConfig = registerAs('auth', () => ({
  jwtSecret: process.env.JWT_SECRET || 'CHANGE_ME_IN_PRODUCTION',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'CHANGE_ME_REFRESH_IN_PRODUCTION',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
}));

// ─── API Keys Config ─────────────────────────────────────────────────────────
export const apiKeysConfig = registerAs('apiKeys', () => ({
  alphaVantage: process.env.ALPHA_VANTAGE_API_KEY || '',
  polygon: process.env.POLYGON_API_KEY || '',
  newsApi: process.env.NEWS_API_KEY || '',
  redditClientId: process.env.REDDIT_CLIENT_ID || '',
  redditClientSecret: process.env.REDDIT_CLIENT_SECRET || '',
  fred: process.env.FRED_API_KEY || '',
  exchangeRate: process.env.EXCHANGE_RATE_API_KEY || '',
  finnhub: process.env.FINNHUB_API_KEY || '',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.ALERT_FROM_EMAIL || '',
  },
}));

// ─── AI Config ───────────────────────────────────────────────────────────────
export const aiConfig = registerAs('ai', () => ({
  defaultProvider: process.env.DEFAULT_AI_PROVIDER || 'anthropic',
  providers: {
    anthropic: {
      apiKey: process.env.ANTHROPIC_API_KEY || '',
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6',
    },
    gemini: {
      apiKey: process.env.GEMINI_API_KEY || '',
      model: process.env.GEMINI_MODEL || 'gemini-1.5-flash',
    },
    openai: {
      apiKey: process.env.OPENAI_API_KEY || '',
      baseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
      model: process.env.OPENAI_MODEL || 'gpt-4o',
    },
    llama: {
      apiKey: process.env.LLAMA_API_KEY || '',
      baseUrl: process.env.LLAMA_BASE_URL || 'https://api.groq.com/openai/v1',
      model: process.env.LLAMA_MODEL || 'llama-3.1-70b-versatile',
    },
  },
}));

// ─── Logger Config ───────────────────────────────────────────────────────────
export function createWinstonOptions(config: ConfigService) {
  const level = config.get('LOG_LEVEL', 'debug');
  const format =
    config.get('NODE_ENV') === 'production'
      ? winston.format.combine(winston.format.timestamp(), winston.format.json())
      : winston.format.combine(
          winston.format.colorize(),
          winston.format.timestamp({ format: 'HH:mm:ss' }),
          winston.format.printf(
            ({ timestamp, level: lvl, message, context }) =>
              `${timestamp} [${context || 'App'}] ${lvl}: ${message}`,
          ),
        );

  return {
    transports: [
      new winston.transports.Console({ level, format }),
      ...(config.get('NODE_ENV') === 'production'
        ? [
            new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
            new winston.transports.File({ filename: 'logs/combined.log', level: 'info' }),
          ]
        : []),
    ],
  };
}

export function createLogger(context: string): any {
  const format = winston.format.combine(
    winston.format.colorize(),
    winston.format.timestamp({ format: 'HH:mm:ss' }),
    winston.format.printf(
      ({ timestamp, level, message }) => `${timestamp} [${context}] ${level}: ${message}`,
    ),
  );
  const logger = winston.createLogger({
    transports: [new winston.transports.Console({ format })],
  });
  return {
    log: (msg: string) => logger.info(msg),
    error: (msg: string, trace?: string) => logger.error(msg, { trace }),
    warn: (msg: string) => logger.warn(msg),
    debug: (msg: string) => logger.debug(msg),
    verbose: (msg: string) => logger.verbose(msg),
  };
}
