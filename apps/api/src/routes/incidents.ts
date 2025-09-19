import { FastifyInstance } from 'fastify';
import { randomUUID } from 'crypto';
import { getDatabase } from '../services/database';
import { getIncidentIOClient } from '../services/incident-io-client';
import { IncidentMapper } from '../services/incident-mapper';
import { getSSEService } from '../services/sse-service';
import { logger } from '../config/logger';
import type { Incident } from '../types/incident';

/**
 * Incident routes for real incident.io integration
 */
export async function incidentRoutes(server: FastifyInstance): Promise<void> {
  const db = getDatabase();
  const incidentIOClient = getIncidentIOClient();
  const sseService = getSSEService();

  // Get all incidents (from database, synced from incident.io)
  server.get('/incidents', async (request, reply) => {
    try {
      const { status, severity, services, slaBreached, limit, sync } = request.query as any;
      
      // Optional: Sync with incident.io before returning data
      if (sync === 'true' && incidentIOClient.isConfigured()) {
        logger.info('Syncing incidents from incident.io API');
        try {
          const recentIncidents = await incidentIOClient.getRecentIncidents(24); // Last 24 hours
          
          for (const incidentIOData of recentIncidents) {
            const incident = IncidentMapper.mapIncidentIOToIncident(incidentIOData);
            db.upsertIncident(incident);
          }
          
          logger.info('Successfully synced incidents from incident.io', { 
            count: recentIncidents.length 
          });
        } catch (syncError) {
          logger.warn('Failed to sync from incident.io, returning cached data', { 
            error: syncError instanceof Error ? syncError.message : 'Unknown error' 
          });
        }
      }
      
      const filters: any = {};
      if (status) filters.status = Array.isArray(status) ? status : [status];
      if (severity) filters.severity = Array.isArray(severity) ? severity : [severity];
      if (services) filters.services = Array.isArray(services) ? services : [services];
      if (slaBreached !== undefined) filters.slaBreached = slaBreached === 'true';
      if (limit) filters.limit = parseInt(limit);

      const incidents = db.getIncidents(filters);
      
      return {
        incidents,
        count: incidents.length,
        filters,
        isConfigured: incidentIOClient.isConfigured(),
        lastSync: incidents.length > 0 ? incidents[0]?.updatedAt : null,
      };
    } catch (error) {
      logger.error('Failed to get incidents', { error });
      return reply.status(500).send({ error: 'Failed to get incidents' });
    }
  });

  // Get incident by ID
  server.get('/incidents/:id', async (request, reply) => {
    try {
      const { id } = request.params as { id: string };
      const incident = db.getIncident(id);
      
      if (!incident) {
        return reply.status(404).send({ error: 'Incident not found' });
      }
      
      return { incident };
    } catch (error) {
      logger.error('Failed to get incident', { error });
      return reply.status(500).send({ error: 'Failed to get incident' });
    }
  });

  // Create test incident
  server.post('/incidents', async (request, reply) => {
    try {
      const body = request.body as any;
      
      const incident: Incident = {
        id: randomUUID(),
        number: Math.floor(Math.random() * 10000),
        name: body.name || 'Test Incident',
        summary: body.summary || 'This is a test incident',
        status: body.status || 'triage',
        severity: body.severity || 'SEV2',
        services: body.services || ['web-app', 'api'],
        team: body.team || 'engineering',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        slaBreached: false,
      };

      db.upsertIncident(incident);
      
      // Add creation event log
      db.addEventLog({
        id: randomUUID(),
        incidentId: incident.id,
        type: 'incident_created',
        payload: { source: 'api_test' },
        createdAt: new Date().toISOString(),
      });

      logger.info('Test incident created', { incidentId: incident.id });
      
      return reply.status(201).send({ incident });
    } catch (error) {
      logger.error('Failed to create incident', { error });
      return reply.status(500).send({ error: 'Failed to create incident' });
    }
  });

  // Get incident statistics
  server.get('/incidents/stats', async (_request, reply) => {
    try {
      const stats = db.getIncidentStats();
      return { stats };
    } catch (error) {
      logger.error('Failed to get incident stats', { error });
      return reply.status(500).send({ error: 'Failed to get incident stats' });
    }
  });

  // Get active incidents only
  server.get('/incidents/active', async (_request, reply) => {
    try {
      const incidents = db.getActiveIncidents();
      return {
        incidents,
        count: incidents.length,
        isConfigured: incidentIOClient.isConfigured(),
      };
    } catch (error) {
      logger.error('Failed to get active incidents', { error });
      return reply.status(500).send({ error: 'Failed to get active incidents' });
    }
  });

  // Sync incidents from incident.io API
  server.post('/incidents/sync', async (request, reply) => {
    try {
      if (!incidentIOClient.isConfigured()) {
        return reply.status(400).send({
          error: 'incident.io API not configured',
          message: 'Set INCIDENT_API_TOKEN environment variable',
        });
      }

      logger.info('Manual sync requested from incident.io API');
      
      // Fetch recent incidents from incident.io
      const recentIncidents = await incidentIOClient.getRecentIncidents(24 * 7); // Last week
      const syncedCount = recentIncidents.length;
      
      // Convert and store incidents
      const incidents: Incident[] = [];
      logger.info('Processing incidents from incident.io', { 
        totalFetched: recentIncidents.length,
      });
      
      for (const incidentIOData of recentIncidents) {
        try {
          // Add safety check for incident data
          if (!incidentIOData || !incidentIOData.id) {
            logger.warn('Invalid incident data received', { incidentId: incidentIOData?.id });
            continue;
          }
          
          const incident = IncidentMapper.mapIncidentIOToIncident(incidentIOData);
          db.upsertIncident(incident);
          incidents.push(incident);
          
          logger.debug('Successfully stored incident', { 
            incidentId: incident.id,
            name: incident.name,
            status: incident.status,
          });
          
          // Broadcast update via SSE
          sseService.broadcastIncidentUpdate(incident, 'updated');
        } catch (mapError) {
          logger.error('Failed to map incident', {
            incidentId: incidentIOData?.id || 'unknown',
            error: mapError instanceof Error ? mapError.message : 'Unknown error',
          });
          // Continue processing other incidents
        }
      }
      
      const message = syncedCount === 0 
        ? 'Sync completed - no incidents found (all systems operational!)' 
        : 'Incidents synced successfully';
      
      logger.info('Successfully synced incidents from incident.io', { 
        syncedCount,
        message,
        reqId: request.id,
      });
      
      return {
        success: true,
        message,
        syncedCount,
        incidents: incidents.slice(0, 10), // Return first 10 for preview
        timestamp: new Date().toISOString(),
        note: syncedCount === 0 ? 'No incidents found - this means your systems are healthy!' : undefined,
      };
      
    } catch (error) {
      logger.error('Failed to sync incidents from incident.io', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        reqId: request.id,
      });
      
      return reply.status(500).send({
        error: 'Failed to sync incidents',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  // Cleanup endpoint to remove test incidents
  server.delete('/incidents/test-cleanup', async (_, reply) => {
    try {
      // Get all test incidents
      const allIncidents = db.getIncidents();
      const testIncidents = allIncidents.filter(incident => 
        incident.name === 'Test Webhook Incident' || 
        incident.id.startsWith('test-incident-')
      );
      
      // Delete each test incident
      let deletedCount = 0;
      for (const testIncident of testIncidents) {
        try {
          db.deleteIncident(testIncident.id);
          deletedCount++;
        } catch (error) {
          logger.warn('Failed to delete test incident', { 
            incidentId: testIncident.id, 
            error 
          });
        }
      }
      
      logger.info('Cleaned up test incidents', { 
        totalFound: testIncidents.length,
        deleted: deletedCount,
      });
      
      return {
        success: true,
        message: 'Test incidents cleaned up successfully',
        deleted: deletedCount,
        remaining: allIncidents.length - deletedCount,
      };
    } catch (error) {
      logger.error('Failed to cleanup test incidents', { error });
      return reply.status(500).send({
        error: 'Cleanup failed',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });


  // Get historical metrics for trends
  server.get('/incidents/metrics', async (request, reply) => {
    try {
      const { hours = 24 } = request.query as any;
      const hoursAgo = parseInt(hours);
      
      const allIncidents = db.getIncidents();
      const cutoffTime = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
      
      // Split incidents into current and previous periods
      const currentPeriodIncidents = allIncidents.filter(inc => 
        new Date(inc.createdAt) >= cutoffTime);
      const previousPeriodIncidents = allIncidents.filter(inc => 
        new Date(inc.createdAt) < cutoffTime && 
        new Date(inc.createdAt) >= new Date(cutoffTime.getTime() - hoursAgo * 60 * 60 * 1000));
      
      // Calculate metrics for both periods
      const currentMetrics = {
        total: currentPeriodIncidents.length,
        active: currentPeriodIncidents.filter(inc => inc.status !== 'resolved').length,
        critical: currentPeriodIncidents.filter(inc => inc.severity === 'SEV0' || inc.severity === 'SEV1').length,
        slaBreached: currentPeriodIncidents.filter(inc => inc.slaBreached).length,
        resolved: currentPeriodIncidents.filter(inc => inc.status === 'resolved').length
      };
      
      const previousMetrics = {
        total: previousPeriodIncidents.length,
        active: previousPeriodIncidents.filter(inc => inc.status !== 'resolved').length,
        critical: previousPeriodIncidents.filter(inc => inc.severity === 'SEV0' || inc.severity === 'SEV1').length,
        slaBreached: previousPeriodIncidents.filter(inc => inc.slaBreached).length,
        resolved: previousPeriodIncidents.filter(inc => inc.status === 'resolved').length
      };
      
      // Calculate trends
      const calculateTrend = (current: number, previous: number) => {
        if (previous === 0) return current > 0 ? 100 : 0;
        return Math.round(((current - previous) / previous) * 100);
      };
      
      const trends = {
        total: calculateTrend(currentMetrics.total, previousMetrics.total),
        active: calculateTrend(currentMetrics.active, previousMetrics.active),
        critical: calculateTrend(currentMetrics.critical, previousMetrics.critical),
        slaBreached: calculateTrend(currentMetrics.slaBreached, previousMetrics.slaBreached),
        resolved: calculateTrend(currentMetrics.resolved, previousMetrics.resolved)
      };
      
      return {
        success: true,
        period: `${hoursAgo} hours`,
        current: currentMetrics,
        previous: previousMetrics,
        trends,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      logger.error('Failed to get incident metrics', { error });
      return reply.status(500).send({
        error: 'Failed to get metrics',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  // Get real-time dashboard data
  server.get('/incidents/dashboard', async (request, reply) => {
    try {
      const { autoSync } = request.query as any;
      
      // Auto-sync if requested and configured
      if (autoSync === 'true' && incidentIOClient.isConfigured()) {
        try {
          const recentIncidents = await incidentIOClient.getActiveIncidents();
          for (const incidentIOData of recentIncidents) {
            const incident = IncidentMapper.mapIncidentIOToIncident(incidentIOData);
            db.upsertIncident(incident);
          }
        } catch (syncError) {
          logger.warn('Auto-sync failed, using cached data', { syncError });
        }
      }
      
      // Get active incidents and filter out test data
      const allActiveIncidents = db.getActiveIncidents();
      
      // Filter out only the specific test incidents we created, not real incident.io data
      // Real incident.io incidents have IDs that start with "01K" (Kubernetes style)
      const activeIncidents = allActiveIncidents.filter(incident => {
        // Keep incidents that have incident.io style IDs (start with "01K")
        if (incident.id.startsWith('01K')) {
          return true;
        }
        
        // Filter out our specific test incidents (with UUIDs)
        const testIncidentNames = [
          'Payment Gateway Error',
          'Frontend Server Down', 
          'Database Slow Response',
          'Test Webhook Incident'
        ];
        
        // Remove only if it's a test incident (has UUID and matches test names)
        const isTestIncident = testIncidentNames.includes(incident.name) && 
                              incident.id.includes('-') && 
                              incident.id.length === 36; // UUID length
        
        return !isTestIncident && !incident.id.startsWith('test-');
      });
      
      const stats = db.getIncidentStats();
      
      logger.info('Dashboard filtered incidents', {
        total: allActiveIncidents.length,
        filtered: activeIncidents.length,
        removed: allActiveIncidents.length - activeIncidents.length
      });
      
      return {
        activeIncidents,
        stats: {
          ...stats,
          total: activeIncidents.length,
          active: activeIncidents.length
        },
        isConfigured: incidentIOClient.isConfigured(),
        timestamp: new Date().toISOString(),
        sseConnections: sseService.getMetrics().activeConnections,
      };
      
    } catch (error) {
      logger.error('Failed to get dashboard data', { error });
      return reply.status(500).send({ error: 'Failed to get dashboard data' });
    }
  });
}
