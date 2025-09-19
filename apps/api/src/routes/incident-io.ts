import { FastifyInstance } from 'fastify';
import { getIncidentSyncService } from '../services/incident-sync';
import { getIncidentIOClient } from '../services/incident-io-client';
import { logger } from '../config/logger';

/**
 * incident.io integration routes
 */
export async function incidentIORoutes(server: FastifyInstance): Promise<void> {
  const syncService = getIncidentSyncService();
  const client = getIncidentIOClient();

  // Get integration status
  server.get('/incident-io/status', async (_request, reply) => {
    try {
      const status = syncService.getSyncStatus();
      
      return {
        status,
        message: status.configured 
          ? 'incident.io integration is configured and ready'
          : 'incident.io integration not configured - set INCIDENT_API_TOKEN environment variable',
      };
    } catch (error) {
      logger.error('Failed to get integration status', { error });
      return reply.status(500).send({ error: 'Failed to get integration status' });
    }
  });

  // Sync a single incident by ID
  server.post('/incident-io/sync/:id', async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      
      if (!client.isConfigured()) {
        return reply.status(400).send({ 
          error: 'incident.io integration not configured',
          message: 'Set INCIDENT_API_TOKEN environment variable',
        });
      }

      const incident = await syncService.syncIncident(id);
      
      if (!incident) {
        return reply.status(404).send({ 
          error: 'Incident not found in incident.io',
          incidentId: id,
        });
      }

      return {
        message: 'Incident synced successfully',
        incident,
      };
    } catch (error) {
      logger.error('Failed to sync incident', { error });
      return reply.status(500).send({ error: 'Failed to sync incident' });
    }
  });

  // Sync all active incidents
  server.post('/incident-io/sync/active', async (_request, reply) => {
    try {
      if (!client.isConfigured()) {
        return reply.status(400).send({ 
          error: 'incident.io integration not configured',
          message: 'Set INCIDENT_API_TOKEN environment variable',
        });
      }

      const result = await syncService.syncActiveIncidents();
      
      return {
        message: 'Active incidents sync completed',
        result,
      };
    } catch (error) {
      logger.error('Failed to sync active incidents', { error });
      return reply.status(500).send({ error: 'Failed to sync active incidents' });
    }
  });

  // Sync recent incidents
  server.post('/incident-io/sync/recent', async (request, reply) => {
    try {
      const { hours = 24 } = request.query as { hours?: number };
      
      if (!client.isConfigured()) {
        return reply.status(400).send({ 
          error: 'incident.io integration not configured',
          message: 'Set INCIDENT_API_TOKEN environment variable',
        });
      }

      const result = await syncService.syncRecentIncidents(hours);
      
      return {
        message: `Recent incidents sync completed (last ${hours} hours)`,
        result,
      };
    } catch (error) {
      logger.error('Failed to sync recent incidents', { error });
      return reply.status(500).send({ error: 'Failed to sync recent incidents' });
    }
  });

  // Test connection to incident.io
  server.get('/incident-io/test', async (_request, reply) => {
    try {
      if (!client.isConfigured()) {
        return reply.status(400).send({ 
          error: 'incident.io integration not configured',
          message: 'Set INCIDENT_API_TOKEN environment variable',
        });
      }

      // Try to fetch a small list of incidents to test the connection
      const incidents = await client.listIncidents({ page_size: 1 });
      
      return {
        message: 'Connection to incident.io successful',
        testResult: {
          connected: true,
          incidentsAccessible: incidents.length >= 0,
        },
      };
    } catch (error) {
      logger.error('Failed to test incident.io connection', { error });
      
      return {
        message: 'Connection to incident.io failed',
        testResult: {
          connected: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        },
      };
    }
  });
}
