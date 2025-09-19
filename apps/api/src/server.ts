import Fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rawBody from 'fastify-raw-body';
import { randomUUID } from 'crypto';
import { env } from './config/env';
import { logger } from './config/logger';
import { incidentRoutes } from './routes/incidents';
import { incidentIORoutes } from './routes/incident-io';
import { webhookRoutes } from './routes/webhooks';
import { sseRoutes } from './routes/sse';

/**
 * Create and configure Fastify server instance
 * Includes security middleware, logging, and error handling
 */
export async function createServer(): Promise<FastifyInstance> {
  // Create Fastify instance
  const server = Fastify({
    logger: false, // We'll use Winston instead
    genReqId: () => randomUUID(),
    disableRequestLogging: true,
  });

  // Security middleware - Helmet for security headers
  await server.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https:"],
      },
    },
  });

  // CORS middleware
  await server.register(cors, {
    origin: [env.WEB_ORIGIN, 'http://localhost:3000'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  });

  // Raw body plugin for webhook signature verification
  await server.register(rawBody, {
    field: 'rawBody',
    global: false,
    encoding: 'utf8',
    runFirst: true,
  });

  // Support for form-encoded data
  server.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string' }, function (_, body, done) {
    try {
      // Parse form-encoded data into JSON-like object
      const parsed = new URLSearchParams(body as string);
      const result: Record<string, any> = {};
      for (const [key, value] of parsed) {
        result[key] = value;
      }
      done(null, result);
    } catch (err) {
      done(err as Error, undefined);
    }
  });

  // Request logging middleware
  server.addHook('onRequest', async (request) => {
    logger.info('Incoming request', {
      method: request.method,
      url: request.url,
      userAgent: request.headers['user-agent'],
      reqId: request.id,
    });
  });

  server.addHook('onResponse', async (request, reply) => {
    const responseTime = reply.getResponseTime();
    logger.info('Request completed', {
      method: request.method,
      url: request.url,
      statusCode: reply.statusCode,
      responseTime: `${responseTime}ms`,
      reqId: request.id,
    });
  });

  // Global error handler
  server.setErrorHandler(async (error, request, reply) => {
    logger.error('Request error', {
      error: error.message,
      stack: error.stack,
      method: request.method,
      url: request.url,
      reqId: request.id,
    });

    const message = env.NODE_ENV === 'production' 
      ? 'Internal Server Error' 
      : error.message;

    return reply.status(error.statusCode || 500).send({
      error: {
        message,
        statusCode: error.statusCode || 500,
        reqId: request.id,
      },
    });
  });

  // Register routes
  await registerRoutes(server);

  return server;
}

/**
 * Register all application routes
 */
async function registerRoutes(server: FastifyInstance): Promise<void> {
  // Health check endpoint
  server.get('/health', async () => {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: env.NODE_ENV,
      version: '1.0.0',
    };
  });

  // API info endpoint
  server.get('/api', async () => {
    return {
      name: 'Incident Dashboard API',
      version: '1.0.0',
      description: 'Real-time incident heatmap & SLA dashboard API',
      endpoints: {
        health: '/health',
        incidents: '/api/incidents',
        activeIncidents: '/api/incidents/active',
        incidentStats: '/api/incidents/stats',
        incidentIO: '/api/incident-io',
        webhooks: '/api/webhooks',
        webhookEndpoint: '/api/webhooks/incident-io',
        sseEvents: '/api/events',
        sseStatus: '/api/events/status',
      },
      note: 'Step 7 Complete - SSE Real-time Updates Ready',
    };
  });

  // Register incident routes
  await server.register(incidentRoutes, { prefix: '/api' });
  
  // Register incident.io integration routes
  await server.register(incidentIORoutes, { prefix: '/api' });
  
  // Register webhook routes
  await server.register(webhookRoutes, { prefix: '/api' });
  
  // Register SSE routes for real-time updates
  await server.register(sseRoutes, { prefix: '/api' });
  
  // Register incident details routes
  const { incidentDetailsRoutes } = await import('./routes/incident-details');
  await server.register(incidentDetailsRoutes, { prefix: '/api' });

  // 404 handler
  server.setNotFoundHandler(async (request, reply) => {
    logger.warn('Route not found', {
      method: request.method,
      url: request.url,
      reqId: request.id,
    });

    return reply.status(404).send({
      error: {
        message: 'Route not found',
        statusCode: 404,
        reqId: request.id,
      },
    });
  });
}