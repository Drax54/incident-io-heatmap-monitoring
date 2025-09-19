import { FastifyReply } from 'fastify';
import { randomUUID } from 'crypto';
import { logger } from '../config/logger';
import type { Incident } from '../types/incident';

/**
 * Server-Sent Events (SSE) Service
 * Manages real-time connections and broadcasts incident updates
 */

export interface SSEClient {
  id: string;
  reply: FastifyReply;
  connectedAt: Date;
  lastPing: Date;
  userAgent?: string;
}

export interface SSEEventData {
  type: 'incident_updated' | 'incident_created' | 'incident_status_changed' | 'heartbeat';
  data: any;
  timestamp: string;
  eventId: string;
}

export interface SSEMetrics {
  totalConnections: number;
  activeConnections: number;
  totalEventsSent: number;
  averageConnectionDuration: number;
  lastEventSent?: string;
}

export class SSEService {
  private clients = new Map<string, SSEClient>();
  private metrics: SSEMetrics = {
    totalConnections: 0,
    activeConnections: 0,
    totalEventsSent: 0,
    averageConnectionDuration: 0,
  };

  // Heartbeat interval to keep connections alive
  private heartbeatInterval: NodeJS.Timeout;
  private readonly heartbeatIntervalMs = 30000; // 30 seconds

  constructor() {
    // Start heartbeat to keep connections alive
    this.heartbeatInterval = setInterval(() => {
      this.sendHeartbeat();
    }, this.heartbeatIntervalMs);

    logger.info('SSE service initialized', {
      heartbeatInterval: this.heartbeatIntervalMs,
    });
  }

