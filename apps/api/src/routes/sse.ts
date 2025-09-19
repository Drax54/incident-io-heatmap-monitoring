import { FastifyInstance, FastifyRequest } from 'fastify';
import { getSSEService } from '../services/sse-service';
import { logger } from '../config/logger';

/**
 * Server-Sent Events (SSE) routes
 * Real-time incident updates for dashboard
 */
export async function sseRoutes(server: FastifyInstance): Promise<void> {
  const sseService = getSSEService();

  // Main SSE endpoint for real-time incident updates
  server.get('/events', async (request: FastifyRequest, reply) => {
    try {
      // Extract client information
      const userAgent = request.headers['user-agent'];
      const clientIP = request.ip;

      logger.info('SSE connection request', {
        userAgent,
        clientIP,
        reqId: request.id,
      });

      // Add client to SSE service
      const clientId = sseService.addClient(reply, userAgent);

      logger.info('SSE client connected successfully', {
        clientId,
        userAgent,
        clientIP,
        reqId: request.id,
      });

      // Keep the connection open - the SSE service handles the rest
      // The connection will be closed when the client disconnects
      
    } catch (error) {
      logger.error('Failed to establish SSE connection', {
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        reqId: request.id,
      });

      return reply.status(500).send({
        error: 'Failed to establish SSE connection',
        message: 'Unable to start real-time updates',
        reqId: request.id,
      });
    }
  });

  // SSE service status and metrics endpoint
  server.get('/events/status', async (request, reply) => {
    try {
      const metrics = sseService.getMetrics();
      const activeClients = sseService.getActiveClients();

      return {
        status: {
          running: true,
          activeConnections: metrics.activeConnections,
          endpoint: '/api/events',
        },
        metrics,
        activeClients: activeClients.map(client => ({
          id: client.id,
          connectedAt: client.connectedAt,
          connectionDuration: `${Math.round(client.connectionDuration / 1000)}s`,
          userAgent: client.userAgent,
        })),
        message: 'SSE service is running and ready for real-time updates',
      };
    } catch (error) {
      logger.error('Failed to get SSE status', {
        error: error instanceof Error ? error.message : 'Unknown error',
        reqId: request.id,
      });

      return reply.status(500).send({
        error: 'Failed to get SSE status',
        reqId: request.id,
      });
    }
  });

  // Test endpoint to broadcast a test event (for development)
  server.post('/events/test', async (request, reply) => {
    try {
      const testEvent = {
        type: 'incident_updated' as const,
        data: {
          incident: {
            id: 'test-' + Date.now(),
            name: 'Test SSE Incident',
            summary: 'This is a test incident for SSE broadcasting',
            status: { name: 'Investigating', category: 'live' },
            severity: { name: 'SEV2', rank: 2 },
            slaNextCommsAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
            slaBreached: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          eventType: 'updated',
        },
        timestamp: new Date().toISOString(),
        eventId: `test-${Date.now()}`,
      };

      sseService.broadcast(testEvent);

      logger.info('Test SSE event broadcasted', {
        eventId: testEvent.eventId,
        activeConnections: sseService.getMetrics().activeConnections,
        reqId: request.id,
      });

      return {
        success: true,
        message: 'Test SSE event broadcasted',
        event: testEvent,
        activeConnections: sseService.getMetrics().activeConnections,
        reqId: request.id,
      };
    } catch (error) {
      logger.error('Failed to broadcast test SSE event', {
        error: error instanceof Error ? error.message : 'Unknown error',
        reqId: request.id,
      });

      return reply.status(500).send({
        error: 'Failed to broadcast test event',
        reqId: request.id,
      });
    }
  });

  // Endpoint to get connection info for debugging
  server.get('/events/debug', async (request, reply) => {
    try {
      const metrics = sseService.getMetrics();
      const activeClients = sseService.getActiveClients();

      return {
        service: 'SSE Debug Information',
        timestamp: new Date().toISOString(),
        metrics: {
          ...metrics,
          averageConnectionDurationSeconds: Math.round(metrics.averageConnectionDuration / 1000),
        },
        activeClients,
        systemInfo: {
          nodeVersion: process.version,
          platform: process.platform,
          uptime: process.uptime(),
          memoryUsage: process.memoryUsage(),
        },
        reqId: request.id,
      };
    } catch (error) {
      logger.error('Failed to get SSE debug info', {
        error: error instanceof Error ? error.message : 'Unknown error',
        reqId: request.id,
      });

      return reply.status(500).send({
        error: 'Failed to get debug information',
        reqId: request.id,
      });
    }
  });
}
