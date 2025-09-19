'use client';

import { TrendingUp, TrendingDown, AlertTriangle, Clock, CheckCircle, Users } from 'lucide-react';

interface StatsData {
  activeIncidents: number;
  totalIncidents: number;
  criticalIncidents: number;
  slaBreached: number;
  avgResolutionTime: string;
  mostImpactedService: string;
  systemHealth: number;
  trends: {
    activeTrend: number;
    criticalTrend: number;
  };
}

interface StatsCardsProps {
  data: StatsData;
  isLoading?: boolean;
}

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  color: 'blue' | 'red' | 'yellow' | 'green' | 'purple' | 'gray';
  isLoading?: boolean;
}

function StatCard({ title, value, subtitle, icon, trend, color, isLoading }: StatCardProps) {
  const colorClasses = {
    blue: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800',
    red: 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800',
    yellow: 'bg-yellow-50 dark:bg-yellow-900/20 text-yellow-600 dark:text-yellow-400 border-yellow-200 dark:border-yellow-800',
    green: 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 border-green-200 dark:border-green-800',
    purple: 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800',
    gray: 'bg-gray-50 dark:bg-gray-900/20 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-800'
  };

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-8 transition-colors duration-200">
        <div className="animate-pulse">
          <div className="flex items-center justify-between mb-6">
            <div className="h-5 bg-gray-300 dark:bg-gray-600 rounded w-32"></div>
            <div className="h-12 w-12 bg-gray-300 dark:bg-gray-600 rounded-xl"></div>
          </div>
          <div className="h-10 bg-gray-300 dark:bg-gray-600 rounded w-20 mb-3"></div>
          <div className="h-4 bg-gray-300 dark:bg-gray-600 rounded w-24"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-8 transition-all duration-200 hover:shadow-lg hover:border-gray-300 dark:hover:border-gray-600 hover:scale-105">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-base font-semibold text-gray-700 dark:text-gray-300">{title}</h3>
        <div className={`p-3 rounded-xl ${colorClasses[color]}`}>
          {icon}
        </div>
      </div>
      
      <div className="flex items-baseline justify-between">
        <div>
          <p className="text-4xl font-bold text-gray-900 dark:text-white mb-2">{value}</p>
          {subtitle && (
            <p className="text-base text-gray-500 dark:text-gray-400">{subtitle}</p>
          )}
        </div>
        
        {trend && (
          <div className={`flex items-center space-x-2 px-3 py-2 rounded-full ${
            trend.isPositive 
              ? 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400' 
              : 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400'
          }`}>
            {trend.isPositive ? (
              <TrendingUp className="h-5 w-5" />
            ) : (
              <TrendingDown className="h-5 w-5" />
            )}
            <span className="text-base font-semibold">{Math.abs(trend.value)}%</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default function StatsCards({ data, isLoading }: StatsCardsProps) {
  const stats = [
    {
      title: 'Active Incidents',
      value: data.activeIncidents,
      subtitle: `${data.totalIncidents} total`,
      icon: <AlertTriangle className="h-5 w-5" />,
      color: data.activeIncidents > 0 ? 'red' : 'green' as const,
      trend: data.trends.activeTrend !== 0 ? {
        value: Math.abs(data.trends.activeTrend),
        isPositive: data.trends.activeTrend < 0 // Negative trend is good for incidents
      } : undefined
    },
    {
      title: 'Critical Incidents',
      value: data.criticalIncidents,
      subtitle: 'SEV0 & SEV1',
      icon: <AlertTriangle className="h-5 w-5" />,
      color: data.criticalIncidents > 0 ? 'red' : 'green' as const,
      trend: data.trends.criticalTrend !== 0 ? {
        value: Math.abs(data.trends.criticalTrend),
        isPositive: data.trends.criticalTrend < 0 // Negative trend is good for critical incidents
      } : undefined
    },
    {
      title: 'SLA Breached',
      value: data.slaBreached,
      subtitle: 'Communication overdue',
      icon: <Clock className="h-5 w-5" />,
      color: data.slaBreached > 0 ? 'yellow' : 'green' as const,
      trend: data.slaBreached > 0 ? {
        value: Math.round((data.slaBreached / Math.max(data.totalIncidents, 1)) * 100),
        isPositive: false
      } : undefined
    },
    {
      title: 'Avg Resolution',
      value: data.avgResolutionTime,
      subtitle: data.avgResolutionTime === 'N/A' ? 'No resolved incidents' : 'Historical average',
      icon: <CheckCircle className="h-5 w-5" />,
      color: data.avgResolutionTime === 'N/A' ? 'gray' : 'blue' as const,
      trend: data.avgResolutionTime !== 'N/A' ? {
        value: 15, // Mock improvement trend
        isPositive: true
      } : undefined
    },
    {
      title: 'Most Impacted',
      value: data.mostImpactedService,
      subtitle: data.mostImpactedService === 'None' ? 'No incidents' : 'Service',
      icon: <Users className="h-5 w-5" />,
      color: data.mostImpactedService === 'None' ? 'green' : 'purple' as const
    },
    {
      title: 'System Health',
      value: `${data.systemHealth}%`,
      subtitle: 'Overall status',
      icon: <CheckCircle className="h-5 w-5" />,
      color: data.systemHealth >= 95 ? 'green' : data.systemHealth >= 80 ? 'yellow' : 'red' as const,
      trend: {
        value: Math.abs(100 - data.systemHealth),
        isPositive: data.systemHealth >= 95
      }
    }
  ];

  return (
    <div className="space-y-6">
      {/* Top Row - Primary Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {stats.slice(0, 3).map((stat, index) => (
          <StatCard
            key={index}
            title={stat.title}
            value={stat.value}
            subtitle={stat.subtitle}
            icon={stat.icon}
            trend={stat.trend}
            color={stat.color}
            isLoading={isLoading}
          />
        ))}
      </div>
      
      {/* Bottom Row - Secondary Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {stats.slice(3, 6).map((stat, index) => (
          <StatCard
            key={index + 3}
            title={stat.title}
            value={stat.value}
            subtitle={stat.subtitle}
            icon={stat.icon}
            trend={stat.trend}
            color={stat.color}
            isLoading={isLoading}
          />
        ))}
      </div>
    </div>
  );
}
