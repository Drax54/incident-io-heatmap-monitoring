'use client';

import { useState, useEffect } from 'react';
import { 
  AlertTriangle, 
  Clock, 
  Users, 
  ExternalLink, 
  Calendar,
  Zap,
  CheckCircle,
  XCircle,
  AlertCircle,
  Timer
} from 'lucide-react';

interface Incident {
  id: string;
  name: string;
  summary?: string;
  status: 'triage' | 'investigating' | 'monitoring' | 'resolved';
  severity: 'SEV0' | 'SEV1' | 'SEV2' | 'SEV3';
  services: string[];
  team?: string;
  createdAt: string;
  updatedAt: string;
  slaBreached: boolean;
  slaNextCommsAt?: string;
  number?: number;
}

interface ActiveBoardProps {
  incidents: Incident[];
  isLoading?: boolean;
  onIncidentClick?: (incident: Incident) => void;
}

const severityConfig = {
  SEV0: { 
    color: 'bg-red-500', 
    textColor: 'text-red-700 dark:text-red-400', 
    bgColor: 'bg-red-50 dark:bg-red-900/20',
    borderColor: 'border-red-200 dark:border-red-800',
    label: 'Critical'
  },
  SEV1: { 
    color: 'bg-orange-500', 
    textColor: 'text-orange-700 dark:text-orange-400', 
    bgColor: 'bg-orange-50 dark:bg-orange-900/20',
    borderColor: 'border-orange-200 dark:border-orange-800',
    label: 'High'
  },
  SEV2: { 
    color: 'bg-yellow-500', 
    textColor: 'text-yellow-700 dark:text-yellow-400', 
    bgColor: 'bg-yellow-50 dark:bg-yellow-900/20',
    borderColor: 'border-yellow-200 dark:border-yellow-800',
    label: 'Medium'
  },
  SEV3: { 
    color: 'bg-blue-500', 
    textColor: 'text-blue-700 dark:text-blue-400', 
    bgColor: 'bg-blue-50 dark:bg-blue-900/20',
    borderColor: 'border-blue-200 dark:border-blue-800',
    label: 'Low'
  }
};

const statusConfig = {
  triage: { 
    icon: <AlertCircle className="h-4 w-4" />, 
    color: 'text-gray-600 dark:text-gray-400',
    bgColor: 'bg-gray-100 dark:bg-gray-800',
    label: 'Triage'
  },
  investigating: { 
    icon: <Zap className="h-4 w-4" />, 
    color: 'text-blue-600 dark:text-blue-400',
    bgColor: 'bg-blue-100 dark:bg-blue-800',
    label: 'Investigating'
  },
  monitoring: { 
    icon: <Timer className="h-4 w-4" />, 
    color: 'text-yellow-600 dark:text-yellow-400',
    bgColor: 'bg-yellow-100 dark:bg-yellow-800',
    label: 'Monitoring'
  },
  resolved: { 
    icon: <CheckCircle className="h-4 w-4" />, 
    color: 'text-green-600 dark:text-green-400',
    bgColor: 'bg-green-100 dark:bg-green-800',
    label: 'Resolved'
  }
};

