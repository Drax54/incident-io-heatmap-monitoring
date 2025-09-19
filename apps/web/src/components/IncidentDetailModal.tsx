'use client';

import React, { useState, useEffect } from 'react';
import { X, AlertTriangle, Users, Activity, CheckCircle, Zap, MessageSquare } from 'lucide-react';

interface Incident {
  id: string;
  number?: number;
  name: string;
  summary?: string;
  status: string;
  severity?: string;
  services: string[];
  team?: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  slaBreached: boolean;
  slaNextCommsAt?: string;
  labels?: Record<string, unknown>;
}

interface IncidentDetailModalProps {
  incident: Incident | null;
  isOpen: boolean;
  onClose: () => void;
}

const severityConfig = {
  SEV0: { color: 'bg-red-500', textColor: 'text-red-700', label: 'Critical' },
  SEV1: { color: 'bg-orange-500', textColor: 'text-orange-700', label: 'High' },
  SEV2: { color: 'bg-yellow-500', textColor: 'text-yellow-700', label: 'Medium' },
  SEV3: { color: 'bg-blue-500', textColor: 'text-blue-700', label: 'Low' }
};

const statusConfig = {
  triage: { 
    icon: <AlertTriangle className="h-4 w-4" />, 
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
    icon: <Activity className="h-4 w-4" />, 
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

function Duration({ startTime, endTime }: { startTime: string; endTime?: string }) {
  const [duration, setDuration] = useState<string>('');

  useEffect(() => {
    const updateDuration = () => {
      const start = new Date(startTime);
      const end = endTime ? new Date(endTime) : new Date();
      const diffMs = end.getTime() - start.getTime();
      
      const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);
      
      if (days > 0) {
        setDuration(`${days}d ${hours}h`);
      } else if (hours > 0) {
        setDuration(`${hours}h ${minutes}m`);
      } else if (minutes > 0) {
        setDuration(`${minutes}m ${seconds}s`);
      } else {
        setDuration(`${seconds}s`);
      }
    };

    updateDuration();
    const interval = setInterval(updateDuration, 1000);
    return () => clearInterval(interval);
  }, [startTime, endTime]);

  return <span>{duration}</span>;
}

export default function IncidentDetailModal({ incident, isOpen, onClose }: IncidentDetailModalProps) {
  const [detailedData, setDetailedData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Fetch detailed incident data when modal opens
  useEffect(() => {
    if (!isOpen || !incident) return;

    const fetchDetailedData = async () => {
      setIsLoading(true);
      try {
        // Force fresh data by adding timestamp to bypass cache
        const timestamp = new Date().getTime();
        const response = await fetch(`http://localhost:8787/api/incidents/${incident.id}/details?t=${timestamp}`);
        if (response.ok) {
          const data = await response.json();
          console.log('📋 Detailed incident data from API:', data);
          
          // Always use API data, even if empty
          setDetailedData(data);
          console.log('✅ Using API data with:', {
            actions: data.actions?.length || 0,
            participants: data.participants?.length || 0,
            activity: data.activity?.length || 0
          });
        } else {
          console.warn('❌ API request failed:', response.status, response.statusText);
          setDetailedData(null);
        }
      } catch (error) {
        console.warn('❌ Error fetching detailed incident data:', error);
        setDetailedData(null);
      } finally {
        setIsLoading(false);
      }
    };

    // Initial fetch
    fetchDetailedData();

    // Set up periodic refresh every 30 seconds to sync with incident.io changes
    const intervalId = setInterval(() => {
      console.log('🔄 Auto-refreshing incident data to sync with incident.io...');
      fetchDetailedData();
    }, 30000);

    // Cleanup interval when modal closes
    return () => {
      clearInterval(intervalId);
    };
  }, [isOpen, incident?.id]);

  if (!isOpen || !incident) return null;

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  };


  const severityKey = (incident.severity || 'SEV3') as keyof typeof severityConfig;
  const statusKey = incident.status as keyof typeof statusConfig;
  const severity = severityConfig[severityKey];
  const status = statusConfig[statusKey] || statusConfig.triage;

  // Use only API data - no static fallbacks
  const actions = detailedData?.actions || [];
  const activity = detailedData?.activity || [];
  const participants = detailedData?.participants || [];

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black bg-opacity-50 transition-opacity" onClick={onClose}></div>
      
      {/* Modal */}
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative w-full max-w-6xl bg-white dark:bg-gray-900 rounded-lg shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <AlertTriangle className="h-6 w-6 text-orange-600 dark:text-orange-400" />
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  Incidents &gt; {incident.number ? `INC-${incident.number}` : incident.id.slice(0, 8)}
                </span>
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              <button className="px-3 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors duration-200">
                <MessageSquare className="h-4 w-4 inline mr-2" />
                Slack channel
              </button>
              <button 
                onClick={onClose}
                className="p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors duration-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="flex">
            {/* Main Content */}
            <div className="flex-1 p-6">
              {/* Incident Title & Status */}
              <div className="mb-6">
                <div className="flex items-center space-x-3 mb-2">
                  <div className={`px-2 py-1 rounded text-xs font-bold text-white ${severity?.color}`}>
                    {incident.severity}
                  </div>
                  <div className={`flex items-center space-x-1 px-2 py-1 rounded text-xs font-medium ${status?.bgColor} ${status?.color}`}>
                    {status?.icon}
                    <span>{status?.label}</span>
                  </div>
                  {incident.slaBreached && (
                    <div className="px-2 py-1 bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-400 rounded text-xs font-medium">
                      SLA Breached
                    </div>
                  )}
                </div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                  {incident.name}
                </h1>
                {incident.summary && (
                  <p className="text-gray-600 dark:text-gray-400">
                    {incident.summary}
                  </p>
                )}
              </div>


              {/* Activity Timeline */}
              <div>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Activity</h2>
                {isLoading ? (
                  <div className="space-y-4">
                    <div className="animate-pulse flex items-start space-x-3">
                      <div className="w-8 h-8 bg-gray-200 dark:bg-gray-700 rounded-full"></div>
                      <div className="flex-1">
                        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3 mb-2"></div>
                        <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-2/3"></div>
                      </div>
                    </div>
                  </div>
                ) : activity.length > 0 ? (
                  <div className="space-y-4">
                    {activity.map((item: any) => (
                      <div key={item.id} className="flex items-start space-x-3">
                        <div className="w-8 h-8 bg-orange-100 dark:bg-orange-900/20 rounded-full flex items-center justify-center">
                          <AlertTriangle className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-1">
                            <span className="font-medium text-gray-900 dark:text-white">
                              {item.title}
                            </span>
                            <span className="text-sm text-gray-500 dark:text-gray-400">
                              {formatDateTime(item.timestamp)}
                            </span>
                          </div>
                          {item.description && (
                            <p className="text-sm text-gray-600 dark:text-gray-400">
                              {item.description}
                            </p>
                          )}
                          {item.actor && (
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                              by {item.actor.name}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <div className="text-gray-400 dark:text-gray-500 mb-2">
                      <Activity className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      No activity available for this incident
                    </p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                      Activity data will appear here when available from incident.io
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Sidebar */}
            <div className="w-80 border-l border-gray-200 dark:border-gray-700 p-6 bg-gray-50 dark:bg-gray-800">
              {/* Properties */}
              <div className="mb-6">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-4">Properties</h3>
                
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Declared at</span>
                    <span className="text-sm font-medium text-gray-900 dark:text-white">
                      {formatDateTime(incident.createdAt)}
                    </span>
                  </div>
                  
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Duration</span>
                    <span className="text-sm font-medium text-gray-900 dark:text-white">
                      <Duration startTime={incident.createdAt} endTime={incident.resolvedAt || undefined} />
                    </span>
                  </div>
                </div>
              </div>

              {/* Services */}
              <div className="mb-6">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-4">Affected Services</h3>
                <div className="flex flex-wrap gap-2">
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

              {/* Actions */}
              {actions.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-4">Actions</h3>
                  <div className="space-y-3">
                    {actions.map((action: any) => (
                      <div key={action.id} className="border border-gray-200 dark:border-gray-600 rounded-lg p-3">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="text-sm font-medium text-gray-900 dark:text-white truncate">
                            {action.title}
                          </h4>
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                            action.status === 'completed' ? 'bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400' :
                            action.status === 'in_progress' ? 'bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400' :
                            'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-400'
                          }`}>
                            {action.status === 'completed' ? '✓ Done' :
                             action.status === 'in_progress' ? '⚡ In Progress' : '⏳ Pending'}
                          </span>
                        </div>
                        {action.description && (
                          <p className="text-xs text-gray-600 dark:text-gray-400 mb-2">
                            {action.description}
                          </p>
                        )}
                        {action.assignee && (
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            Assigned to {action.assignee.name}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Participants */}
              <div className="mb-6">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-4">Participants</h3>
                {isLoading ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400">Loading participants...</p>
                ) : participants.length > 0 ? (
                  <div className="space-y-3">
                    {participants.map((participant: any) => (
                      <div key={participant.id} className="flex items-center space-x-3">
                        <div className="relative">
                          <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                            <span className="text-xs font-medium text-white">
                              {participant.avatar || participant.name.slice(0, 2).toUpperCase()}
                            </span>
                          </div>
                          {participant.isOnline && (
                            <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-400 border-2 border-white dark:border-gray-800 rounded-full"></div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                            {participant.name}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {participant.role}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-4">
                    <div className="text-gray-400 dark:text-gray-500 mb-2">
                      <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      No participants assigned
                    </p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                      Participants will appear when assigned in incident.io
                    </p>
                  </div>
                )}
              </div>

              {/* Team */}
              {incident.team && (
                <div className="mb-6">
                  <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-4">Team</h3>
                  <div className="flex items-center space-x-2">
                    <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                      <span className="text-xs font-medium text-white">
                        {incident.team.slice(0, 2).toUpperCase()}
                      </span>
                    </div>
                    <span className="text-sm text-gray-900 dark:text-white">{incident.team}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}