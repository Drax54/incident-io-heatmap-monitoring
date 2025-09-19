import { env } from '../config/env';
import { logger } from '../config/logger';
import type { 
  IncidentIOIncident, 
  IncidentIOListResponse, 
  IncidentIOError,
  IncidentIOListParams 
} from '../types/incident-io';

/**
 * incident.io API Client
 * Type-safe HTTP client with authentication, retry logic, and rate limiting
 */
export class IncidentIOClient {
  private readonly baseUrl: string;
  private readonly apiToken: string;
  private readonly maxRetries = 3;
  private readonly retryDelay = 1000; // 1 second base delay

  constructor() {
    this.baseUrl = env.INCIDENT_API_BASE;
    this.apiToken = env.INCIDENT_API_TOKEN || '';
    
    if (!this.apiToken) {
      logger.warn('incident.io API token not configured - API calls will fail');
    }
  }

  /**
   * Check if client is properly configured
   */
  isConfigured(): boolean {
    return !!this.apiToken;
  }

  /**
   * Get a single incident by ID
   */
  async getIncident(id: string): Promise<IncidentIOIncident | null> {
    try {
      const response = await this.makeRequest<{ incident: IncidentIOIncident }>(
        `/v2/incidents/${id}`
      );
      
      if (response) {
        logger.debug('Fetched incident from incident.io', { incidentId: id });
        return response.incident;
      }
      
      return null;
    } catch (error) {
      logger.error('Failed to fetch incident from incident.io', { incidentId: id, error });
      throw error;
    }
  }

  /**
   * List incidents with optional filters
   */
  async listIncidents(params: IncidentIOListParams = {}): Promise<IncidentIOIncident[]> {
    try {
      const queryParams = new URLSearchParams();
      
      // Add pagination (always include for safety)
      queryParams.append('page_size', (params.page_size || 50).toString());
      if (params.after) queryParams.append('after', params.after);
      
      // Only add filters that are supported and safe
      if (params.status_id && params.status_id.length > 0) {
        params.status_id.forEach(id => queryParams.append('status_id[]', id));
      }
      
      if (params.severity_id && params.severity_id.length > 0) {
        params.severity_id.forEach(id => queryParams.append('severity_id[]', id));
      }
      
      if (params.incident_type_id) {
        queryParams.append('incident_type_id', params.incident_type_id);
      }
      
      // Skip date filters for now as they might be causing 422 errors
      // This is common with trial accounts that have restrictions

      const url = `/v2/incidents?${queryParams.toString()}`;
      
      logger.debug('Making incident.io API request', { url, params });
      
      const response = await this.makeRequest<IncidentIOListResponse<IncidentIOIncident>>(url);
      
      if (response && response.incidents) {
        logger.info('Fetched incidents from incident.io', { 
          count: response.incidents.length,
          totalRecords: response.pagination_meta?.total_record_count,
          url,
        });
        return response.incidents;
      }
      
      logger.info('No incidents found in incident.io response', { url });
      return [];
    } catch (error) {
      logger.error('Failed to list incidents from incident.io', { 
        params, 
        error: error instanceof Error ? error.message : 'Unknown error',
        url: `/v2/incidents`,
      });
      throw error;
    }
  }

  /**
   * Get actions for a specific incident
   */
  async getIncidentActions(incidentId: string): Promise<any[]> {
    try {
      logger.debug('Fetching actions for incident', { incidentId });
      
      // Try multiple possible endpoints for actions
      const endpoints = [
        `/v2/incidents/${incidentId}/actions`,
        `/v2/actions?incident_id=${incidentId}`,
        `/v2/incidents/${incidentId}/tasks`,
        `/v2/action_items?incident_id=${incidentId}`
      ];
      
      for (const endpoint of endpoints) {
        try {
          const response = await this.makeRequest<any>(endpoint);
          if (response && (response.actions || response.action_items || response.tasks)) {
            const actions = response.actions || response.action_items || response.tasks || [];
            logger.info('Found actions for incident', { 
              incidentId, 
              count: actions.length, 
              endpoint 
            });
            return actions;
          }
        } catch (error) {
          logger.debug('Action endpoint not available', { endpoint, incidentId });
          // Continue to next endpoint
        }
      }
      
      logger.debug('No action endpoints found for incident', { incidentId });
      return [];
      
    } catch (error) {
      logger.warn('Failed to fetch actions for incident', { incidentId, error });
      return [];
    }
  }

  /**
   * Get timeline/activity for a specific incident
   */
  async getIncidentTimeline(incidentId: string): Promise<any[]> {
    try {
      logger.debug('Fetching timeline for incident', { incidentId });
      
      const endpoints = [
        `/v2/incidents/${incidentId}/timeline`,
        `/v2/incidents/${incidentId}/activity`,
        `/v2/incidents/${incidentId}/updates`
      ];
      
      for (const endpoint of endpoints) {
        try {
          const response = await this.makeRequest<any>(endpoint);
          if (response && (response.timeline || response.activity || response.updates)) {
            const timeline = response.timeline || response.activity || response.updates || [];
            logger.info('Found timeline for incident', { 
              incidentId, 
              count: timeline.length, 
              endpoint 
            });
            return timeline;
          }
        } catch (error) {
          logger.debug('Timeline endpoint not available', { endpoint, incidentId });
        }
      }
      
      logger.debug('No timeline endpoints found for incident', { incidentId });
      return [];
      
    } catch (error) {
      logger.warn('Failed to fetch timeline for incident', { incidentId, error });
      return [];
    }
  }

