import Database from 'better-sqlite3';
import { existsSync, mkdirSync } from 'fs';
import { dirname } from 'path';
import { env } from '../config/env';
import { logger } from '../config/logger';
import type { Incident, EventLog, IncidentStats } from '../types/incident';

/**
 * SQLite Database Service
 * Simple, fast, and reliable database operations for incident management
 */
export class DatabaseService {
  private db: Database.Database;

  constructor() {
    // Ensure data directory exists
    const dbPath = env.DATABASE_URL;
    const dbDir = dirname(dbPath);
    
    if (!existsSync(dbDir)) {
      mkdirSync(dbDir, { recursive: true });
      logger.info('Created database directory', { path: dbDir });
    }

    // Initialize database
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL'); // Better performance for concurrent access
    this.db.pragma('foreign_keys = ON'); // Enable foreign key constraints
    
    logger.info('Database connected', { path: dbPath });
    
    // Initialize schema
    this.initializeSchema();
  }

  /**
   * Initialize database schema
   */
  private initializeSchema(): void {
    const createIncidentsTable = `
      CREATE TABLE IF NOT EXISTS incidents (
        id TEXT PRIMARY KEY,
        number INTEGER,
        name TEXT NOT NULL,
        summary TEXT,
        status TEXT NOT NULL CHECK (status IN ('triage', 'investigating', 'monitoring', 'resolved')),
        severity TEXT CHECK (severity IN ('SEV0', 'SEV1', 'SEV2', 'SEV3')),
        services TEXT NOT NULL, -- JSON array as string
        team TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        resolved_at TEXT,
        last_comms_at TEXT,
        sla_next_comms_at TEXT,
        sla_breached INTEGER NOT NULL DEFAULT 0 CHECK (sla_breached IN (0, 1)),
        labels TEXT -- JSON object as string
      )
    `;

    const createEventLogsTable = `
      CREATE TABLE IF NOT EXISTS event_logs (
        id TEXT PRIMARY KEY,
        incident_id TEXT NOT NULL,
        type TEXT NOT NULL,
        payload TEXT NOT NULL, -- JSON object as string
        created_at TEXT NOT NULL,
        FOREIGN KEY (incident_id) REFERENCES incidents (id) ON DELETE CASCADE
      )
    `;

    const createIndexes = `
      CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents (status);
      CREATE INDEX IF NOT EXISTS idx_incidents_severity ON incidents (severity);
      CREATE INDEX IF NOT EXISTS idx_incidents_created_at ON incidents (created_at);
      CREATE INDEX IF NOT EXISTS idx_incidents_sla_breached ON incidents (sla_breached);
      CREATE INDEX IF NOT EXISTS idx_event_logs_incident_id ON event_logs (incident_id);
      CREATE INDEX IF NOT EXISTS idx_event_logs_created_at ON event_logs (created_at);
    `;

    try {
      this.db.exec(createIncidentsTable);
      this.db.exec(createEventLogsTable);
      this.db.exec(createIndexes);
      
      logger.info('Database schema initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize database schema', { error });
      throw error;
    }
  }

