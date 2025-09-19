import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { getDatabase } from '../services/database';
import { logger } from '../config/logger';

interface IncidentDetailsParams {
  id: string;
}

interface IncidentActivity {
  id: string;
  type: 'status_change' | 'assignment' | 'communication' | 'created' | 'resolved';
  title: string;
  description?: string;
  actor?: {
    id: string;
    name: string;
    email?: string;
  };
  timestamp: string;
  metadata?: Record<string, unknown>;
}


export async function incidentDetailsRoutes(server: FastifyInstance): Promise<void> {
  // Get detailed incident information
  server.get<{ Params: IncidentDetailsParams }>(
    '/incidents/:id/details',
    {
      schema: {
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Incident ID' }
          },
          required: ['id']
        },
        response: {
          200: {
            type: 'object',
            description: 'Detailed incident information'
          },
          404: {
            type: 'object',
            properties: {
              error: { type: 'string' },
              message: { type: 'string' }
            }
          }
        }
      }
    },
    async (request: FastifyRequest<{ Params: IncidentDetailsParams }>, reply: FastifyReply) => {
      try {
        const { id } = request.params;
        logger.info('Fetching incident details', { incidentId: id });

        const db = getDatabase();

        // Get incident from database
        const incident = db.getIncident(id);
        if (!incident) {
          logger.warn('Incident not found in database', { incidentId: id });
          return reply.code(404).send({
            error: 'Not Found',
            message: `Incident with ID ${id} not found`
          });
        }

        logger.info('Found incident in database', { incidentId: id, name: incident.name });

        // Fetch real data from incident.io
        const incidentIOClient = require('../services/incident-io-client').getIncidentIOClient();
        
        let participants: any[] = [];
        let activity: IncidentActivity[] = [];
        let actions: any[] = [];

        try {
          // Fetch detailed incident data from incident.io
          const incidentIOData = await incidentIOClient.getIncident(id);
          
          if (incidentIOData) {
            // Extract participants from incident role assignments
            if (incidentIOData.incident_role_assignments) {
              participants = incidentIOData.incident_role_assignments
                .filter((roleAssignment: any) => roleAssignment.assignee)
                .map((roleAssignment: any) => ({
                  id: roleAssignment.assignee.id,
                  name: roleAssignment.assignee.name,
                  email: roleAssignment.assignee.email,
                  role: roleAssignment.role.name,
                  isOnline: true, // Default to true since we don't have online status from API
                  avatar: roleAssignment.assignee.name.split(' ').map((n: string) => n[0]).join('').toUpperCase()
                }));
            }

            // Add basic activity entry for incident creation
            activity.push({
              id: 'created',
              type: 'created',
              title: 'Incident reported',
              description: incidentIOData.description || incident.summary || 'Incident created',
              actor: { 
                id: 'system', 
                name: 'System'
              },
              timestamp: incident.createdAt,
              metadata: {}
            });

            // Add status change activity if incident has been updated
            if (incident.updatedAt !== incident.createdAt) {
              activity.push({
                id: 'status-update',
                type: 'status_change',
                title: `Status changed to ${incident.status}`,
                description: `Incident status updated to ${incident.status}`,
                actor: {
                  id: 'system',
                  name: 'System',
                },
                timestamp: incident.updatedAt,
                metadata: {
                  newStatus: incident.status,
                  severity: incident.severity
                }
              });
            }

            // Add resolution activity if incident is resolved
            if (incident.resolvedAt) {
              activity.push({
                id: 'resolved',
                type: 'resolved',
                title: 'Incident resolved',
                description: 'Incident has been marked as resolved',
                actor: {
                  id: 'system',
                  name: 'System',
                },
                timestamp: incident.resolvedAt,
                metadata: {
                  resolvedStatus: incident.status
                }
              });
            }
          }

          // Fetch actions/tasks for the incident
          try {
            const incidentActions = await incidentIOClient.getIncidentActions(id);
            if (incidentActions && incidentActions.length > 0) {
              actions = incidentActions.map((action: any) => ({
                id: action.id,
                title: action.title || action.name || 'Untitled action',
                description: action.description,
                status: action.status === 'completed' ? 'completed' : 
                        action.status === 'in_progress' ? 'in_progress' : 'pending',
                assignee: action.assignee ? {
                  id: action.assignee.id,
                  name: action.assignee.name,
                  email: action.assignee.email
                } : undefined,
                createdAt: action.created_at || incident.createdAt,
                updatedAt: action.updated_at || action.created_at || incident.updatedAt
              }));
            }
          } catch (actionError) {
            logger.debug('Could not fetch actions for incident', { incidentId: id, error: actionError });
          }

          // Fetch timeline/activity for the incident
          try {
            const timeline = await incidentIOClient.getIncidentTimeline(id);
            if (timeline && timeline.length > 0) {
              const timelineActivity = timeline.map((item: any, index: number) => ({
                id: item.id || `timeline-${index}`,
                type: item.type || 'communication',
                title: item.title || item.summary || 'Timeline update',
                description: item.description || item.body,
                actor: item.actor ? {
                  id: item.actor.id,
                  name: item.actor.name,
                  email: item.actor.email
                } : {
                  id: 'system',
                  name: 'System',
                },
                timestamp: item.created_at || item.timestamp || incident.updatedAt,
                metadata: item.metadata || {}
              }));
              
              // Merge timeline with existing activity and sort by timestamp
              activity = [...activity, ...timelineActivity].sort((a, b) => 
                new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
              );
            }
          } catch (timelineError) {
            logger.debug('Could not fetch timeline for incident', { incidentId: id, error: timelineError });
          }

        } catch (apiError) {
          logger.warn('Could not fetch additional data from incident.io API', { 
            incidentId: id, 
            error: apiError instanceof Error ? apiError.message : 'Unknown error' 
          });
          
          // Fallback to basic activity if API fails
          activity = [{
            id: 'created',
            type: 'created',
            title: 'Incident reported',
            description: incident.summary || 'Incident created',
            actor: { 
              id: 'system', 
              name: 'System'
            },
            timestamp: incident.createdAt,
            metadata: {}
          }];
        }

        // Build comprehensive response with real API data
        const response = {
          id: incident.id,
          number: incident.number,
          name: incident.name,
          summary: incident.summary,
          status: incident.status,
          severity: incident.severity,
          services: incident.services || [],
          team: incident.team,
          createdAt: incident.createdAt,
          updatedAt: incident.updatedAt,
          resolvedAt: incident.resolvedAt,
          slaBreached: incident.slaBreached,
          slaNextCommsAt: incident.slaNextCommsAt,
          participants,
          activity,
          actions,
          links: {
            relatedIncidents: [],
            escalations: []
          }
        };

        logger.info('Returning enhanced incident details', { 
          incidentId: id, 
          name: response.name,
          participantsCount: participants.length,
          activityCount: activity.length,
          actionsCount: actions.length
        });
        
        return reply.code(200).send(response);
      } catch (error) {
        logger.error('Error fetching incident details', { 
          error: error instanceof Error ? error.message : 'Unknown error',
          incidentId: request.params.id
        });
        
        return reply.code(500).send({
          error: 'Internal Server Error',
          message: 'Failed to fetch incident details'
        });
      }
    }
  );
}