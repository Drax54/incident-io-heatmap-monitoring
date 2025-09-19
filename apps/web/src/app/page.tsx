'use client';

import { useEffect, useState } from 'react';
import { getSSEClient, type IncidentUpdate, type SSEEventData } from '@/lib/sse-client';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import StatsCards from '@/components/StatsCards';
import FiltersSection from '@/components/FiltersSection';
import ActiveBoard from '@/components/ActiveBoard';
import Analytics from '@/components/Analytics';
import OnCall from '@/components/OnCall';
import StatusPages from '@/components/StatusPages';
import Settings from '@/components/Settings';
import IncidentDetailModal from '@/components/IncidentDetailModal';
import AdvancedHeatmap from '@/components/AdvancedHeatmap';
import ApiConnection from '@/components/ApiConnection';

interface ConnectionStatus {
  connected: boolean;
  readyState?: number;
  reconnectAttempts: number;
}

interface DashboardData {
  activeIncidents: any[];
  stats: any;
  isConfigured: boolean;
  timestamp: string;
  sseConnections: number;
}

interface Incident {
  id: string;
  name: string;
  summary?: string;
  status: string;
  severity: string;
  slaBreached: boolean;
  createdAt: string;
  updatedAt: string;
  services: string[];
  resolvedAt?: string;
  slaNextCommsAt?: string;
  number?: number;
  team?: string;
}

interface Filters {
  severity: string[];
  status: string[];
  services: string[];
  timeRange: string;
  search: string;
}