function SLACountdown({ nextCommsAt, isBreached }: { nextCommsAt?: string | undefined; isBreached: boolean }) {
  const [timeLeft, setTimeLeft] = useState<string>('');
  const [status, setStatus] = useState<'green' | 'yellow' | 'red'>('green');

  useEffect(() => {
    if (!nextCommsAt) return;

    const updateCountdown = () => {
      const now = new Date().getTime();
      const target = new Date(nextCommsAt).getTime();
      const difference = target - now;

      if (difference <= 0) {
        setTimeLeft('Overdue');
        setStatus('red');
        return;
      }

      const hours = Math.floor(difference / (1000 * 60 * 60));
      const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((difference % (1000 * 60)) / 1000);

      if (hours > 0) {
        setTimeLeft(`${hours}h ${minutes}m`);
      } else if (minutes > 0) {
        setTimeLeft(`${minutes}m ${seconds}s`);
      } else {
        setTimeLeft(`${seconds}s`);
      }

      // Set status based on time remaining
      if (difference <= 2 * 60 * 1000) { // 2 minutes
        setStatus('red');
      } else if (difference <= 10 * 60 * 1000) { // 10 minutes
        setStatus('yellow');
      } else {
        setStatus('green');
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [nextCommsAt]);

  if (isBreached) {
    return (
      <div className="flex items-center space-x-1 px-2 py-1 bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-400 rounded-md text-xs font-medium">
        <XCircle className="h-3 w-3" />
        <span>SLA Breached</span>
      </div>
    );
  }

  if (!nextCommsAt) {
    return (
      <div className="flex items-center space-x-1 px-2 py-1 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 rounded-md text-xs font-medium">
        <Clock className="h-3 w-3" />
        <span>No SLA</span>
      </div>
    );
  }

  const statusColors = {
    green: 'bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400',
    yellow: 'bg-yellow-100 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400',
    red: 'bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-400'
  };

  return (
    <div className={`flex items-center space-x-1 px-2 py-1 rounded-md text-xs font-medium ${statusColors[status]}`}>
      <Clock className="h-3 w-3" />
      <span>{timeLeft}</span>
    </div>
  );
}

function IncidentCard({ incident, onClick }: { incident: Incident; onClick?: ((incident: Incident) => void) | undefined }) {
  const severity = severityConfig[incident.severity];
  const status = statusConfig[incident.status];

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
  };

  return (
    <div 
      className={`bg-white dark:bg-gray-800 rounded-lg border-l-4 ${severity.borderColor} border-t border-r border-b border-gray-200 dark:border-gray-700 p-6 transition-all duration-200 hover:shadow-lg hover:scale-[1.02] cursor-pointer`}
      onClick={() => onClick?.(incident)}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center space-x-3">
          <div className={`px-2 py-1 rounded-md text-xs font-bold text-white ${severity.color}`}>
            {incident.severity}
          </div>
          <div className={`flex items-center space-x-1 px-2 py-1 rounded-md text-xs font-medium ${status.bgColor} ${status.color}`}>
            {status.icon}
            <span>{status.label}</span>
          </div>
        </div>
        {incident.number && (
          <span className="text-xs text-gray-500 dark:text-gray-400 font-mono">
            #{incident.number}
          </span>
        )}
      </div>

      {/* Incident Title */}
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 line-clamp-2">
        {incident.name}
      </h3>

      {/* Summary */}
      {incident.summary && (
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4 line-clamp-2">
          {incident.summary}
        </p>
      )}

      {/* Services */}
      <div className="mb-4">
        <div className="flex flex-wrap gap-1">
          {incident.services.map((service, index) => (
            <span
              key={index}
              className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400"
            >
              {service}
            </span>
          ))}
        </div>
      </div>

      {/* SLA Timer */}
      <div className="mb-4">
        <SLACountdown 
          nextCommsAt={incident.slaNextCommsAt} 
          isBreached={incident.slaBreached} 
        />
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
        <div className="flex items-center space-x-4">
          {incident.team && (
            <div className="flex items-center space-x-1">
              <Users className="h-3 w-3" />
              <span>{incident.team}</span>
            </div>
          )}
          <div className="flex items-center space-x-1">
            <Calendar className="h-3 w-3" />
            <span>{formatTime(incident.createdAt)}</span>
          </div>
        </div>
        <ExternalLink className="h-3 w-3 opacity-50" />
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6 animate-pulse">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-6 bg-gray-300 dark:bg-gray-600 rounded"></div>
          <div className="w-20 h-6 bg-gray-300 dark:bg-gray-600 rounded"></div>
        </div>
        <div className="w-8 h-4 bg-gray-300 dark:bg-gray-600 rounded"></div>
      </div>
      <div className="w-3/4 h-6 bg-gray-300 dark:bg-gray-600 rounded mb-2"></div>
      <div className="w-full h-4 bg-gray-300 dark:bg-gray-600 rounded mb-4"></div>
      <div className="flex space-x-2 mb-4">
        <div className="w-16 h-6 bg-gray-300 dark:bg-gray-600 rounded"></div>
        <div className="w-12 h-6 bg-gray-300 dark:bg-gray-600 rounded"></div>
      </div>
      <div className="w-24 h-6 bg-gray-300 dark:bg-gray-600 rounded mb-4"></div>
      <div className="flex justify-between">
        <div className="w-20 h-4 bg-gray-300 dark:bg-gray-600 rounded"></div>
        <div className="w-4 h-4 bg-gray-300 dark:bg-gray-600 rounded"></div>
      </div>
    </div>
  );
}

export default function ActiveBoard({ incidents, isLoading, onIncidentClick }: ActiveBoardProps) {
  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Active Incidents</h2>
          <div className="w-20 h-8 bg-gray-300 dark:bg-gray-600 rounded animate-pulse"></div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <LoadingSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  const activeIncidents = incidents.filter(incident => incident.status !== 'resolved');
  const criticalIncidents = activeIncidents.filter(incident => incident.severity === 'SEV0' || incident.severity === 'SEV1');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Active Incidents</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            {activeIncidents.length} active • {criticalIncidents.length} critical
          </p>
        </div>
        <div className="flex items-center space-x-2">
          {activeIncidents.length === 0 ? (
            <div className="flex items-center space-x-2 px-3 py-2 bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400 rounded-lg">
              <CheckCircle className="h-4 w-4" />
              <span className="text-sm font-medium">All systems operational</span>
            </div>
          ) : (
            <div className="flex items-center space-x-2 px-3 py-2 bg-orange-100 dark:bg-orange-900/20 text-orange-700 dark:text-orange-400 rounded-lg">
              <AlertTriangle className="h-4 w-4" />
              <span className="text-sm font-medium">{activeIncidents.length} incidents active</span>
            </div>
          )}
        </div>
      </div>

      {/* Incidents Grid */}
      {activeIncidents.length === 0 ? (
        <div className="text-center py-12">
          <CheckCircle className="mx-auto h-12 w-12 text-green-500 mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No active incidents</h3>
          <p className="text-gray-600 dark:text-gray-400">All systems are running smoothly. Great job!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {activeIncidents.map((incident) => (
            <IncidentCard
              key={incident.id}
              incident={incident}
              onClick={onIncidentClick}
            />
          ))}
        </div>
      )}
    </div>
  );
}