  /**
   * Insert or update an incident
   */
  upsertIncident(incident: Incident): void {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO incidents (
        id, number, name, summary, status, severity, services, team,
        created_at, updated_at, resolved_at, last_comms_at, sla_next_comms_at,
        sla_breached, labels
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    try {
      stmt.run(
        incident.id,
        incident.number || null,
        incident.name,
        incident.summary || null,
        incident.status,
        incident.severity || null,
        JSON.stringify(incident.services),
        incident.team || null,
        incident.createdAt,
        incident.updatedAt,
        incident.resolvedAt || null,
        incident.lastCommsAt || null,
        incident.slaNextCommsAt || null,
        incident.slaBreached ? 1 : 0,
        incident.labels ? JSON.stringify(incident.labels) : null
      );

      logger.debug('Incident upserted', { incidentId: incident.id });
    } catch (error) {
      logger.error('Failed to upsert incident', { incidentId: incident.id, error });
      throw error;
    }
  }

  /**
   * Get incident by ID
   */
  getIncident(id: string): Incident | null {
    const stmt = this.db.prepare('SELECT * FROM incidents WHERE id = ?');
    const row = stmt.get(id) as any;
    
    if (!row) return null;
    
    return this.mapRowToIncident(row);
  }

  /**
   * Delete incident by ID
   */
  deleteIncident(id: string): boolean {
    try {
      const stmt = this.db.prepare('DELETE FROM incidents WHERE id = ?');
      const result = stmt.run(id);
      
      logger.info('Deleted incident from database', { 
        incidentId: id,
        changes: result.changes,
      });
      
      return result.changes > 0;
    } catch (error) {
      logger.error('Failed to delete incident', { incidentId: id, error });
      throw error;
    }
  }

  /**
   * Get all active incidents (not resolved)
   */
  getActiveIncidents(): Incident[] {
    const stmt = this.db.prepare(`
      SELECT * FROM incidents 
      WHERE status != 'resolved' 
      ORDER BY created_at DESC
    `);
    
    const rows = stmt.all() as any[];
    return rows.map(row => this.mapRowToIncident(row));
  }

  /**
   * Get incidents with filters
   */
  getIncidents(filters: {
    status?: string[];
    severity?: string[];
    services?: string[];
    slaBreached?: boolean;
    limit?: number;
  } = {}): Incident[] {
    let query = 'SELECT * FROM incidents WHERE 1=1';
    const params: any[] = [];

    if (filters.status && filters.status.length > 0) {
      query += ` AND status IN (${filters.status.map(() => '?').join(',')})`;
      params.push(...filters.status);
    }

    if (filters.severity && filters.severity.length > 0) {
      query += ` AND severity IN (${filters.severity.map(() => '?').join(',')})`;
      params.push(...filters.severity);
    }

    if (filters.slaBreached !== undefined) {
      query += ' AND sla_breached = ?';
      params.push(filters.slaBreached ? 1 : 0);
    }

    query += ' ORDER BY created_at DESC';

    if (filters.limit) {
      query += ' LIMIT ?';
      params.push(filters.limit);
    }

    const stmt = this.db.prepare(query);
    const rows = stmt.all(...params) as any[];
    
    let incidents = rows.map(row => this.mapRowToIncident(row));

    // Filter by services (JSON array search)
    if (filters.services && filters.services.length > 0) {
      incidents = incidents.filter(incident => 
        filters.services!.some(service => incident.services.includes(service))
      );
    }

    return incidents;
  }

  /**
   * Add event log
   */
  addEventLog(eventLog: EventLog): void {
    const stmt = this.db.prepare(`
      INSERT INTO event_logs (id, incident_id, type, payload, created_at)
      VALUES (?, ?, ?, ?, ?)
    `);

    try {
      stmt.run(
        eventLog.id,
        eventLog.incidentId,
        eventLog.type,
        JSON.stringify(eventLog.payload),
        eventLog.createdAt
      );

      logger.debug('Event log added', { eventId: eventLog.id, incidentId: eventLog.incidentId });
    } catch (error) {
      logger.error('Failed to add event log', { eventLog, error });
      throw error;
    }
  }

  /**
   * Get incident statistics
   */
  getIncidentStats(): IncidentStats {
    const totalActiveStmt = this.db.prepare(`
      SELECT COUNT(*) as count FROM incidents WHERE status != 'resolved'
    `);
    const totalActive = (totalActiveStmt.get() as any).count;

    const totalBreachedStmt = this.db.prepare(`
      SELECT COUNT(*) as count FROM incidents WHERE sla_breached = 1 AND status != 'resolved'
    `);
    const totalBreached = (totalBreachedStmt.get() as any).count;

    const bySeverityStmt = this.db.prepare(`
      SELECT severity, COUNT(*) as count 
      FROM incidents 
      WHERE status != 'resolved' AND severity IS NOT NULL
      GROUP BY severity
    `);
    const severityRows = bySeverityStmt.all() as any[];
    const bySeverity = severityRows.reduce((acc, row) => {
      acc[row.severity] = row.count;
      return acc;
    }, {} as Record<string, number>);

    const byStatusStmt = this.db.prepare(`
      SELECT status, COUNT(*) as count 
      FROM incidents 
      WHERE status != 'resolved'
      GROUP BY status
    `);
    const statusRows = byStatusStmt.all() as any[];
    const byStatus = statusRows.reduce((acc, row) => {
      acc[row.status] = row.count;
      return acc;
    }, {} as Record<string, number>);

    // Service stats (requires JSON parsing)
    const incidents = this.getActiveIncidents();
    const byService: Record<string, number> = {};
    incidents.forEach(incident => {
      incident.services.forEach(service => {
        byService[service] = (byService[service] || 0) + 1;
      });
    });

    return {
      totalActive,
      totalBreached,
      bySeverity: bySeverity as any,
      byStatus: byStatus as any,
      byService,
    };
  }

  /**
   * Map database row to Incident object
   */
  private mapRowToIncident(row: any): Incident {
    return {
      id: row.id,
      number: row.number,
      name: row.name,
      summary: row.summary,
      status: row.status,
      severity: row.severity,
      services: JSON.parse(row.services),
      team: row.team,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      resolvedAt: row.resolved_at,
      lastCommsAt: row.last_comms_at,
      slaNextCommsAt: row.sla_next_comms_at,
      slaBreached: row.sla_breached === 1,
      labels: row.labels ? JSON.parse(row.labels) : undefined,
    };
  }

  /**
   * Close database connection
   */
  close(): void {
    this.db.close();
    logger.info('Database connection closed');
  }
}

// Singleton instance
let dbInstance: DatabaseService | null = null;

export function getDatabase(): DatabaseService {
  if (!dbInstance) {
    dbInstance = new DatabaseService();
  }
  return dbInstance;
}
