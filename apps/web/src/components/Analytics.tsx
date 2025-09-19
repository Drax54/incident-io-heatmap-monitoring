'use client';

import { useState, useEffect } from 'react';
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown, 
  Clock, 
  AlertTriangle,
  CheckCircle,
  Calendar,
  Users,
  Zap
} from 'lucide-react';

interface Incident {
  id: string;
  name: string;
  status: string;
  severity: string;
  services: string[];
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  team?: string;
}

interface AnalyticsProps {
  incidents: Incident[];
  isLoading?: boolean;
}

interface MetricCard {
  title: string;
  value: string | number;
  change: number;
  trend: 'up' | 'down' | 'neutral';
  icon: React.ReactNode;
  color: 'blue' | 'green' | 'red' | 'yellow' | 'purple';
}

export default function Analytics({ incidents, isLoading }: AnalyticsProps) {
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d'>('7d');
  const [metrics, setMetrics] = useState<MetricCard[]>([]);

  useEffect(() => {
    if (!incidents) return;

    const now = new Date();
    const hoursBack = timeRange === '24h' ? 24 : timeRange === '7d' ? 168 : 720;
    const startTime = new Date(now.getTime() - hoursBack * 60 * 60 * 1000);

    // Filter incidents by time range
    const periodIncidents = incidents.filter(inc => 
      new Date(inc.createdAt) >= startTime
    );

    // Calculate metrics
    const totalIncidents = periodIncidents.length;
    const resolvedIncidents = periodIncidents.filter(inc => inc.status === 'resolved').length;
    const criticalIncidents = periodIncidents.filter(inc => 
      inc.severity === 'SEV0' || inc.severity === 'SEV1'
    ).length;

    // Calculate average resolution time
    const resolvedWithTime = periodIncidents.filter(inc => 
      inc.status === 'resolved' && inc.resolvedAt
    );
    
    let avgResolutionTime = 'N/A';
    if (resolvedWithTime.length > 0) {
      const totalMinutes = resolvedWithTime.reduce((sum, inc) => {
        const created = new Date(inc.createdAt);
        const resolved = new Date(inc.resolvedAt!);
        return sum + (resolved.getTime() - created.getTime()) / (1000 * 60);
      }, 0);
      
      const avgMinutes = totalMinutes / resolvedWithTime.length;
      const hours = Math.floor(avgMinutes / 60);
      const minutes = Math.floor(avgMinutes % 60);
      avgResolutionTime = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
    }

    // Calculate MTTR (Mean Time To Recovery)
    const mttr = resolvedWithTime.length > 0 ? 
      (resolvedWithTime.reduce((sum, inc) => {
        const created = new Date(inc.createdAt);
        const resolved = new Date(inc.resolvedAt!);
        return sum + (resolved.getTime() - created.getTime()) / (1000 * 60 * 60);
      }, 0) / resolvedWithTime.length).toFixed(1) : 'N/A';

    // Most impacted service
    const serviceCounts: Record<string, number> = {};
    periodIncidents.forEach(inc => {
      inc.services.forEach(service => {
        serviceCounts[service] = (serviceCounts[service] || 0) + 1;
      });
    });
    
    const mostImpacted = Object.entries(serviceCounts).length > 0 ?
      Object.entries(serviceCounts).sort(([,a], [,b]) => b - a)[0][0] : 'None';

    // Calculate trends (mock for now)
    const calculateTrend = (current: number) => {
      const change = Math.floor(Math.random() * 20) - 10; // -10 to +10
      return {
        change: Math.abs(change),
        trend: change < 0 ? 'down' : change > 0 ? 'up' : 'neutral' as const
      };
    };

    const metricsData: MetricCard[] = [
      {
        title: 'Total Incidents',
        value: totalIncidents,
        ...calculateTrend(totalIncidents),
        icon: <AlertTriangle className="h-5 w-5" />,
        color: totalIncidents > 0 ? 'red' : 'green'
      },
      {
        title: 'Resolution Rate',
        value: totalIncidents > 0 ? `${Math.round((resolvedIncidents / totalIncidents) * 100)}%` : '0%',
        ...calculateTrend(resolvedIncidents),
        icon: <CheckCircle className="h-5 w-5" />,
        color: 'green'
      },
      {
        title: 'Critical Incidents',
        value: criticalIncidents,
        ...calculateTrend(criticalIncidents),
        icon: <Zap className="h-5 w-5" />,
        color: 'red'
      },
      {
        title: 'Avg Resolution Time',
        value: avgResolutionTime,
        ...calculateTrend(0),
        icon: <Clock className="h-5 w-5" />,
        color: 'blue'
      },
      {
        title: 'MTTR',
        value: typeof mttr === 'string' ? mttr : `${mttr}h`,
        ...calculateTrend(0),
        icon: <TrendingUp className="h-5 w-5" />,
        color: 'purple'
      },
      {
        title: 'Most Impacted Service',
        value: mostImpacted,
        change: serviceCounts[mostImpacted] || 0,
        trend: 'neutral',
        icon: <Users className="h-5 w-5" />,
        color: 'yellow'
      }
    ];

    setMetrics(metricsData);
  }, [incidents, timeRange]);

  const colorClasses = {
    blue: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800',
    red: 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800',
    yellow: 'bg-yellow-50 dark:bg-yellow-900/20 text-yellow-600 dark:text-yellow-400 border-yellow-200 dark:border-yellow-800',
    green: 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 border-green-200 dark:border-green-800',
    purple: 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800'
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6 animate-pulse">
          <div className="h-6 bg-gray-300 dark:bg-gray-600 rounded w-48 mb-4"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="h-32 bg-gray-300 dark:bg-gray-600 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <BarChart3 className="h-6 w-6 text-orange-600 dark:text-orange-400" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                Analytics & Insights
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Incident metrics and performance trends
              </p>
            </div>
          </div>
          
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as '24h' | '7d' | '30d')}
            className="bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
          >
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {metrics.map((metric, index) => (
            <div
              key={index}
              className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6 hover:shadow-lg transition-shadow duration-200"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {metric.title}
                </h3>
                <div className={`p-2 rounded-lg ${colorClasses[metric.color]}`}>
                  {metric.icon}
                </div>
              </div>
              
              <div className="flex items-baseline justify-between">
                <div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
                    {metric.value}
                  </p>
                </div>
                
                {metric.trend !== 'neutral' && (
                  <div className={`flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${
                    metric.trend === 'up' 
                      ? 'bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400'
                      : 'bg-green-100 dark:bg-green-900/20 text-green-600 dark:text-green-400'
                  }`}>
                    {metric.trend === 'up' ? (
                      <TrendingUp className="h-3 w-3" />
                    ) : (
                      <TrendingDown className="h-3 w-3" />
                    )}
                    <span>{metric.change}%</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Charts and Additional Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Severity Distribution */}
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Severity Distribution
          </h3>
          <div className="space-y-3">
            {['SEV0', 'SEV1', 'SEV2', 'SEV3'].map((severity, index) => {
              const count = incidents.filter(inc => inc.severity === severity).length;
              const percentage = incidents.length > 0 ? (count / incidents.length) * 100 : 0;
              const colors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-blue-500'];
              
              return (
                <div key={severity} className="flex items-center space-x-3">
                  <div className={`w-3 h-3 rounded-full ${colors[index]}`}></div>
                  <div className="flex-1">
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        {severity}
                      </span>
                      <span className="text-sm text-gray-500 dark:text-gray-400">
                        {count} ({percentage.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full ${colors[index]}`}
                        style={{ width: `${percentage}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Service Impact */}
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Service Impact
          </h3>
          <div className="space-y-3">
            {Object.entries(
              incidents.reduce((acc, inc) => {
                inc.services.forEach(service => {
                  acc[service] = (acc[service] || 0) + 1;
                });
                return acc;
              }, {} as Record<string, number>)
            )
              .sort(([,a], [,b]) => b - a)
              .slice(0, 5)
              .map(([service, count], index) => {
                const maxCount = Math.max(...Object.values(
                  incidents.reduce((acc, inc) => {
                    inc.services.forEach(service => {
                      acc[service] = (acc[service] || 0) + 1;
                    });
                    return acc;
                  }, {} as Record<string, number>)
                ));
                const percentage = (count / maxCount) * 100;
                
                return (
                  <div key={service} className="flex items-center space-x-3">
                    <div className="flex-1">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          {service}
                        </span>
                        <span className="text-sm text-gray-500 dark:text-gray-400">
                          {count} incidents
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div
                          className="h-2 bg-orange-500 rounded-full"
                          style={{ width: `${percentage}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
}
