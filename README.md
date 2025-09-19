# Incident.io Heatmap Monitoring Dashboard

A real-time incident management dashboard that provides comprehensive visualization and monitoring of incident.io incidents. Features an advanced heatmap visualization, SLA tracking, real-time updates via webhooks, and enterprise-grade monitoring capabilities.

![Dashboard Status](https://img.shields.io/badge/Status-Production%20Ready-green)
![License](https://img.shields.io/badge/License-MIT-blue)
![Node Version](https://img.shields.io/badge/Node-%3E%3D18.0.0-brightgreen)

---

## 🚀 Key Features

- **📊 Advanced Heatmap Visualization**: Interactive time × service grid showing incident density with severity-based coloring
- **⏰ Real-time SLA Monitoring**: Live countdown timers with green/yellow/red status indicators for communication cadence
- **🔔 Live Incident Board**: Real-time dashboard showing active incidents with status, severity, services, and team assignments
- **🔗 Webhook Integration**: Secure incident.io webhook ingestion with Svix signature verification
- **📈 Analytics Dashboard**: Comprehensive metrics and statistics with trend analysis
- **🏢 Enterprise UI**: Professional, clean interface optimized for NOCs and operation centers
- **⚡ Real-time Updates**: Server-Sent Events (SSE) for instant dashboard updates
- **🗄️ Smart Storage**: SQLite database for reliable local storage with optional PostgreSQL support
- **🔧 Configuration Management**: Easy setup with environment-based configuration

---

## 🛠️ Technology Stack

### Backend
- **Node.js 18+** - Modern JavaScript runtime
- **Fastify** - High-performance web framework
- **TypeScript** - Type-safe development
- **Svix** - Webhook signature verification
- **Zod** - Runtime type validation
- **SQLite/Better-SQLite3** - Database with optional PostgreSQL support
- **Winston** - Structured logging
- **Luxon** - Date/time manipulation

### Frontend
- **React 18** - Modern UI framework with concurrent features
- **Next.js 14** - Full-stack React framework
- **TypeScript** - Type safety throughout
- **Tailwind CSS** - Utility-first styling
- **Lucide React** - Modern icon library
- **Chart.js & Recharts** - Data visualization

### Real-time & Communication
- **Server-Sent Events (SSE)** - Real-time updates
- **Undici** - Modern HTTP client
- **CORS & Helmet** - Security middleware

## 📁 Project Structure

```
incident-io-heatmap-monitoring/
├── apps/
│   ├── api/                          # Backend API service
│   │   ├── src/
│   │   │   ├── config/              # Environment & logging config
│   │   │   ├── routes/              # API endpoints
│   │   │   ├── services/            # Business logic services
│   │   │   ├── types/               # TypeScript type definitions
│   │   │   ├── index.ts             # Application entry point
│   │   │   └── server.ts            # Fastify server setup
│   │   ├── data/                    # SQLite database storage
│   │   └── package.json
│   └── web/                         # Next.js frontend
│       ├── src/
│       │   ├── app/                 # Next.js app directory
│       │   ├── components/          # React components
│       │   │   ├── AdvancedHeatmap.tsx
│       │   │   ├── ActiveBoard.tsx
│       │   │   ├── Analytics.tsx
│       │   │   ├── StatsCards.tsx
│       │   │   └── ...
│       │   └── lib/                 # Utility libraries
│       └── package.json
├── README.md
├── CONTRIBUTING.md
├── LICENSE
└── package.json                     # Root workspace configuration
```


---

## 🚀 Quick Start

### Prerequisites
- **Node.js 18+** and npm
- **Git** for version control
- **Incident.io account** with API access ([Start free trial](https://incident.io))

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/Drax54/incident-io-heatmap-monitoring.git
cd incident-io-heatmap-monitoring
```

2. **Install dependencies**
```bash
# Install all workspace dependencies
npm run install:all
```

3. **Configure environment variables**

Create environment files for the API:
```bash
cd apps/api
cp .env.example .env
```

Edit `apps/api/.env` with your incident.io credentials:
```env
PORT=8787
WEB_ORIGIN=http://localhost:3000
INCIDENT_API_BASE=https://api.incident.io/v2
INCIDENT_API_TOKEN=inc_live_your_token_here
SVIX_SECRET=whsec_your_webhook_secret_here
LOG_LEVEL=info
```

4. **Start the application**
```bash
# Start both API and web frontend
npm run dev
```

The application will be available at:
- **Frontend**: http://localhost:3000
- **API**: http://localhost:8787

### Setting up Webhooks (Optional for real-time updates)

1. **Expose your local server** (for development):
```bash
# Install ngrok if you haven't already
npm install -g ngrok

# Expose your API server
ngrok http 8787
```

2. **Configure incident.io webhook**:
   - Go to your incident.io dashboard → Settings → Webhooks
   - Add new webhook with URL: `https://your-ngrok-url.ngrok.io/api/webhooks/incident-io`
   - Set the secret to match your `SVIX_SECRET`
   - Subscribe to incident events (created, updated, status_updated)

---

## 📋 Available Commands

### Root Level Commands
```bash
npm run dev              # Start both API and web in development mode
npm run build            # Build all applications for production
npm run lint             # Run ESLint on all workspaces
npm run lint:fix         # Fix ESLint issues automatically
npm run format           # Format code with Prettier
npm run clean            # Clean node_modules and build outputs
npm run install:all      # Install dependencies for all workspaces
```

### Backend (apps/api)
```bash
npm run dev              # Start API in watch mode (tsx)
npm run build            # Compile TypeScript to JavaScript
npm run start            # Run compiled server
npm run lint             # Run ESLint
npm run lint:fix         # Fix ESLint issues
npm run format           # Format code with Prettier
```

### Frontend (apps/web)
```bash
npm run dev              # Start Next.js development server
npm run build            # Build for production
npm run start            # Start production server
npm run lint             # Run Next.js ESLint
npm run lint:fix         # Fix ESLint issues
npm run format           # Format code with Prettier
npm run type-check       # TypeScript type checking
```

---

## 🔗 API Endpoints

### Health & Status
- `GET /health` - Health check endpoint
- `GET /api/incidents/status` - System status and configuration

### Incident Management
- `GET /api/incidents` - List all incidents with filtering options
- `GET /api/incidents/active` - Get active incidents only
- `GET /api/incidents/:id` - Get specific incident details
- `GET /api/incidents/stats` - Get incident statistics and metrics

### incident.io Integration
- `GET /api/incident-io/test` - Test incident.io API connection
- `GET /api/incident-io/sync` - Manual sync with incident.io
- `POST /api/incident-io/sync` - Force full synchronization

### Webhooks
- `POST /api/webhooks/incident-io` - incident.io webhook endpoint (Svix verified)
- `GET /api/webhooks/status` - Webhook system status and metrics
- `POST /api/webhooks/test` - Test webhook processing

### Real-time Updates
- `GET /api/sse/connect` - Server-Sent Events stream for live updates

---

## 📺 Dashboard Views

### 🎯 Active Incident Board
Real-time incident cards displaying:
- Live SLA countdown timers with color-coded status (🟢 Green, 🟡 Yellow, 🔴 Red)
- Incident severity badges (SEV0, SEV1, SEV2, SEV3)
- Service tags and team assignments
- Status indicators and last update timestamps

### 📊 Advanced Heatmap Visualization
Interactive time × service matrix featuring:
- Hourly/daily time buckets with incident density visualization
- Service columns with severity-based color intensity
- Interactive tooltips with incident details
- Zoom and pan capabilities for detailed analysis

### 📈 Analytics Dashboard
Comprehensive metrics including:
- Total active incidents and SLA breach counts
- Average resolution times and trends
- Service impact analysis
- Team workload distribution
- Historical incident patterns

### 🔧 System Configuration
- API connection status and testing
- Real-time SSE connection monitoring  
- Incident.io integration health checks
- Environment configuration validation

---

## 📸 Screenshots & Demo

> **Note**: Screenshots and demo links will be added here to showcase the dashboard functionality.

**Key Views to Showcase**:
- 🎯 Main dashboard with active incidents and heatmap
- ⏰ SLA timer states (green/yellow/red indicators)
- 📊 Advanced heatmap with time/service visualization
- 📈 Analytics and metrics dashboard
- 🔧 Configuration and status pages

*Demo video and live screenshots coming soon!*

---

## 🔒 Security & Reliability

- **Webhook Security**: Mandatory Svix signature verification for all webhook requests
- **CORS Protection**: Restricted to configured web origins only
- **Data Integrity**: Always fetches latest incident state from incident.io API to handle out-of-order events
- **Privacy**: Minimal PII storage with comprehensive audit logging
- **Error Handling**: Graceful error recovery and detailed logging throughout
- **Rate Limiting**: Respects incident.io API rate limits with exponential backoff

---

## 🚀 Deployment

The application is designed for easy deployment across multiple platforms:

### Development
```bash
npm run dev  # Starts both API (port 8787) and web (port 3000)
```

### Production
```bash
npm run build  # Build all applications
npm run start  # Start production servers
```

### Platform Support
- **Local Development**: SQLite database for easy setup
- **Cloud Deployment**: Optional PostgreSQL support for scalability
- **Container Ready**: Docker configuration for containerized deployments
- **Static Hosting**: Frontend can be deployed to Vercel, Netlify, etc.

---

## ⚠️ Known Limitations

- **Database**: Currently uses SQLite for simplicity; PostgreSQL recommended for production scale
- **Real-time**: SSE connections reset on server restart (by design for simplicity)
- **Heatmap**: Optimized for moderate data volumes; can be enhanced for large-scale deployments
- **Offline**: Requires active internet connection for incident.io API integration

---

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guidelines](CONTRIBUTING.md) for details on:
- Setting up the development environment
- Code style and standards
- Submitting pull requests
- Reporting issues

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 🏆 incident.io Competition Submission

This project was created for the incident.io developer competition and showcases:

**✅ Competition Requirements Met:**
- ✅ **Clear project title and description**
- ✅ **Step-by-step installation instructions**
- ✅ **Complete technology stack documentation**
- ✅ **Command reference and API documentation**
- ✅ **Known limitations and deployment guidance**
- ✅ **CONTRIBUTING.md and LICENSE files**

**🔧 incident.io Integration Features:**
- ✅ **Webhook Integration**: Secure Svix-verified webhook processing
- ✅ **API Integration**: Full incident.io API client with real-time sync
- ✅ **Real-time Updates**: Live dashboard updates via Server-Sent Events
- ✅ **Professional UI**: Enterprise-grade interface for NOCs and operations centers

---

## 🔗 Links & Resources

- **incident.io API Documentation**: https://docs.incident.io/
- **Svix Webhook Documentation**: https://docs.svix.com/
- **Next.js Documentation**: https://nextjs.org/docs
- **Fastify Documentation**: https://www.fastify.io/docs/

---

## 👨‍💻 About the Developer

**Built with ❤️ by [Rahul Patel](https://rahulpatel.me/)**

Rahul Patel is a Growth Marketing Leader and SEO Strategist with 8+ years of experience helping B2B SaaS and enterprise companies scale revenue through data-driven, AI-powered strategies. Currently leading performance marketing at Holistic AI, specializing in Generative Engine Optimization (GEO), LLM-native SEO, and building demand engines that drive 70%+ of pipeline growth.

**Connect with Rahul:**
- 🌐 **Website**: [https://rahulpatel.me/](https://rahulpatel.me/)
- 💼 **LinkedIn**: [https://www.linkedin.com/in/rahulpatel84/](https://www.linkedin.com/in/rahulpatel84/)

---

*Built with ❤️ for the incident.io developer community*


