import { ConfigService } from '@nestjs/config';
import * as winston from 'winston';

/** Simple console logger used during bootstrap (before Nest's logger is ready) */
export function createLogger(context: string) {
  const prefix = `[${context}]`;
  return {
    log:   (msg: string) => console.log(`${prefix} ${msg}`),
    error: (msg: string, trace?: string) => console.error(`${prefix} ${msg}`, trace ?? ''),
    warn:  (msg: string) => console.warn(`${prefix} ${msg}`),
    debug: (msg: string) => process.env['NODE_ENV'] !== 'production' && console.debug(`${prefix} ${msg}`),
  };
}

export function createWinstonOptions(config: ConfigService) {
  const isProd = config.get('app.nodeEnv') === 'production';
  const level  = config.get('app.logLevel', isProd ? 'info' : 'debug');

  const transports: winston.transport[] = [
    new winston.transports.Console({
      format: isProd
        ? winston.format.combine(
            winston.format.timestamp(),
            winston.format.json(),
          )
        : winston.format.combine(
            winston.format.colorize(),
            winston.format.timestamp({ format: 'HH:mm:ss' }),
            winston.format.printf(
              ({ level: lvl, message, timestamp, context }) =>
                `${timestamp} [${context ?? 'App'}] ${lvl}: ${message}`,
            ),
          ),
    }),
  ];

  if (isProd) {
    transports.push(
      new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
      new winston.transports.File({ filename: 'logs/combined.log' }),
    );
  }

  return { level, transports };
}