  /**
   * Get recent incidents (simplified - no date filtering for trial account compatibility)
   */
  async getRecentIncidents(hours = 24): Promise<IncidentIOIncident[]> {
    try {
      // For trial accounts, just get all incidents without date filtering
      // The API will return the most recent ones by default
      const incidents = await this.listIncidents({
        page_size: 100,
      });
      
      logger.debug('Fetched incidents for date filtering', {
        totalIncidents: incidents.length,
        requestedHours: hours,
      });
      
      // Filter by date locally if we got results
      if (incidents.length > 0 && hours > 0) {
        const since = new Date(Date.now() - hours * 60 * 60 * 1000);
        
        const filtered = incidents.filter(incident => {
          if (!incident.created_at) {
            logger.warn('Incident missing created_at timestamp', { incidentId: incident.id });
            return false;
          }
          const createdAt = new Date(incident.created_at);
          return createdAt >= since;
        });
        
        logger.debug('Date filtering results', {
          originalCount: incidents.length,
          filteredCount: filtered.length,
          hoursBack: hours,
        });
        
        return filtered;
      }
      
      return incidents;
    } catch (error) {
      logger.error('Failed to get recent incidents', {
        error: error instanceof Error ? error.message : 'Unknown error',
        hours,
      });
      throw error;
    }
  }

  /**
   * Get active incidents (not resolved)
   */
  async getActiveIncidents(): Promise<IncidentIOIncident[]> {
    try {
      // Get all incidents and filter for active ones locally
      const incidents = await this.listIncidents({
        page_size: 100,
      });
      
      // Filter for active incidents (not closed or completed)
      return incidents.filter(incident => {
        // Safety check for status and category
        if (!incident.status || !incident.status.category) {
          logger.warn('Incident missing status category', { incidentId: incident.id });
          return false;
        }
        
        return incident.status.category === 'live' || 
               incident.status.category === 'triage';
        // Note: 'declined', 'merged', 'canceled', 'learning', 'closed' are considered inactive
      });
    } catch (error) {
      logger.error('Failed to get active incidents', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Make authenticated HTTP request with retry logic
   */
  private async makeRequest<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T | null> {
    if (!this.isConfigured()) {
      throw new Error('incident.io API client not configured - missing API token');
    }

    const url = `${this.baseUrl}${endpoint}`;
    
    const requestOptions: RequestInit = {
      ...options,
      headers: {
        'Authorization': `Bearer ${this.apiToken}`,
        'Content-Type': 'application/json',
        'User-Agent': 'IncidentDashboard/1.0',
        ...options.headers,
      },
    };

    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        logger.debug('Making request to incident.io', { 
          url: endpoint, 
          attempt,
          method: requestOptions.method || 'GET',
        });

        const response = await fetch(url, requestOptions);

        // Handle rate limiting
        if (response.status === 429) {
          const retryAfter = response.headers.get('Retry-After');
          const delay = retryAfter ? parseInt(retryAfter) * 1000 : this.retryDelay * attempt;
          
          logger.warn('Rate limited by incident.io API', { 
            retryAfter: delay,
            attempt,
          });
          
          if (attempt < this.maxRetries) {
            await this.sleep(delay);
            continue;
          }
        }

        // Handle 404 - incident not found
        if (response.status === 404) {
          logger.debug('Incident not found', { url: endpoint });
          return null;
        }

        // Handle other errors
        if (!response.ok) {
          const errorBody = await response.text();
          let errorData: IncidentIOError | null = null;
          
          try {
            errorData = JSON.parse(errorBody);
          } catch {
            // Error body is not JSON
          }

          const error = new Error(
            `incident.io API error: ${response.status} ${response.statusText}`
          );
          
          logger.error('incident.io API error', {
            status: response.status,
            statusText: response.statusText,
            errorData,
            url: endpoint,
          });

          throw error;
        }

        const data = await response.json();
        
        logger.debug('Successful request to incident.io', { 
          url: endpoint,
          status: response.status,
        });

        return data as T;

      } catch (error) {
        lastError = error as Error;
        
        logger.warn('Request to incident.io failed', {
          url: endpoint,
          attempt,
          error: lastError.message,
        });

        if (attempt < this.maxRetries) {
          const delay = this.retryDelay * Math.pow(2, attempt - 1); // Exponential backoff
          await this.sleep(delay);
        }
      }
    }

    logger.error('All retries exhausted for incident.io request', {
      url: endpoint,
      maxRetries: this.maxRetries,
      lastError: lastError?.message,
    });

    throw lastError || new Error('Request failed after all retries');
  }

  /**
   * Sleep for specified milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Singleton instance
let clientInstance: IncidentIOClient | null = null;

export function getIncidentIOClient(): IncidentIOClient {
  if (!clientInstance) {
    clientInstance = new IncidentIOClient();
  }
  return clientInstance;
}
