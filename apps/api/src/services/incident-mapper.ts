import { logger } from '../config/logger';
import type { Incident, IncidentStatus, IncidentSeverity } from '../types/incident';
import type { IncidentIOIncident } from '../types/incident-io';

/**
 * Maps incident.io API data to our internal database format
 * Handles data transformation, validation, and SLA calculations
 */
export class IncidentMapper {
  /**
   * Convert incident.io incident to our database format
   */
  static mapIncidentIOToIncident(incidentIO: IncidentIOIncident): Incident {
    
    // Map status
    const status = this.mapStatus(incidentIO.status);
    
    // Map severity
    const severity = this.mapSeverity(incidentIO.severity);
    
    // Extract services from custom fields or use incident type
    const services = this.extractServices(incidentIO);
    
    // Extract team information
    const team = this.extractTeam(incidentIO);
    
    // Calculate SLA information
    const slaInfo = this.calculateSLA(incidentIO, severity || 'SEV3');

    const incident: Incident = {
      id: incidentIO.id,
      number: this.extractIncidentNumber(incidentIO),
      name: incidentIO.name,
      summary: incidentIO.description || incidentIO.summary,
      status,
      severity,
      services,
      team,
      createdAt: incidentIO.created_at,
      updatedAt: incidentIO.updated_at,
      resolvedAt: incidentIO.resolved_at,
      lastCommsAt: this.extractLastCommsTime(incidentIO),
      slaNextCommsAt: slaInfo.nextCommsAt,
      slaBreached: slaInfo.breached,
      labels: this.extractLabels(incidentIO),
    };

    logger.debug('Mapped incident.io incident to database format', {
      incidentId: incident.id,
      status: incident.status,
      severity: incident.severity,
      services: incident.services,
    });

    return incident;
  }

  /**
   * Map incident.io status to our status format
   */
  private static mapStatus(status: IncidentIOIncident['status']): IncidentStatus {
    // Safety check for status object
    if (!status) {
      logger.warn('Missing status object, defaulting to triage');
      return 'triage';
    }
    
    // Safety check for category
    if (!status.category) {
      logger.warn('Missing status category', { statusId: status.id, statusName: status.name });
      return 'triage';
    }
    
    // Map incident.io status categories to our status values
    switch (status.category) {
      case 'triage':
        return 'triage';
      case 'live':
        return 'investigating';
      case 'learning':
        return 'monitoring';
      case 'closed':
        return 'resolved';
      case 'declined':
      case 'merged':
      case 'canceled':
        return 'resolved';
      default:
        logger.warn('Unknown incident.io status category', { 
          category: status.category,
          statusName: status.name,
        });
        return 'triage';
    }
  }

  /**
   * Map incident.io severity to our severity format
   */
  private static mapSeverity(severity?: IncidentIOIncident['severity']): IncidentSeverity | undefined {
    if (!severity) return undefined;

    // Try to extract SEV level from name
    const sevMatch = severity.name.match(/(SEV[0-3]|P[0-3]|Critical|High|Medium|Low)/i);
    
    if (sevMatch) {
      const match = sevMatch[1].toUpperCase();
      
      // Direct SEV mapping
      if (match.startsWith('SEV')) {
        return match as IncidentSeverity;
      }
      
      // P-level mapping
      if (match.startsWith('P')) {
        const pLevel = match.charAt(1);
        return `SEV${pLevel}` as IncidentSeverity;
      }
      
      // Text-based mapping
      switch (match) {
        case 'CRITICAL':
          return 'SEV0';
        case 'HIGH':
          return 'SEV1';
        case 'MEDIUM':
          return 'SEV2';
        case 'LOW':
          return 'SEV3';
      }
    }

    // Fallback: use rank if available (lower rank = higher severity)
    if (severity.rank !== undefined) {
      if (severity.rank <= 1) return 'SEV0';
      if (severity.rank <= 2) return 'SEV1';
      if (severity.rank <= 3) return 'SEV2';
      return 'SEV3';
    }

    logger.warn('Could not map incident.io severity', { 
      severityName: severity.name,
      severityRank: severity.rank,
    });

    return 'SEV2'; // Default to medium severity
  }

  /**
   * Extract services from incident data
   */
  private static extractServices(incidentIO: IncidentIOIncident): string[] {
    const services: string[] = [];

    // Try to extract from custom fields first
    if (incidentIO.custom_field_entries) {
      for (const entry of incidentIO.custom_field_entries) {
        if (entry.custom_field.name.toLowerCase().includes('service') ||
            entry.custom_field.name.toLowerCase().includes('component')) {
          
          entry.values.forEach(value => {
            if (value.value_text) {
              services.push(value.value_text);
            } else if (value.value_catalog_entry) {
              services.push(value.value_catalog_entry.name);
            }
          });
        }
      }
    }

    // Fallback to incident type if no services found
    if (services.length === 0 && incidentIO.incident_type) {
      services.push(incidentIO.incident_type.name);
    }

    // Default service if none found
    if (services.length === 0) {
      services.push('unknown');
    }

    return services;
  }

