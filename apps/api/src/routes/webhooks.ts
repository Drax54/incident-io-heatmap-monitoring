import { FastifyInstance, FastifyRequest } from 'fastify';
import { getWebhookHandler } from '../services/webhook-handler';
import { logger } from '../config/logger';
import type { WebhookHeaders } from '../types/webhooks';

/**
 * Webhook routes for incident.io integration
 * Secure, validated, and production-ready
 */

export async function webhookRoutes(server: FastifyInstance): Promise<void> {
  const webhookHandler = getWebhookHandler();

  // Webhook endpoint for incident.io
  server.post('/webhooks/incident-io', {
    config: {
      // Enable raw body parsing for this route
      rawBody: true,
    },
    schema: {
      headers: {
        type: 'object',
        required: ['svix-id', 'svix-timestamp', 'svix-signature'],
        properties: {
          'svix-id': { type: 'string' },
          'svix-timestamp': { type: 'string' },
          'svix-signature': { type: 'string' },
          'user-agent': { type: 'string' },
          'content-type': { type: 'string' },
        },
      },
    },
  }, async (request: FastifyRequest, reply) => {
    const startTime = Date.now();

    try {
      // Extract raw body and headers
      const rawBody = (request as any).rawBody || request.body;
      const headers = request.headers as unknown as WebhookHeaders;

      // Log incoming webhook (without sensitive data)
      logger.info('Webhook received', {
        svixId: headers['svix-id'],
        userAgent: headers['user-agent'],
        contentLength: rawBody?.length || 0,
        reqId: request.id,
      });

      // Convert body to string if needed
      let payload: string;
      if (typeof rawBody === 'string') {
        payload = rawBody;
      } else if (Buffer.isBuffer(rawBody)) {
        payload = rawBody.toString('utf8');
      } else if (typeof rawBody === 'object') {
        payload = JSON.stringify(rawBody);
      } else {
        logger.error('Invalid webhook payload format', {
          bodyType: typeof rawBody,
          reqId: request.id,
        });

        return reply.status(400).send({
          error: 'Invalid payload format',
          message: 'Webhook payload must be a string, Buffer, or object',
          reqId: request.id,
        });
      }

      // Verify webhook signature and parse payload
      const verificationResult = await webhookHandler.verifyWebhook(payload, headers);

      // Handle verification errors
      if ('type' in verificationResult) {
        const statusCode = verificationResult.type === 'signature' ? 401 : 400;
        
        logger.warn('Webhook verification failed', {
          error: verificationResult,
          svixId: headers['svix-id'],
          reqId: request.id,
        });

        return reply.status(statusCode).send({
          error: 'Webhook verification failed',
          details: verificationResult,
          reqId: request.id,
        });
      }

      // Process the verified webhook
      const processingResult = await webhookHandler.processWebhook(
        verificationResult,
        request.id
      );

      const totalTime = Date.now() - startTime;

      // Log processing result
      if (processingResult.success) {
        logger.info('Webhook processed successfully', {
          eventType: processingResult.eventType,
          incidentId: processingResult.incidentId,
          processingTimeMs: processingResult.processingTimeMs,
          totalTimeMs: totalTime,
          actions: processingResult.actions,
          reqId: request.id,
        });

        return reply.status(200).send({
          success: true,
          message: 'Webhook processed successfully',
          result: {
            eventType: processingResult.eventType,
            incidentId: processingResult.incidentId,
            processingTimeMs: totalTime,
            actions: processingResult.actions,
          },
          reqId: request.id,
        });
      } else {
        logger.error('Webhook processing failed', {
          eventType: processingResult.eventType,
          incidentId: processingResult.incidentId,
          error: processingResult.error,
          processingTimeMs: processingResult.processingTimeMs,
          totalTimeMs: totalTime,
          reqId: request.id,
        });

        return reply.status(422).send({
          success: false,
          error: 'Webhook processing failed',
          details: {
            eventType: processingResult.eventType,
            incidentId: processingResult.incidentId,
            error: processingResult.error,
            processingTimeMs: totalTime,
          },
          reqId: request.id,
        });
      }

    } catch (error) {
      const totalTime = Date.now() - startTime;

      logger.error('Webhook endpoint error', {
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        totalTimeMs: totalTime,
        reqId: request.id,
      });

      return reply.status(500).send({
        error: 'Internal server error',
        message: 'Webhook processing failed due to server error',
        reqId: request.id,
      });
    }
  });

  // Webhook status and metrics endpoint
  server.get('/webhooks/status', async (request, reply) => {
    try {
      const metrics = webhookHandler.getMetrics();
      const isConfigured = webhookHandler.isConfigured();

      return {
        status: {
          configured: isConfigured,
          svixEnabled: isConfigured,
          endpoint: '/api/webhooks/incident-io',
        },
        metrics,
        message: isConfigured 
          ? 'Webhook handler is configured and ready'
          : 'Webhook handler not configured - set SVIX_SECRET environment variable',
      };
    } catch (error) {
      logger.error('Failed to get webhook status', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        reqId: request.id,
      });

      return reply.status(500).send({
        error: 'Failed to get webhook status',
        reqId: request.id,
      });
    }
  });

  // Webhook metrics reset (for admin/testing)
  server.post('/webhooks/reset-metrics', async (request, reply) => {
    try {
      webhookHandler.resetMetrics();

      logger.info('Webhook metrics reset by admin', {
        reqId: request.id,
      });

      return {
        success: true,
        message: 'Webhook metrics reset successfully',
        reqId: request.id,
      };
    } catch (error) {
      logger.error('Failed to reset webhook metrics', {
        error: error instanceof Error ? error.message : 'Unknown error',
        reqId: request.id,
      });

      return reply.status(500).send({
        error: 'Failed to reset webhook metrics',
        reqId: request.id,
      });
    }
  });

  // Test webhook endpoint (for development)
  server.post('/webhooks/test', async (request, reply) => {
    try {
      const testPayload = {
        event_type: 'incident.updated' as const,
        data: {
          incident: {
            id: 'test-incident-' + Date.now(),
            name: 'Test Webhook Incident',
            description: 'This is a test incident from webhook endpoint',
            status: {
              id: 'investigating',
              name: 'Investigating',
              category: 'live',
              rank: 2,
            },
            severity: {
              id: 'sev2',
              name: 'SEV2',
              rank: 2,
            },
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          actor: {
            id: 'test-user',
            name: 'Test User',
            type: 'api_key' as const,
          },
        },
        metadata: {
          webhook_id: 'test-webhook',
          event_id: 'test-event-' + Date.now(),
        },
      };

      const result = await webhookHandler.processWebhook(testPayload, request.id);

      logger.info('Test webhook processed', {
        result,
        reqId: request.id,
      });

      return {
        success: true,
        message: 'Test webhook processed',
        result,
        testPayload,
        reqId: request.id,
      };
    } catch (error) {
      logger.error('Test webhook failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        reqId: request.id,
      });

      return reply.status(500).send({
        error: 'Test webhook failed',
        reqId: request.id,
      });
    }
  });
}
