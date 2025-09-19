'use client';

import { useState, useEffect } from 'react';
import { Wifi, WifiOff, AlertTriangle, CheckCircle, Clock } from 'lucide-react';

interface ApiConnectionProps {
  isConnected?: boolean;
  onTestConnection?: () => void;
  onApiConfigured?: (configured: boolean) => void;
  className?: string;
}

interface ConnectionStatus {
  api: boolean;
  sse: boolean;
  lastCheck: string;
  latency?: number;
}

export default function ApiConnection({ 
  isConnected = false, 
  onTestConnection,
  onApiConfigured,
  className = ""
}: ApiConnectionProps) {
  const [status, setStatus] = useState<ConnectionStatus>({
    api: false,
    sse: false,
    lastCheck: new Date().toISOString(),
  });
  const [isChecking, setIsChecking] = useState(false);

  const checkApiConnection = async () => {
    setIsChecking(true);
    const startTime = Date.now();
    
    try {
      // Test basic API connection
      const response = await fetch('http://localhost:8787/health', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });
      
      const latency = Date.now() - startTime;
      const apiConnected = response.ok;
      
      setStatus(prev => ({
        ...prev,
        api: apiConnected,
        latency,
        lastCheck: new Date().toISOString(),
      }));
      
      // Notify parent component
      onApiConfigured?.(apiConnected);
      
      // Test SSE connection if API is connected
      if (apiConnected) {
        try {
          const sseResponse = await fetch('http://localhost:8787/api/events/status');
          const sseConnected = sseResponse.ok;
          setStatus(prev => ({ ...prev, sse: sseConnected }));
        } catch {
          setStatus(prev => ({ ...prev, sse: false }));
        }
      }
      
    } catch (error) {
      console.error('API connection test failed:', error);
      setStatus(prev => ({
        ...prev,
        api: false,
        sse: false,
        lastCheck: new Date().toISOString(),
      }));
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    // Initial check
    checkApiConnection();
    
    // Set up periodic checks
    const interval = setInterval(checkApiConnection, 30000); // Check every 30 seconds
    
    return () => clearInterval(interval);
  }, []);

  const getStatusColor = (connected: boolean) => {
    if (isChecking) return 'text-yellow-500';
    return connected ? 'text-green-500' : 'text-red-500';
  };

  const getStatusIcon = (connected: boolean) => {
    if (isChecking) return <Clock className="h-4 w-4 animate-spin" />;
    return connected ? <CheckCircle className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />;
  };

  const formatLatency = (latency?: number) => {
    if (!latency) return '';
    return `${latency}ms`;
  };

  const formatLastCheck = (timestamp: string) => {
    const diff = Date.now() - new Date(timestamp).getTime();
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    
    if (minutes > 0) return `${minutes}m ago`;
    return `${seconds}s ago`;
  };

  return (
    <div className={`bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
          API Connection
        </h3>
        <button
          onClick={onTestConnection || checkApiConnection}
          disabled={isChecking}
          className="text-xs px-2 py-1 bg-blue-100 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded hover:bg-blue-200 dark:hover:bg-blue-900/40 disabled:opacity-50 transition-colors"
        >
          {isChecking ? 'Testing...' : 'Test'}
        </button>
      </div>

      {/* Connection Status */}
      <div className="space-y-2">
        {/* API Status */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className={getStatusColor(status.api)}>
              {getStatusIcon(status.api)}
            </div>
            <span className="text-sm text-gray-600 dark:text-gray-400">
              Backend API
            </span>
          </div>
          <div className="text-xs text-gray-500 dark:text-gray-400">
            {status.api ? (
              <span className="text-green-600 dark:text-green-400">
                Connected {status.latency && `(${formatLatency(status.latency)})`}
              </span>
            ) : (
              <span className="text-red-600 dark:text-red-400">Disconnected</span>
            )}
          </div>
        </div>

        {/* SSE Status */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className={getStatusColor(status.sse)}>
              {status.sse ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
            </div>
            <span className="text-sm text-gray-600 dark:text-gray-400">
              Real-time Updates
            </span>
          </div>
          <div className="text-xs text-gray-500 dark:text-gray-400">
            {status.sse ? (
              <span className="text-green-600 dark:text-green-400">Active</span>
            ) : (
              <span className="text-red-600 dark:text-red-400">Inactive</span>
            )}
          </div>
        </div>
      </div>

      {/* Last Check */}
      <div className="mt-3 pt-2 border-t border-gray-200 dark:border-gray-700">
        <div className="text-xs text-gray-500 dark:text-gray-400 text-center">
          Last checked: {formatLastCheck(status.lastCheck)}
        </div>
      </div>

      {/* Overall Status Badge */}
      <div className="mt-2 flex justify-center">
        <div className={`inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${
          status.api && status.sse 
            ? 'bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400'
            : status.api 
            ? 'bg-yellow-100 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400'
            : 'bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-400'
        }`}>
          {status.api && status.sse ? (
            <>
              <CheckCircle className="h-3 w-3" />
              <span>Fully Connected</span>
            </>
          ) : status.api ? (
            <>
              <AlertTriangle className="h-3 w-3" />
              <span>Partial Connection</span>
            </>
          ) : (
            <>
              <WifiOff className="h-3 w-3" />
              <span>Disconnected</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
