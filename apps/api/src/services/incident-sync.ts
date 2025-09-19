import { randomUUID } from 'crypto';
import { getDatabase } from './database';
import { getIncidentIOClient } from './incident-io-client';
import { IncidentMapper } from './incident-mapper';
import { logger } from '../config/logger';
import type { Incident } from '../types/incident';

/**
 * Service for syncing incidents from incident.io to our database
 */
export class IncidentSyncService {
  private readonly db = getDatabase();
  private readonly client = getIncidentIOClient();

  /**
   * Sync a single incident by ID
   */
  async syncIncident(incidentId: string): Promise<Incident | null> {
    try {
      if (!this.client.isConfigured()) {
        logger.warn('Cannot sync incident - incident.io client not configured');
        return null;
      }

      logger.info('Syncing incident from incident.io', { incidentId });

      const incidentIO = await this.client.getIncident(incidentId);
      if (!incidentIO) {
        logger.warn('Incident not found in incident.io', { incidentId });
        return null;
      }

      // Map to our format
      const incident = IncidentMapper.mapIncidentIOToIncident(incidentIO);

      // Store in database
      this.db.upsertIncident(incident);

      // Add sync event log
      this.db.addEventLog({
        id: randomUUID(),
        incidentId: incident.id,
        type: 'incident_updated',
        payload: {
          source: 'incident.io_sync',
          syncedAt: new Date().toISOString(),
        },
        createdAt: new Date().toISOString(),
      });

      logger.info('Successfully synced incident', { 
        incidentId: incident.id,
        status: incident.status,
        severity: incident.severity,
      });

      return incident;

    } catch (error) {
      logger.error('Failed to sync incident', { incidentId, error });
      throw error;
    }
  }

  /**
   * Sync all active incidents
   */
  async syncActiveIncidents(): Promise<{ synced: number; errors: number }> {
    try {
      if (!this.client.isConfigured()) {
        logger.warn('Cannot sync incidents - incident.io client not configured');
        return { synced: 0, errors: 0 };
      }

      logger.info('Starting sync of active incidents from incident.io');

      const incidents = await this.client.getActiveIncidents();
      
      let synced = 0;
      let errors = 0;

      for (const incidentIO of incidents) {
        try {
          const incident = IncidentMapper.mapIncidentIOToIncident(incidentIO);
          this.db.upsertIncident(incident);

          // Add sync event log
          this.db.addEventLog({
            id: randomUUID(),
            incidentId: incident.id,
            type: 'incident_updated',
            payload: {
              source: 'incident.io_bulk_sync',
              syncedAt: new Date().toISOString(),
            },
            createdAt: new Date().toISOString(),
          });

          synced++;
        } catch (error) {
          logger.error('Failed to sync individual incident', { 
            incidentId: incidentIO.id,
            error,
          });
          errors++;
        }
      }

      logger.info('Completed sync of active incidents', { 
        total: incidents.length,
        synced,
        errors,
      });

      return { synced, errors };

    } catch (error) {
      logger.error('Failed to sync active incidents', { error });
      throw error;
    }
  }

  /**
   * Sync recent incidents (last N hours)
   */
  async syncRecentIncidents(hours = 24): Promise<{ synced: number; errors: number }> {
    try {
      if (!this.client.isConfigured()) {
        logger.warn('Cannot sync incidents - incident.io client not configured');
        return { synced: 0, errors: 0 };
      }

      logger.info('Starting sync of recent incidents from incident.io', { hours });

      const incidents = await this.client.getRecentIncidents(hours);
      
      let synced = 0;
      let errors = 0;

      for (const incidentIO of incidents) {
        try {
          const incident = IncidentMapper.mapIncidentIOToIncident(incidentIO);
          this.db.upsertIncident(incident);

          // Add sync event log
          this.db.addEventLog({
            id: randomUUID(),
            incidentId: incident.id,
            type: 'incident_updated',
            payload: {
              source: 'incident.io_recent_sync',
              hours,
              syncedAt: new Date().toISOString(),
            },
            createdAt: new Date().toISOString(),
          });

          synced++;
        } catch (error) {
          logger.error('Failed to sync individual incident', { 
            incidentId: incidentIO.id,
            error,
          });
          errors++;
        }
      }

      logger.info('Completed sync of recent incidents', { 
        hours,
        total: incidents.length,
        synced,
        errors,
      });

      return { synced, errors };

    } catch (error) {
      logger.error('Failed to sync recent incidents', { error });
      throw error;
    }
  }

  /**
   * Get sync status
   */
  getSyncStatus(): {
    configured: boolean;
    lastSync?: string;
    totalIncidents: number;
    activeIncidents: number;
  } {
    const configured = this.client.isConfigured();
    const activeIncidents = this.db.getActiveIncidents();
    const allIncidents = this.db.getIncidents();

    return {
      configured,
      totalIncidents: allIncidents.length,
      activeIncidents: activeIncidents.length,
    };
  }
}

// Singleton instance
let syncService: IncidentSyncService | null = null;

export function getIncidentSyncService(): IncidentSyncService {
  if (!syncService) {
    syncService = new IncidentSyncService();
  }
  return syncService;
}
