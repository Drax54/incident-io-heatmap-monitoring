# Implementation Plan: Real-time Incident Heatmap & SLA Dashboard

## Overview
Building a modern SaaS-style incident management dashboard with real-time updates, comprehensive logging, and exceptional UX. This plan breaks down the project into manageable steps with detailed explanations.

---

## Phase 1: Foundation & Backend Core (Steps 1-8)

### Step 1: Project Structure Setup
**Goal**: Create clean monorepo structure with proper TypeScript configuration
**Files to create**:
- `apps/api/` - Backend API service
- `apps/web/` - React frontend
- Root configuration files

**Implementation details**:
- Separate package.json for each app
- Shared TypeScript configs
- ESLint + Prettier for code quality
- Git configuration and .gitignore

### Step 2: Backend API Foundation  
**Goal**: Initialize Fastify server with TypeScript, logging, and basic middleware
**Key components**:
- Fastify server with TypeScript support
- Winston logger with structured logging
- CORS, helmet for security
- Health check endpoint
- Environment validation with Zod

**Architecture decisions**:
- Fastify chosen for performance and TypeScript support
- Winston for production-ready logging
- Zod for runtime type validation

### Step 3: Environment Configuration (MOVED FROM STEP 4)
**Goal**: Secure environment variable handling with validation
**Required variables**:
```typescript
const envSchema = z.object({
  PORT: z.coerce.number().default(8787),
  WEB_ORIGIN: z.string().url(),
  INCIDENT_API_BASE: z.string().url(),
  INCIDENT_API_TOKEN: z.string().min(1),
  SVIX_SECRET: z.string().min(1),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info')
});
```

### Step 4: Incident.io API Wrapper (MOVED FROM STEP 5)
**Goal**: Type-safe HTTP client for incident.io API with retry logic
**Features**:
- Typed API responses
- Automatic retries with exponential backoff
- Rate limiting respect
- Comprehensive error handling
- Request/response logging

**API endpoints to implement**:
- `GET /incidents/:id` - Single incident details
- `GET /incidents` - List incidents with filters
- Error handling for 404, 429, 500 responses

### Step 5: Webhook Handler with Svix ✅ Complete (MOVED FROM STEP 6)
**Goal**: Secure webhook ingestion with signature verification  
**Status**: ✅ Complete - Production-ready webhook system implemented

**Implemented Security Features**:
- ✅ Svix signature verification with proper error handling
- ✅ Request body validation and type safety
- ✅ Duplicate event detection and handling
- ✅ Comprehensive audit logging and metrics
- ✅ Production-ready error handling and status codes

**Implemented Webhook Flow**:
1. ✅ Verify Svix signature with detailed error responses
2. ✅ Parse and validate webhook payload
3. ✅ Extract incident data and map to internal format
4. ✅ Fetch additional data from incident.io API (integrated)
5. ✅ Store in SQLite database with proper schema
6. 🔄 Trigger SSE update (Step 7 - Next)
7. ✅ Comprehensive logging and event audit trail

**Endpoints Created**:
- `POST /api/webhooks/incident-io` - Main webhook endpoint
- `GET /api/webhooks/status` - Health and metrics monitoring
- `POST /api/webhooks/test` - Development testing endpoint  
- `POST /api/webhooks/reset-metrics` - Admin functionality

**Files Implemented**:
- `src/types/webhooks.ts` - TypeScript types and interfaces
- `src/services/webhook-handler.ts` - Core webhook processing service
- `src/routes/webhooks.ts` - API routes and validation

### Step 6: Incident Service Layer (MOVED FROM STEP 7)
**Goal**: Business logic for incident management and SLA calculations
**Core functions**:
- `upsertIncident()` - Create or update incident
- `calculateSLA()` - Compute next comms time
- `getActiveIncidents()` - Query active incidents
- `getIncidentStats()` - Aggregate metrics
- `getHeatmapData()` - Time×service data

**SLA calculation logic**:
```typescript
function calculateNextComms(incident: Incident): DateTime {
  const cadence = getSeverityCadence(incident.severity);
  const lastComms = incident.lastCommsAt || incident.createdAt;
  return lastComms.plus({ minutes: cadence });
}

function getSLAStatus(incident: Incident): 'green' | 'yellow' | 'red' {
  const now = DateTime.now();
  const nextComms = incident.slaNextCommsAt;
  const warningThreshold = nextComms.minus({ minutes: 2 });
  
  if (now <= warningThreshold) return 'green';
  if (now <= nextComms) return 'yellow';
  return 'red';
}
```

### Step 7: Real-time Updates with SSE (MOVED FROM STEP 8)
**Goal**: Server-Sent Events for live dashboard updates
**Implementation**:
- SSE endpoint at `/events/stream`
- Client connection management
- Heartbeat/keepalive
- Event broadcasting on incident changes
- Connection cleanup and error handling

---

## Phase 2: Frontend & UI/UX (Steps 8-14)

