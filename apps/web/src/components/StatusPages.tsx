'use client';

import { useState } from 'react';
import { 
  Activity, 
  Globe, 
  CheckCircle, 
  AlertTriangle, 
  XCircle, 
  Clock,
  Eye,
  Edit,
  Plus,
  ExternalLink
} from 'lucide-react';

interface ServiceStatus {
  id: string;
  name: string;
  status: 'operational' | 'degraded' | 'partial_outage' | 'major_outage';
  description?: string;
  uptime: number;
  lastChecked: string;
}

interface StatusPage {
  id: string;
  name: string;
  url: string;
  description: string;
  isPublic: boolean;
  services: ServiceStatus[];
  subscribers: number;
  lastUpdated: string;
}

const mockStatusPages: StatusPage[] = [
  {
    id: '1',
    name: 'Public Status Page',
    url: 'https://status.company.com',
    description: 'Public-facing status page for all customer services',
    isPublic: true,
    subscribers: 1250,
    lastUpdated: '2024-01-15T10:30:00Z',
    services: [
      {
        id: 's1',
        name: 'Web Application',
        status: 'operational',
        uptime: 99.9,
        lastChecked: '2024-01-15T10:29:00Z'
      },
      {
        id: 's2',
        name: 'API Gateway',
        status: 'operational',
        uptime: 99.95,
        lastChecked: '2024-01-15T10:29:00Z'
      },
      {
        id: 's3',
        name: 'Database',
        status: 'degraded',
        description: 'Experiencing slower response times',
        uptime: 99.1,
        lastChecked: '2024-01-15T10:29:00Z'
      },
      {
        id: 's4',
        name: 'Payment Processing',
        status: 'operational',
        uptime: 99.99,
        lastChecked: '2024-01-15T10:29:00Z'
      }
    ]
  },
  {
    id: '2',
    name: 'Internal Status Page',
    url: 'https://internal-status.company.com',
    description: 'Internal services and infrastructure monitoring',
    isPublic: false,
    subscribers: 45,
    lastUpdated: '2024-01-15T10:25:00Z',
    services: [
      {
        id: 's5',
        name: 'CI/CD Pipeline',
        status: 'operational',
        uptime: 98.5,
        lastChecked: '2024-01-15T10:24:00Z'
      },
      {
        id: 's6',
        name: 'Monitoring System',
        status: 'operational',
        uptime: 99.8,
        lastChecked: '2024-01-15T10:24:00Z'
      },
      {
        id: 's7',
        name: 'VPN Gateway',
        status: 'partial_outage',
        description: 'Some users unable to connect',
        uptime: 97.2,
        lastChecked: '2024-01-15T10:24:00Z'
      }
    ]
  }
];

const statusConfig = {
  operational: {
    icon: <CheckCircle className="h-4 w-4" />,
    color: 'text-green-600 dark:text-green-400',
    bgColor: 'bg-green-100 dark:bg-green-900/20',
    borderColor: 'border-green-200 dark:border-green-800',
    label: 'Operational'
  },
  degraded: {
    icon: <AlertTriangle className="h-4 w-4" />,
    color: 'text-yellow-600 dark:text-yellow-400',
    bgColor: 'bg-yellow-100 dark:bg-yellow-900/20',
    borderColor: 'border-yellow-200 dark:border-yellow-800',
    label: 'Degraded Performance'
  },
  partial_outage: {
    icon: <XCircle className="h-4 w-4" />,
    color: 'text-orange-600 dark:text-orange-400',
    bgColor: 'bg-orange-100 dark:bg-orange-900/20',
    borderColor: 'border-orange-200 dark:border-orange-800',
    label: 'Partial Outage'
  },
  major_outage: {
    icon: <XCircle className="h-4 w-4" />,
    color: 'text-red-600 dark:text-red-400',
    bgColor: 'bg-red-100 dark:bg-red-900/20',
    borderColor: 'border-red-200 dark:border-red-800',
    label: 'Major Outage'
  }
};