  /**
   * Add a new SSE client connection
   */
  addClient(reply: FastifyReply, userAgent?: string): string {
    const clientId = randomUUID();
    const client: SSEClient = {
      id: clientId,
      reply,
      connectedAt: new Date(),
      lastPing: new Date(),
      ...(userAgent && { userAgent }),
    };

    this.clients.set(clientId, client);
    this.updateMetrics('connect');

    logger.info('SSE client connected', {
      clientId,
      userAgent,
      activeConnections: this.clients.size,
    });

    // Set up connection headers
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Cache-Control',
    });

    // Send initial connection event
    this.sendToClient(clientId, {
      type: 'heartbeat',
      data: {
        message: 'Connected to incident dashboard',
        clientId,
        timestamp: new Date().toISOString(),
      },
      timestamp: new Date().toISOString(),
      eventId: randomUUID(),
    });

    // Handle client disconnect
    reply.raw.on('close', () => {
      this.removeClient(clientId);
    });

    reply.raw.on('error', (error) => {
      logger.warn('SSE client error', {
        clientId,
        error: error.message,
      });
      this.removeClient(clientId);
    });

    return clientId;
  }

  /**
   * Remove a client connection
   */
  removeClient(clientId: string): void {
    const client = this.clients.get(clientId);
    if (client) {
      const connectionDuration = Date.now() - client.connectedAt.getTime();
      this.clients.delete(clientId);
      this.updateMetrics('disconnect', connectionDuration);

      logger.info('SSE client disconnected', {
        clientId,
        connectionDuration: `${connectionDuration}ms`,
        activeConnections: this.clients.size,
      });
    }
  }

  /**
   * Broadcast incident update to all connected clients
   */
  broadcastIncidentUpdate(incident: Incident, eventType: 'created' | 'updated' | 'status_changed' = 'updated'): void {
    const eventData: SSEEventData = {
      type: `incident_${eventType}`,
      data: {
        incident: {
          id: incident.id,
          name: incident.name,
          summary: incident.summary,
          status: incident.status,
          severity: incident.severity,
          slaNextCommsAt: incident.slaNextCommsAt,
          slaBreached: incident.slaBreached,
          createdAt: incident.createdAt,
          updatedAt: incident.updatedAt,
        },
        eventType,
      },
      timestamp: new Date().toISOString(),
      eventId: randomUUID(),
    };

    this.broadcast(eventData);

    logger.info('Broadcasted incident update via SSE', {
      incidentId: incident.id,
      eventType,
      clientCount: this.clients.size,
    });
  }

  /**
   * Broadcast event to all connected clients
   */
  broadcast(eventData: SSEEventData): void {
    if (this.clients.size === 0) {
      logger.debug('No SSE clients to broadcast to');
      return;
    }

    const clientIds = Array.from(this.clients.keys());
    let successCount = 0;
    let errorCount = 0;

    for (const clientId of clientIds) {
      try {
        this.sendToClient(clientId, eventData);
        successCount++;
      } catch (error) {
        errorCount++;
        logger.warn('Failed to send SSE event to client', {
          clientId,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
        // Remove client if send fails
        this.removeClient(clientId);
      }
    }

    this.metrics.totalEventsSent++;
    this.metrics.lastEventSent = new Date().toISOString();

    logger.debug('SSE broadcast completed', {
      eventType: eventData.type,
      eventId: eventData.eventId,
      successCount,
      errorCount,
      totalClients: clientIds.length,
    });
  }

  /**
   * Send event to specific client
   */
  private sendToClient(clientId: string, eventData: SSEEventData): void {
    const client = this.clients.get(clientId);
    if (!client) {
      throw new Error(`Client ${clientId} not found`);
    }

    // Update last ping time
    client.lastPing = new Date();

    // Format SSE message
    const sseMessage = [
      `id: ${eventData.eventId}`,
      `event: ${eventData.type}`,
      `data: ${JSON.stringify(eventData.data)}`,
      `retry: 10000`, // 10 seconds retry
      '',
    ].join('\n');

    // Send to client
    client.reply.raw.write(`${sseMessage}\n`);
  }

  /**
   * Send heartbeat to all clients to keep connections alive
   */
  private sendHeartbeat(): void {
    if (this.clients.size === 0) {
      return;
    }

    const eventData: SSEEventData = {
      type: 'heartbeat',
      data: {
        timestamp: new Date().toISOString(),
        activeConnections: this.clients.size,
      },
      timestamp: new Date().toISOString(),
      eventId: randomUUID(),
    };

    // Clean up stale connections (no ping for 2 minutes)
    const staleThreshold = Date.now() - 2 * 60 * 1000;
    const staleClients = Array.from(this.clients.values()).filter(
      client => client.lastPing.getTime() < staleThreshold
    );

    staleClients.forEach(client => {
      logger.debug('Removing stale SSE client', { clientId: client.id });
      this.removeClient(client.id);
    });

    // Send heartbeat to remaining clients
    this.broadcast(eventData);
  }

  /**
   * Get SSE service metrics
   */
  getMetrics(): SSEMetrics {
    return { ...this.metrics };
  }

  /**
   * Get active client information
   */
  getActiveClients(): Array<{
    id: string;
    connectedAt: string;
    lastPing: string;
    userAgent?: string;
    connectionDuration: number;
  }> {
    return Array.from(this.clients.values()).map(client => ({
      id: client.id,
      connectedAt: client.connectedAt.toISOString(),
      lastPing: client.lastPing.toISOString(),
      connectionDuration: Date.now() - client.connectedAt.getTime(),
      ...(client.userAgent && { userAgent: client.userAgent }),
    }));
  }

  /**
   * Update internal metrics
   */
  private updateMetrics(action: 'connect' | 'disconnect', connectionDuration?: number): void {
    if (action === 'connect') {
      this.metrics.totalConnections++;
      this.metrics.activeConnections = this.clients.size;
    } else if (action === 'disconnect') {
      this.metrics.activeConnections = this.clients.size;
      
      if (connectionDuration) {
        // Update average connection duration
        const totalDuration = this.metrics.averageConnectionDuration * (this.metrics.totalConnections - 1);
        this.metrics.averageConnectionDuration = (totalDuration + connectionDuration) / this.metrics.totalConnections;
      }
    }
  }

  /**
   * Clean up service resources
   */
  destroy(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }

    // Close all client connections
    for (const client of this.clients.values()) {
      try {
        client.reply.raw.end();
      } catch (error) {
        // Ignore errors during cleanup
      }
    }

    this.clients.clear();
    logger.info('SSE service destroyed');
  }
}

// Singleton instance
let sseService: SSEService | null = null;

export function getSSEService(): SSEService {
  if (!sseService) {
    sseService = new SSEService();
  }
  return sseService;
}

// Clean up on process exit
process.on('SIGINT', () => {
  if (sseService) {
    sseService.destroy();
  }
});

process.on('SIGTERM', () => {
  if (sseService) {
    sseService.destroy();
  }
});
