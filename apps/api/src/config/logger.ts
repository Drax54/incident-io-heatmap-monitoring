import winston from 'winston';
import { env } from './env';

/**
 * Structured logging configuration with Winston
 * Production-ready logging with proper formatting
 */

const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss.SSS',
  }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

const consoleFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'HH:mm:ss',
  }),
  winston.format.colorize(),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    const metaStr = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : '';
    return `${timestamp} [${level}] ${message} ${metaStr}`;
  })
);

export const logger = winston.createLogger({
  level: env.LOG_LEVEL,
  format: logFormat,
  defaultMeta: {
    service: 'incident-api',
    environment: env.NODE_ENV,
  },
  transports: [
    // Console transport with pretty formatting for development
    new winston.transports.Console({
      format: env.NODE_ENV === 'production' ? logFormat : consoleFormat,
    }),
    
    // File transports for production
    ...(env.NODE_ENV === 'production' ? [
      new winston.transports.File({
        filename: 'logs/error.log',
        level: 'error',
        maxsize: 5242880, // 5MB
        maxFiles: 5,
      }),
      new winston.transports.File({
        filename: 'logs/combined.log',
        maxsize: 5242880, // 5MB
        maxFiles: 5,
      }),
    ] : []),
  ],
  // Prevent crashing on uncaught exceptions
  exitOnError: false,
});

/**
 * Create child logger with additional context
 */
export function createChildLogger(context: Record<string, unknown>): winston.Logger {
  return logger.child(context);
}

/**
 * Request logger helper
 */
export function logRequest(
  method: string,
  url: string,
  statusCode: number,
  responseTime: number,
  userAgent?: string
): void {
  logger.info('HTTP Request', {
    method,
    url,
    statusCode,
    responseTime,
    userAgent,
  });
}
