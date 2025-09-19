/**
 * TypeScript types for incident management
 * Based on incident.io API structure and our requirements
 */

export interface Incident {
  id: string;
  number?: number | undefined;
  name: string;
  summary?: string | undefined;
  status: IncidentStatus;
  severity?: IncidentSeverity | undefined;
  services: string[];
  team?: string | undefined;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
  resolvedAt?: string | undefined; // ISO string
  lastCommsAt?: string | undefined; // ISO string
  slaNextCommsAt?: string | undefined; // ISO string
  slaBreached: boolean;
  labels?: Record<string, unknown> | undefined;
}

export type IncidentStatus = 'triage' | 'investigating' | 'monitoring' | 'resolved';

export type IncidentSeverity = 'SEV0' | 'SEV1' | 'SEV2' | 'SEV3';

export interface EventLog {
  id: string;
  incidentId: string;
  type: EventType;
  payload: Record<string, unknown>;
  createdAt: string; // ISO string
}

export type EventType = 
  | 'incident_created'
  | 'incident_updated' 
  | 'incident_resolved'
  | 'status_changed'
  | 'severity_changed'
  | 'webhook_received';

export interface IncidentStats {
  totalActive: number;
  totalBreached: number;
  bySeverity: Record<IncidentSeverity, number>;
  byStatus: Record<IncidentStatus, number>;
  byService: Record<string, number>;
}

export interface HeatmapData {
  timeSlot: string;
  service: string;
  incidentCount: number;
  severityWeight: number;
  incidents: Pick<Incident, 'id' | 'name' | 'severity'>[];
}