### Step 8: React Frontend Foundation (MOVED FROM STEP 9)
**Goal**: Modern React app with TypeScript, Next.js, and Tailwind CSS
**Tech stack**:
- Next.js for fast development and SSR
- React 18 with hooks
- TypeScript for type safety
- Tailwind CSS for styling
- Lucide React for icons
- Chart.js/Recharts for visualizations

### Step 10: SaaS Dashboard Layout
**Goal**: Professional, responsive dashboard layout
**Design principles**:
- Clean, minimal aesthetic
- Dark/light theme support
- Responsive grid system
- Professional color palette
- Smooth animations and transitions

**Layout structure**:
```
┌─────────────────────────────────────┐
│ Header (Logo, Title, Theme Toggle)  │
├─────────────────────────────────────┤
│ Stats Cards (Active, Breached, etc) │
├─────────────────────────────────────┤
│ Filters (Service, Severity, Team)   │
├─────────────────────────────────────┤
│ Active Board | Heatmap              │
│              |                      │
│              |                      │
└─────────────────────────────────────┘
```

### Step 11: ActiveBoard Component
**Goal**: Real-time incident cards with SLA timers
**Features**:
- Card-based incident display
- Live countdown timers
- Status and severity indicators
- Service badges
- Team assignment
- Last update timestamps
- Smooth animations for updates

**Card design**:
- Status indicator (colored left border)
- Severity badge (SEV0-3 with colors)
- Incident title and summary
- Services as chips/badges
- SLA countdown with color coding
- Team and assignee info

### Step 12: Heatmap Visualization
**Goal**: Time×Service incident density visualization
**Implementation**:
- D3.js or custom Canvas implementation
- Time buckets (hourly/daily)
- Service columns
- Color intensity based on incident count/severity
- Interactive tooltips
- Zoom and pan capabilities

**Data structure**:
```typescript
interface HeatmapData {
  timeSlot: string;
  service: string;
  incidentCount: number;
  severityWeight: number;
  incidents: IncidentSummary[];
}
```

### Step 13: StatCards Component
**Goal**: Real-time metrics dashboard
**Metrics to display**:
- Total active incidents
- SLA breached count
- Average resolution time
- Incidents by severity
- Most impacted services
- Team workload distribution

**Card design**:
- Large number display
- Trend indicators (up/down arrows)
- Sparkline charts for trends
- Color coding for status

### Step 14: Advanced Filtering System
**Goal**: Multi-dimensional incident filtering
**Filter types**:
- Severity (SEV0, SEV1, SEV2, SEV3)
- Status (triage, investigating, monitoring, resolved)
- Services (multi-select dropdown)
- Teams (multi-select dropdown)
- Time range (last hour, day, week)
- SLA status (green, yellow, red)

**UI implementation**:
- Filter chips for active filters
- Clear all option
- Save filter presets
- URL state persistence

### Step 15: Real-time Data Integration
**Goal**: Connect frontend to SSE stream
**Implementation**:
- SSE client with reconnection logic
- React context for global state
- Optimistic updates
- Error boundaries
- Loading states and skeletons

---

## Phase 3: Polish & Production (Steps 16-18)

### Step 16: Comprehensive Logging
**Goal**: Production-ready logging throughout the application
**Backend logging**:
- Structured JSON logs
- Request/response logging
- Error stack traces
- Performance metrics
- Database query logging

**Frontend logging**:
- Error boundary logging
- User interaction tracking
- Performance monitoring
- SSE connection status

### Step 17: Docker & Deployment
**Goal**: Production-ready containerization
**Docker setup**:
- Multi-stage build
- Optimized image size
- Health checks
- Environment variable support
- Volume mounts for SQLite

### Step 18: Documentation & Compliance
**Goal**: Complete project documentation
**Files to create**:
- CONTRIBUTING.md
- LICENSE (MIT)
- API documentation
- Deployment guide
- Troubleshooting guide

---

## Technology Decisions & Rationale

### Backend Stack
- **Fastify**: High performance, TypeScript-first
- **Prisma**: Type-safe database access, great migrations
- **Zod**: Runtime validation, TypeScript integration
- **Winston**: Production logging, structured output
- **Svix**: Industry-standard webhook verification

### Frontend Stack
- **React 18**: Latest features, concurrent rendering
- **Vite**: Fast development, optimized builds
- **Tailwind CSS**: Utility-first, consistent design
- **Lucide**: Beautiful, consistent icons
- **Chart.js**: Powerful, accessible charts

### Design Philosophy
- **Mobile-first**: Responsive design from the start
- **Accessibility**: WCAG 2.1 AA compliance
- **Performance**: Sub-200ms interactions
- **Reliability**: Graceful error handling
- **Observability**: Comprehensive logging and monitoring

---

## Next Steps
1. Start with Step 1: Project structure setup
2. Each step will include detailed code explanations
3. UI components will follow modern SaaS design patterns
4. Comprehensive logging will be added throughout
5. Regular testing and refinement

Ready to begin implementation!
