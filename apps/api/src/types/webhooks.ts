/**
 * TypeScript types for incident.io webhook payloads
 * Based on incident.io webhook documentation
 */

export interface WebhookHeaders {
  'svix-id': string;
  'svix-timestamp': string;
  'svix-signature': string;
  'user-agent': string;
  'content-type': string;
}

export interface WebhookPayload {
  event_type: WebhookEventType;
  data: WebhookEventData;
  metadata?: {
    webhook_id?: string;
    event_id?: string;
    delivered_at?: string;
  };
}

export type WebhookEventType = 
  | 'incident.created'
  | 'incident.updated' 
  | 'incident.resolved'
  | 'incident.status_updated'
  | 'incident.severity_updated'
  | 'incident.assigned'
  | 'incident.escalated'
  | 'incident.communication_sent';

export interface WebhookEventData {
  incident: {
    id: string;
    name: string;
    description?: string;
    summary?: string;
    status: {
      id: string;
      name: string;
      category: string;
      rank?: number; // Optional for webhook payloads
    };
    severity?: {
      id: string;
      name: string;
      rank: number;
    };
    incident_type?: {
      id: string;
      name: string;
    };
    created_at: string;
    updated_at: string;
    resolved_at?: string;
    incident_role_assignments?: Array<{
      id: string;
      role: {
        id: string;
        name: string;
      };
      assignee?: {
        id: string;
        name: string;
        email?: string;
      };
    }>;
    custom_field_entries?: Array<{
      id: string;
      custom_field: {
        id: string;
        name: string;
        field_type: string;
      };
      values: Array<{
        id: string;
        value_text?: string;
        value_link?: string;
        value_catalog_entry?: {
          id: string;
          name: string;
        };
      }>;
    }>;
  };
  actor?: {
    id: string;
    name: string;
    email?: string;
    type: 'user' | 'system' | 'api_key';
  };
  context?: {
    source?: string;
    reason?: string;
    previous_values?: Record<string, unknown>;
  };
}

export interface WebhookProcessingResult {
  success: boolean;
  incidentId: string;
  eventType: WebhookEventType;
  processingTimeMs: number;
  error?: string;
  actions: {
    incidentUpserted: boolean;
    eventLogCreated: boolean;
    sseEventSent: boolean;
  };
}

export interface WebhookValidationError {
  type: 'signature' | 'payload' | 'timestamp' | 'duplicate';
  message: string;
  details?: Record<string, unknown>;
}

export interface WebhookMetrics {
  totalReceived: number;
  totalProcessed: number;
  totalErrors: number;
  byEventType: Record<WebhookEventType, number>;
  averageProcessingTime: number;
  lastProcessedAt?: string;
}