export default function StatusPages() {
  const [selectedPage, setSelectedPage] = useState<string>('1');

  const currentPage = mockStatusPages.find(page => page.id === selectedPage);

  const getOverallStatus = (services: ServiceStatus[]) => {
    const statuses = services.map(s => s.status);
    if (statuses.includes('major_outage')) return 'major_outage';
    if (statuses.includes('partial_outage')) return 'partial_outage';
    if (statuses.includes('degraded')) return 'degraded';
    return 'operational';
  };

  const formatLastUpdated = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <Activity className="h-6 w-6 text-orange-600 dark:text-orange-400" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                Status Pages
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Manage and monitor public and internal status pages
              </p>
            </div>
          </div>
          
          <button className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-sm rounded-lg transition-colors duration-200">
            <Plus className="h-4 w-4 inline mr-2" />
            Create Status Page
          </button>
        </div>

        {/* Status Page Selector */}
        <div className="flex space-x-4 mb-6">
          {mockStatusPages.map((page) => (
            <button
              key={page.id}
              onClick={() => setSelectedPage(page.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors duration-200 ${
                selectedPage === page.id
                  ? 'bg-orange-100 dark:bg-orange-900/20 text-orange-700 dark:text-orange-400'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              <div className="flex items-center space-x-2">
                {page.isPublic ? (
                  <Globe className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
                <span>{page.name}</span>
              </div>
            </button>
          ))}
        </div>

        {/* Page Overview */}
        {currentPage && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
              <div className="flex items-center space-x-2 mb-2">
                <Globe className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Visibility
                </span>
              </div>
              <p className="text-lg font-bold text-gray-900 dark:text-white">
                {currentPage.isPublic ? 'Public' : 'Internal'}
              </p>
            </div>
            
            <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
              <div className="flex items-center space-x-2 mb-2">
                <Eye className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Subscribers
                </span>
              </div>
              <p className="text-lg font-bold text-gray-900 dark:text-white">
                {currentPage.subscribers.toLocaleString()}
              </p>
            </div>
            
            <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
              <div className="flex items-center space-x-2 mb-2">
                <CheckCircle className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Services
                </span>
              </div>
              <p className="text-lg font-bold text-gray-900 dark:text-white">
                {currentPage.services.length}
              </p>
            </div>
            
            <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
              <div className="flex items-center space-x-2 mb-2">
                <Clock className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Last Updated
                </span>
              </div>
              <p className="text-lg font-bold text-gray-900 dark:text-white">
                {formatLastUpdated(currentPage.lastUpdated)}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Current Status Page Details */}
      {currentPage && (
        <div className="space-y-6">
          {/* Page Header */}
          <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center space-x-2">
                  <span>{currentPage.name}</span>
                  <a
                    href={currentPage.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-orange-600 dark:text-orange-400 hover:text-orange-700 dark:hover:text-orange-300"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {currentPage.description}
                </p>
              </div>
              
              <div className="flex space-x-2">
                <button className="px-3 py-2 bg-gray-600 hover:bg-gray-700 text-white text-sm rounded-lg transition-colors duration-200">
                  <Edit className="h-4 w-4 inline mr-2" />
                  Edit
                </button>
                <button className="px-3 py-2 bg-orange-600 hover:bg-orange-700 text-white text-sm rounded-lg transition-colors duration-200">
                  Update Status
                </button>
              </div>
            </div>

            {/* Overall Status */}
            <div className={`p-4 rounded-lg border ${statusConfig[getOverallStatus(currentPage.services)].bgColor} ${statusConfig[getOverallStatus(currentPage.services)].borderColor}`}>
              <div className="flex items-center space-x-3">
                <span className={statusConfig[getOverallStatus(currentPage.services)].color}>
                  {statusConfig[getOverallStatus(currentPage.services)].icon}
                </span>
                <div>
                  <h4 className={`font-medium ${statusConfig[getOverallStatus(currentPage.services)].color}`}>
                    {statusConfig[getOverallStatus(currentPage.services)].label}
                  </h4>
                  <p className={`text-sm ${statusConfig[getOverallStatus(currentPage.services)].color}`}>
                    {getOverallStatus(currentPage.services) === 'operational' 
                      ? 'All systems are operational'
                      : 'Some systems are experiencing issues'
                    }
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Services Status */}
          <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Service Status
            </h3>
            
            <div className="space-y-3">
              {currentPage.services.map((service) => {
                const config = statusConfig[service.status];
                
                return (
                  <div
                    key={service.id}
                    className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700 rounded-lg"
                  >
                    <div className="flex items-center space-x-3">
                      <span className={config.color}>
                        {config.icon}
                      </span>
                      <div>
                        <h4 className="font-medium text-gray-900 dark:text-white">
                          {service.name}
                        </h4>
                        <div className="flex items-center space-x-4 text-sm text-gray-600 dark:text-gray-400">
                          <span className={config.color}>
                            {config.label}
                          </span>
                          <span>
                            {service.uptime}% uptime
                          </span>
                          <span>
                            Last checked: {formatLastUpdated(service.lastChecked)}
                          </span>
                        </div>
                        {service.description && (
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                            {service.description}
                          </p>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex space-x-2">
                      <button className="px-3 py-1 bg-gray-600 hover:bg-gray-700 text-white text-xs rounded transition-colors duration-200">
                        Update
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent Updates */}
          <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Recent Status Updates
            </h3>
            
            <div className="space-y-4">
              <div className="border-l-4 border-yellow-400 pl-4">
                <div className="flex items-center justify-between mb-1">
                  <h4 className="font-medium text-gray-900 dark:text-white">
                    Database Performance Issues
                  </h4>
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    2 hours ago
                  </span>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  We are investigating reports of slower response times for our database services. 
                  Users may experience delays in loading certain pages.
                </p>
              </div>
              
              <div className="border-l-4 border-green-400 pl-4">
                <div className="flex items-center justify-between mb-1">
                  <h4 className="font-medium text-gray-900 dark:text-white">
                    Payment Processing Restored
                  </h4>
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    1 day ago
                  </span>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Payment processing services have been fully restored. All pending transactions 
                  have been processed successfully.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