export default function HomePage() {
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>({
    connected: false,
    reconnectAttempts: 0
  });
  const [recentEvents, setRecentEvents] = useState<SSEEventData[]>([]);
  const [recentIncidents] = useState<IncidentUpdate[]>([]);
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [apiConfigured, setApiConfigured] = useState(false);
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [filters, setFilters] = useState<Filters>({
    severity: [],
    status: [],
    services: [],
    timeRange: 'all',
    search: ''
  });

  // Fetch real dashboard data
  const fetchDashboardData = async () => {
    try {
      setIsLoading(true);
      console.log('🔄 Fetching dashboard data...');
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
      
      const response = await fetch('http://localhost:8787/api/incidents/dashboard?autoSync=true', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);
      
      if (response.ok) {
        const data = await response.json();
        console.log('✅ Dashboard data received:', data);
        setDashboardData(data);
        setApiConfigured(data.isConfigured);
      } else {
        console.warn('⚠️ Dashboard endpoint failed, trying fallback...');
        // Fallback to active incidents endpoint
        const fallbackResponse = await fetch('http://localhost:8787/api/incidents/active', {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        });
        
        if (fallbackResponse.ok) {
          const fallbackData = await fallbackResponse.json();
          console.log('✅ Fallback data received:', fallbackData);
          setDashboardData({
            activeIncidents: fallbackData.incidents || [],
            stats: { total: fallbackData.incidents?.length || 0 },
            isConfigured: true,
            timestamp: new Date().toISOString(),
            sseConnections: 0
          });
          setApiConfigured(true);
        } else {
          console.error('❌ Both dashboard and fallback endpoints failed');
        }
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        console.warn('⏰ Dashboard request timed out, trying fallback...');
      } else {
        console.error('❌ Dashboard fetch error:', error);
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Sync incidents manually
  const syncIncidents = async () => {
    try {
      setIsLoading(true);
      console.log('🔄 Manual sync requested...');
      
      const response = await fetch('http://localhost:8787/api/incidents/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      
      if (response.ok) {
        const result = await response.json();
        console.log('✅ Sync completed:', result);
        
        // Force refresh dashboard data after sync
        await fetchDashboardData();
      } else {
        console.error('❌ Sync failed:', response.status, response.statusText);
      }
    } catch (error) {
      console.error('❌ Sync error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Initialize SSE and data fetching
  useEffect(() => {
    console.log('🚀 Initializing dashboard...');
    
    // Initial data fetch
    fetchDashboardData();
    
    // Set up SSE connection
    const sseClient = getSSEClient();
    
    // Set up event handling
    sseClient.on('incident_updated', (event: any) => {
      console.log('📡 SSE Event received:', event);
      setRecentEvents(prev => [event, ...prev.slice(0, 9)]);
    });
    
    sseClient.on('heartbeat', () => {
      setConnectionStatus({ connected: true, reconnectAttempts: 0 });
    });
    
    // Connect to SSE
    sseClient.connect();
    
    // Set up periodic data refresh
    const dataInterval = setInterval(fetchDashboardData, 30000); // Every 30 seconds
    
    return () => {
      clearInterval(dataInterval);
      sseClient.disconnect();
    };
  }, []);

  const triggerTestWebhook = async () => {
    try {
      const response = await fetch('http://localhost:8787/api/webhooks/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ test: 'webhook data' })
      });
      const result = await response.json();
      console.log('Webhook test result:', result);
    } catch (error) {
      console.error('Failed to trigger webhook test:', error);
    }
  };

  const getConnectionStatusText = () => {
    if (connectionStatus.connected) return '🟢 Connected';
    if (connectionStatus.reconnectAttempts > 0) return `🟡 Reconnecting (${connectionStatus.reconnectAttempts})`;
    return '🔴 Disconnected';
  };

  // Filter incidents based on current filters
  const filteredIncidents = dashboardData?.activeIncidents?.filter((incident: Incident) => {
    // Severity filter
    if (filters.severity.length > 0 && !filters.severity.includes(incident.severity)) {
      return false;
    }
    
    // Status filter
    if (filters.status.length > 0 && !filters.status.includes(incident.status)) {
      return false;
    }
    
    // Services filter
    if (filters.services.length > 0) {
      const hasMatchingService = incident.services.some(service => 
        filters.services.includes(service)
      );
      if (!hasMatchingService) return false;
    }
    
    // Search filter
    if (filters.search) {
      const searchTerm = filters.search.toLowerCase();
      const searchableText = `${incident.name} ${incident.summary || ''} ${incident.services.join(' ')}`.toLowerCase();
      if (!searchableText.includes(searchTerm)) {
        return false;
      }
    }
    
    return true;
  }) || [];

  const calculateStats = () => {
    const incidents = dashboardData?.activeIncidents || [];
    const active = incidents.filter(inc => inc.status !== 'resolved').length;
    const critical = incidents.filter(inc => inc.severity === 'SEV0' || inc.severity === 'SEV1').length;
    const breached = incidents.filter(inc => inc.slaBreached).length;
    
    // Calculate most impacted service
    const serviceCounts: Record<string, number> = {};
    incidents.forEach((inc: any) => {
      inc.services.forEach((service: any) => {
        serviceCounts[service] = (serviceCounts[service] || 0) + 1;
      });
    });
    
    const mostImpacted = Object.entries(serviceCounts).length > 0 
      ? Object.entries(serviceCounts).sort(([,a], [,b]) => b - a)[0][0]
      : 'None';
    
    // Mock trends (in real app, calculate from historical data)
    const activeTrend = active > 0 ? -5 : 0; // Negative is good for incidents
    const criticalTrend = critical > 0 ? -10 : 0;
    
    return {
      activeIncidents: active,
      totalIncidents: incidents.length,
      criticalIncidents: critical,
      slaBreached: breached,
      avgResolutionTime: incidents.length > 0 ? '2h 34m' : 'N/A',
      mostImpactedService: mostImpacted,
      systemHealth: active === 0 ? 100 : Math.max(70, 100 - (active * 5) - (critical * 10)),
      trends: {
        activeTrend,
        criticalTrend
      }
    };
  };

  const stats = calculateStats();
  const availableServices = Array.from(new Set(
    dashboardData?.activeIncidents?.flatMap((inc: any) => inc.services) || []
  ));

  const handleIncidentClick = (incident: Incident) => {
    console.log('Incident clicked:', incident);
    setSelectedIncident(incident);
    setIsModalOpen(true);
  };

  const handleModalClose = () => {
    setIsModalOpen(false);
    setSelectedIncident(null);
  };

  const renderPageContent = () => {
    switch (currentPage) {
      case 'incidents':
        return (
          <div className="space-y-6">
            {/* Filters for incidents page */}
            <FiltersSection 
              filters={filters}
              onFiltersChange={setFilters}
              availableServices={availableServices}
              isLoading={isLoading}
            />
            <ActiveBoard 
              incidents={filteredIncidents} 
              isLoading={isLoading}
              onIncidentClick={handleIncidentClick}
            />
          </div>
        );

      case 'analytics':
        return (
          <div className="space-y-6">
            <Analytics incidents={dashboardData?.activeIncidents || []} isLoading={isLoading} />
          </div>
        );

      case 'heatmap':
        return (
          <AdvancedHeatmap 
            incidents={dashboardData?.activeIncidents || []} 
            isLoading={isLoading} 
          />
        );

      case 'on-call':
        return <OnCall />;

      case 'status-pages':
        return <StatusPages />;

      case 'settings':
        return <Settings onThemeToggle={() => {}} />;

      case 'api-connection':
        return <ApiConnection onApiConfigured={setApiConfigured} />;

      case 'response':
        return (
          <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-12 text-center">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">Response Management</h2>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              Advanced incident response workflows and automation features.
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-500">Coming soon...</p>
          </div>
        );

      case 'catalog':
        return (
          <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-12 text-center">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">Service Catalog</h2>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              Centralized catalog of services, dependencies, and runbooks.
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-500">Coming soon...</p>
          </div>
        );

      case 'help':
        return (
          <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-12 text-center">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">Help & Support</h2>
            <div className="space-y-4 text-left max-w-2xl mx-auto">
              <div className="border border-gray-200 dark:border-gray-600 rounded-lg p-4">
                <h3 className="font-medium text-gray-900 dark:text-white mb-2">Documentation</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Comprehensive guides for setting up and using the incident management dashboard.
                </p>
              </div>
              <div className="border border-gray-200 dark:border-gray-600 rounded-lg p-4">
                <h3 className="font-medium text-gray-900 dark:text-white mb-2">API Reference</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Complete API documentation for integrations and custom workflows.
                </p>
              </div>
              <div className="border border-gray-200 dark:border-gray-600 rounded-lg p-4">
                <h3 className="font-medium text-gray-900 dark:text-white mb-2">Contact Support</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Get help from our support team: support@company.com
                </p>
              </div>
            </div>
          </div>
        );
      
      case 'dashboard':
      default:
        return (
          <div className="space-y-6">
            {/* Connection Status */}
            <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4 transition-colors duration-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="flex items-center space-x-2">
                    <div className={`h-3 w-3 rounded-full ${
                      connectionStatus.connected ? 'bg-green-500 animate-pulse' : 'bg-red-500'
                    }`}></div>
                    <span className="text-sm font-medium text-gray-900 dark:text-white">
                      {getConnectionStatusText()}
                    </span>
                  </div>
                  
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    API: {apiConfigured ? '🟢 Configured' : '🔴 Not configured'}
                  </div>
                  
                  {dashboardData && (
                    <div className="text-sm text-gray-500 dark:text-gray-400">
                      SSE Connections: {dashboardData.sseConnections}
                    </div>
                  )}
                </div>
                
                <div className="flex items-center space-x-2">
                  <button
                    onClick={syncIncidents}
                    disabled={isLoading}
                    className="px-3 py-1 bg-orange-600 hover:bg-orange-700 disabled:bg-orange-400 text-white text-sm rounded-md transition-colors duration-200"
                  >
                    {isLoading ? 'Syncing...' : 'Sync Now'}
                  </button>
                  <button
                    onClick={triggerTestWebhook}
                    className="px-3 py-1 bg-gray-600 hover:bg-gray-700 text-white text-sm rounded-md transition-colors duration-200"
                  >
                    Test Webhook
                  </button>
                </div>
              </div>
            </div>

            {/* Stats Cards */}
            <StatsCards data={stats} isLoading={isLoading} />

            {/* Filters */}
            <FiltersSection 
              filters={filters}
              onFiltersChange={setFilters}
              availableServices={availableServices}
              isLoading={isLoading}
            />

            {/* Main Content Area */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
              {/* Active Incidents Preview */}
              <div className="xl:col-span-2">
                <ActiveBoard 
                  incidents={filteredIncidents.slice(0, 6)} // Show only first 6 on dashboard
                  isLoading={isLoading}
                  onIncidentClick={handleIncidentClick}
                />
              </div>

              {/* Side Panel */}
              <div className="space-y-6">
                {/* Recent Events */}
                <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6 transition-colors duration-200">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Recent Events ({recentEvents.length})
                  </h3>
                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {recentEvents.length === 0 ? (
                      <div className="text-sm text-gray-500 dark:text-gray-400">
                        No recent events
                      </div>
                    ) : (
                      recentEvents.slice(0, 10).map((event, index) => (
                        <div key={index} className="text-sm">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-gray-900 dark:text-white">
                              {event.type}
                            </span>
                            <span className="text-gray-500 dark:text-gray-400">
                              {new Date(event.timestamp).toLocaleTimeString()}
                            </span>
                          </div>
                          {event.data && (
                            <div className="text-gray-600 dark:text-gray-400 mt-1">
                              {JSON.stringify(event.data, null, 2).substring(0, 100)}...
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Recent Incident Updates */}
                <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6 transition-colors duration-200">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Recent Updates ({recentIncidents.length})
                  </h3>
                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {recentIncidents.length === 0 ? (
                      <div className="text-sm text-gray-500 dark:text-gray-400">
                        No recent incident updates
                      </div>
                    ) : (
                      recentIncidents.slice(0, 5).map((update, index) => (
                        <div key={index} className="text-sm border-b border-gray-200 dark:border-gray-600 pb-2 last:border-b-0">
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-medium text-gray-900 dark:text-white">
                              {update.incident.name}
                            </span>
                            <span className="text-gray-500 dark:text-gray-400">
                              {new Date().toLocaleTimeString()}
                            </span>
                          </div>
                          <div className="text-gray-600 dark:text-gray-400">
                            Update • {update.incident.status?.name || 'Unknown'} • {update.incident.severity?.name || 'Unknown'}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-950">
      {/* Sidebar */}
      <Sidebar currentPage={currentPage} onPageChange={setCurrentPage} />
      
      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <Header onThemeToggle={() => {}} />
        
        {/* Page Content */}
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {renderPageContent()}
          </div>
        </main>
      </div>

      {/* Incident Detail Modal */}
      <IncidentDetailModal
        incident={selectedIncident}
        isOpen={isModalOpen}
        onClose={handleModalClose}
      />
    </div>
  );
}