  /**
   * Extract team information
   */
  private static extractTeam(incidentIO: IncidentIOIncident): string | undefined {
    // Look for incident commander or lead role
    if (incidentIO.incident_role_assignments) {
      for (const assignment of incidentIO.incident_role_assignments) {
        if (assignment.role.name.toLowerCase().includes('commander') ||
            assignment.role.name.toLowerCase().includes('lead') ||
            assignment.role.name.toLowerCase().includes('owner')) {
          
          if (assignment.assignee) {
            return assignment.assignee.name;
          }
        }
      }
    }

    // Look for team in custom fields
    if (incidentIO.custom_field_entries) {
      for (const entry of incidentIO.custom_field_entries) {
        if (entry.custom_field.name.toLowerCase().includes('team')) {
          const teamValue = entry.values[0];
          if (teamValue?.value_text) {
            return teamValue.value_text;
          } else if (teamValue?.value_catalog_entry) {
            return teamValue.value_catalog_entry.name;
          }
        }
      }
    }

    return undefined;
  }

  /**
   * Extract incident number if available
   */
  private static extractIncidentNumber(incidentIO: IncidentIOIncident): number | undefined {
    // Try to extract number from external issue reference
    if (incidentIO.external_issue_reference?.issue_name) {
      const numberMatch = incidentIO.external_issue_reference.issue_name.match(/(\d+)/);
      if (numberMatch) {
        return parseInt(numberMatch[1]);
      }
    }

    // Try to extract from incident name
    const nameMatch = incidentIO.name.match(/#(\d+)|INC-(\d+)|(\d+)/);
    if (nameMatch) {
      return parseInt(nameMatch[1] || nameMatch[2] || nameMatch[3]);
    }

    return undefined;
  }

  /**
   * Extract last communication time
   */
  private static extractLastCommsTime(incidentIO: IncidentIOIncident): string | undefined {
    // For now, use updated_at as a proxy for last communication
    // In a full implementation, you might look at incident updates or timeline
    return incidentIO.updated_at;
  }

  /**
   * Calculate next SLA communication time based on severity
   */
  private static calculateNextCommsTime(severity: string, lastCommsAt: string): string {
    const lastComms = new Date(lastCommsAt);
    const now = new Date();
    
    // SLA communication cadence based on severity (in minutes)
    const cadence = {
      'SEV0': 15,  // Every 15 minutes for critical
      'SEV1': 30,  // Every 30 minutes for high
      'SEV2': 60,  // Every hour for medium
      'SEV3': 240  // Every 4 hours for low
    };

    const intervalMinutes = cadence[severity as keyof typeof cadence] || 60;
    
    // Calculate the next communication time
    const nextComms = new Date(lastComms);
    nextComms.setMinutes(nextComms.getMinutes() + intervalMinutes);
    
    // If next comms is in the past, calculate the next interval from now
    if (nextComms <= now) {
      const nextFromNow = new Date(now);
      nextFromNow.setMinutes(nextFromNow.getMinutes() + intervalMinutes);
      return nextFromNow.toISOString();
    }
    
    return nextComms.toISOString();
  }

  /**
   * Determine if SLA is breached based on communication timing
   */
  private static calculateSLABreached(severity: string, lastCommsAt: string): boolean {
    const lastComms = new Date(lastCommsAt);
    const now = new Date();
    
    // SLA thresholds in minutes (same as cadence for this example)
    const threshold = {
      'SEV0': 15,  // 15 minutes for critical
      'SEV1': 30,  // 30 minutes for high
      'SEV2': 60,  // 1 hour for medium
      'SEV3': 240  // 4 hours for low
    };

    const thresholdMinutes = threshold[severity as keyof typeof threshold] || 60;
    const minutesSinceLastComms = (now.getTime() - lastComms.getTime()) / (1000 * 60);
    
    return minutesSinceLastComms > thresholdMinutes;
  }

  /**
   * Calculate SLA information based on severity and creation time
   */
  private static calculateSLA(incidentIO: IncidentIOIncident, severity: string): { nextCommsAt?: string; breached: boolean } {
    const lastCommsAt = this.extractLastCommsTime(incidentIO);
    
    if (!lastCommsAt) {
      return { breached: false };
    }

    const nextCommsAt = this.calculateNextCommsTime(severity, lastCommsAt);
    const breached = this.calculateSLABreached(severity, lastCommsAt);
    
    return { nextCommsAt, breached };
  }

  /**
   * Extract labels from custom fields
   */
  private static extractLabels(incidentIO: IncidentIOIncident): Record<string, unknown> | undefined {
    if (!incidentIO.custom_field_entries || incidentIO.custom_field_entries.length === 0) {
      return undefined;
    }

    const labels: Record<string, unknown> = {};

    incidentIO.custom_field_entries.forEach(entry => {
      const fieldName = entry.custom_field.name;
      const values = entry.values.map(value => {
        if (value.value_text) return value.value_text;
        if (value.value_link) return value.value_link;
        if (value.value_catalog_entry) return value.value_catalog_entry.name;
        return null;
      }).filter(Boolean);

      if (values.length > 0) {
        labels[fieldName] = values.length === 1 ? values[0] : values;
      }
    });

    return Object.keys(labels).length > 0 ? labels : undefined;
  }
}
