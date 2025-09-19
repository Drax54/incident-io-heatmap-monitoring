/**
 * TypeScript types for incident.io API responses
 * Based on https://api-docs.incident.io/
 */

export interface IncidentIOIncident {
  id: string;
  name: string;
  description?: string;
  summary?: string;
  status: IncidentIOStatus;
  severity?: IncidentIOSeverity;
  incident_type?: IncidentIOIncidentType;
  created_at: string;
  updated_at: string;
  resolved_at?: string;
  incident_role_assignments?: IncidentIORole[];
  custom_field_entries?: IncidentIOCustomField[];
  external_issue_reference?: {
    issue_name?: string;
    issue_permalink?: string;
  };
}

export interface IncidentIOStatus {
  id: string;
  name: string;
  rank: number;
  category: 'triage' | 'declined' | 'merged' | 'canceled' | 'live' | 'learning' | 'closed';
}

export interface IncidentIOSeverity {
  id: string;
  name: string;
  rank: number;
  description?: string;
}

export interface IncidentIOIncidentType {
  id: string;
  name: string;
  description?: string;
}

export interface IncidentIORole {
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
}

export interface IncidentIOCustomField {
  id: string;
  custom_field: {
    id: string;
    name: string;
    field_type: string;
  };
  values: IncidentIOCustomFieldValue[];
}

export interface IncidentIOCustomFieldValue {
  id: string;
  value_text?: string;
  value_link?: string;
  value_catalog_entry?: {
    id: string;
    name: string;
  };
}

export interface IncidentIOListResponse<T> {
  incidents?: T[];
  pagination_meta?: {
    after?: string;
    page_size: number;
    total_record_count?: number;
  };
}

export interface IncidentIOError {
  type: string;
  status: number;
  request_id: string;
  errors: Array<{
    code: string;
    message: string;
    source?: {
      field?: string;
    };
  }>;
}

// API Query Parameters
export interface IncidentIOListParams {
  page_size?: number;
  after?: string;
  status_id?: string[];
  severity_id?: string[];
  incident_type_id?: string;
  created_at?: {
    gte?: string;
    lte?: string;
  };
}
