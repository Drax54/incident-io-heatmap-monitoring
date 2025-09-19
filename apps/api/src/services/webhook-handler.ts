import { Webhook } from 'svix';
import { randomUUID } from 'crypto';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { getDatabase } from './database';
import { getSSEService } from './sse-service';
// import { getIncidentSyncService } from './incident-sync'; // Reserved for future use
import { IncidentMapper } from './incident-mapper';
import type { 
  WebhookPayload, 
  WebhookHeaders, 
  WebhookProcessingResult, 
  WebhookValidationError,
  WebhookMetrics 
} from '../types/webhooks';

/**
 * Production-ready webhook handler with Svix signature verification
 * Processes incident.io webhooks securely and efficiently
 */
export class WebhookHandler {
  private readonly webhook: Webhook | null;
  private readonly db = getDatabase();
  private readonly sseService = getSSEService();
  // private readonly syncService = getIncidentSyncService(); // Reserved for future use
  private readonly metrics: WebhookMetrics;

  // In-memory duplicate detection (for basic protection)
  private readonly processedEventIds = new Set<string>();
  private readonly maxCachedEvents = 1000;

  constructor() {
    // Initialize Svix webhook validator
    if (env.SVIX_SECRET && env.SVIX_SECRET.length > 0) {
      try {
        this.webhook = new Webhook(env.SVIX_SECRET);
        logger.info('Webhook handler initialized with Svix verification');
      } catch (error) {
        logger.warn('Failed to initialize Svix webhook validator - invalid secret format', { 
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
        this.webhook = null;
      }
    } else {
      this.webhook = null;
      logger.warn('Webhook handler initialized without Svix secret - signature verification disabled');
    }

    // Initialize metrics
    this.metrics = {
      totalReceived: 0,
      totalProcessed: 0,
      totalErrors: 0,
      byEventType: {} as Record<string, number>,
      averageProcessingTime: 0,
    };
  }

  /**
   * Verify webhook signature using Svix
   */
  async verifyWebhook(
    payload: string,
    headers: WebhookHeaders
  ): Promise<WebhookPayload | WebhookValidationError> {
    const startTime = Date.now();

    try {
      // Extract Svix headers
      const svixId = headers['svix-id'];
      const svixTimestamp = headers['svix-timestamp'];
      const svixSignature = headers['svix-signature'];

      if (!svixId || !svixTimestamp || !svixSignature) {
        const error: WebhookValidationError = {
          type: 'signature',
          message: 'Missing required Svix headers',
          details: {
            hasSvixId: !!svixId,
            hasSvixTimestamp: !!svixTimestamp,
            hasSvixSignature: !!svixSignature,
          },
        };

        logger.error('Webhook signature verification failed - missing headers', error);
        return error;
      }

      // If no Svix secret configured, skip verification (development only)
      if (!this.webhook) {
        logger.warn('Webhook signature verification skipped - no Svix secret configured');
        
        try {
          return JSON.parse(payload) as WebhookPayload;
        } catch (parseError) {
          const error: WebhookValidationError = {
            type: 'payload',
            message: 'Invalid JSON payload',
            details: { parseError: parseError instanceof Error ? parseError.message : 'Unknown error' },
          };
          return error;
        }
      }

      // Verify signature with Svix
      const webhookPayload = this.webhook.verify(payload, {
        'svix-id': svixId,
        'svix-timestamp': svixTimestamp,
        'svix-signature': svixSignature,
      }) as WebhookPayload;

      const verificationTime = Date.now() - startTime;
      
      logger.debug('Webhook signature verified successfully', {
        svixId,
        verificationTimeMs: verificationTime,
        eventType: webhookPayload.event_type,
        incidentId: webhookPayload.data.incident.id,
      });

      return webhookPayload;

    } catch (error) {
      const verificationError: WebhookValidationError = {
        type: 'signature',
        message: 'Svix signature verification failed',
        details: {
          error: error instanceof Error ? error.message : 'Unknown error',
          svixId: headers['svix-id'],
          timestamp: headers['svix-timestamp'],
        },
      };

      logger.error('Webhook signature verification failed', {
        error: verificationError,
        processingTime: Date.now() - startTime,
      });

      return verificationError;
    }
  }

  /**
   * Process verified webhook payload
   */
  async processWebhook(
    payload: WebhookPayload,
    requestId: string
  ): Promise<WebhookProcessingResult> {
    const startTime = Date.now();
    const { event_type, data } = payload;
    const incidentId = data.incident.id;

    logger.info('Processing webhook event', {
      eventType: event_type,
      incidentId,
      reqId: requestId,
    });

    // Update metrics
    this.updateMetrics(event_type, 'received');

    // Check for duplicate events (basic protection)
    const eventKey = `${event_type}:${incidentId}:${data.incident.updated_at}`;
    if (this.processedEventIds.has(eventKey)) {
      logger.warn('Duplicate webhook event detected', {
        eventType: event_type,
        incidentId,
        eventKey,
        reqId: requestId,
      });

      return {
        success: false,
        incidentId,
        eventType: event_type,
        processingTimeMs: Date.now() - startTime,
        error: 'Duplicate event',
        actions: {
          incidentUpserted: false,
          eventLogCreated: false,
          sseEventSent: false,
        },
      };
    }

    try {
      // Track this event to prevent duplicates
      this.addProcessedEvent(eventKey);

      // Convert incident.io webhook data to our internal format
      // Map webhook format to IncidentIOIncident format with proper types
      const incidentIOData = {
        ...data.incident,
        status: {
          ...data.incident.status,
          rank: data.incident.status.rank || 0, // Default rank if not provided
          category: data.incident.status.category as 'triage' | 'declined' | 'merged' | 'canceled' | 'live' | 'learning' | 'closed'
        }
      };
      
      const incident = IncidentMapper.mapIncidentIOToIncident(incidentIOData);

      // Upsert incident to database
      this.db.upsertIncident(incident);
      logger.debug('Incident upserted from webhook', { incidentId });

      // Create event log for audit trail
      this.db.addEventLog({
        id: randomUUID(),
        incidentId: incident.id,
        type: 'webhook_received',
        payload: {
          eventType: event_type,
          source: 'incident.io_webhook',
          actor: data.actor,
          context: data.context,
          webhookId: payload.metadata?.webhook_id,
          eventId: payload.metadata?.event_id,
          receivedAt: new Date().toISOString(),
        },
        createdAt: new Date().toISOString(),
      });

      const processingTime = Date.now() - startTime;
      this.updateMetrics(event_type, 'processed', processingTime);

      logger.info('Webhook processed successfully', {
        eventType: event_type,
        incidentId,
        processingTimeMs: processingTime,
        reqId: requestId,
      });

      // Broadcast real-time update via SSE
      try {
        const sseEventType = event_type.includes('created') ? 'created' : 
                           event_type.includes('status') ? 'status_changed' : 'updated';
        
        this.sseService.broadcastIncidentUpdate(incident, sseEventType);
        
        logger.debug('SSE broadcast sent for incident update', {
          incidentId,
          sseEventType,
          activeSSEConnections: this.sseService.getMetrics().activeConnections,
        });
      } catch (sseError) {
        // Don't fail the webhook if SSE broadcast fails
        logger.warn('Failed to broadcast SSE update', {
          incidentId,
          error: sseError instanceof Error ? sseError.message : 'Unknown SSE error',
        });
      }

      return {
        success: true,
        incidentId,
        eventType: event_type,
        processingTimeMs: processingTime,
        actions: {
          incidentUpserted: true,
          eventLogCreated: true,
          sseEventSent: true, // Now true in Step 7!
        },
      };

    } catch (error) {
      const processingTime = Date.now() - startTime;
      this.updateMetrics(event_type, 'error', processingTime);

      logger.error('Failed to process webhook', {
        eventType: event_type,
        incidentId,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        processingTimeMs: processingTime,
        reqId: requestId,
      });

      return {
        success: false,
        incidentId,
        eventType: event_type,
        processingTimeMs: processingTime,
        error: error instanceof Error ? error.message : 'Unknown error',
        actions: {
          incidentUpserted: false,
          eventLogCreated: false,
          sseEventSent: false,
        },
      };
    }
  }

  /**
   * Get webhook processing metrics
   */
  getMetrics(): WebhookMetrics {
    return { ...this.metrics };
  }

  /**
   * Check if webhook handler is properly configured
   */
  isConfigured(): boolean {
    return !!this.webhook;
  }

  /**
   * Update internal metrics
   */
  private updateMetrics(
    eventType: string, 
    action: 'received' | 'processed' | 'error',
    processingTime?: number
  ): void {
    if (action === 'received') {
      this.metrics.totalReceived++;
      this.metrics.byEventType[eventType as keyof typeof this.metrics.byEventType] = 
        (this.metrics.byEventType[eventType as keyof typeof this.metrics.byEventType] || 0) + 1;
    } else if (action === 'processed') {
      this.metrics.totalProcessed++;
      this.metrics.lastProcessedAt = new Date().toISOString();
      
      if (processingTime) {
        // Update running average
        const total = this.metrics.totalProcessed;
        this.metrics.averageProcessingTime = 
          ((this.metrics.averageProcessingTime * (total - 1)) + processingTime) / total;
      }
    } else if (action === 'error') {
      this.metrics.totalErrors++;
    }
  }

  /**
   * Add event to processed cache to prevent duplicates
   */
  private addProcessedEvent(eventKey: string): void {
    this.processedEventIds.add(eventKey);
    
    // Prevent memory leak - remove oldest events if cache gets too large
    if (this.processedEventIds.size > this.maxCachedEvents) {
      const iterator = this.processedEventIds.values();
      for (let i = 0; i < 100; i++) { // Remove oldest 100 events
        const { value, done } = iterator.next();
        if (done) break;
        this.processedEventIds.delete(value);
      }
    }
  }

  /**
   * Reset metrics (for testing or admin purposes)
   */
  resetMetrics(): void {
    Object.assign(this.metrics, {
      totalReceived: 0,
      totalProcessed: 0,
      totalErrors: 0,
      byEventType: {},
      averageProcessingTime: 0,
      lastProcessedAt: undefined,
    });

    this.processedEventIds.clear();
    
    logger.info('Webhook metrics reset');
  }
}

// Singleton instance
let webhookHandler: WebhookHandler | null = null;

export function getWebhookHandler(): WebhookHandler {
  if (!webhookHandler) {
    webhookHandler = new WebhookHandler();
  }
  return webhookHandler;
}
