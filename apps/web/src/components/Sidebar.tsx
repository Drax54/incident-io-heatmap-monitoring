'use client';

import { useState } from 'react';
import { 
  Activity, 
  AlertTriangle, 
  BarChart3, 
  Clock, 
  Users, 
  Settings, 
  HelpCircle,
  ChevronLeft,
  ChevronRight,
  Home,
  Zap,
  Shield,
  Bell,
  Map,
  Plug
} from 'lucide-react';

interface SidebarProps {
  currentPage: string;
  onPageChange: (page: string) => void;
}

interface NavigationItem {
  id: string;
  name: string;
  icon: React.ReactNode;
  badge?: number;
  color?: string;
}

const navigationItems: NavigationItem[] = [
  {
    id: 'dashboard',
    name: 'Dashboard',
    icon: <Home className="h-5 w-5" />,
  },
  {
    id: 'incidents',
    name: 'Active Incidents',
    icon: <AlertTriangle className="h-5 w-5" />,
    badge: 1,
    color: 'text-orange-600 dark:text-orange-400'
  },
  {
    id: 'on-call',
    name: 'On-call',
    icon: <Bell className="h-5 w-5" />,
  },
  {
    id: 'response',
    name: 'Response',
    icon: <Zap className="h-5 w-5" />,
  },
  {
    id: 'analytics',
    name: 'Analytics',
    icon: <BarChart3 className="h-5 w-5" />,
  },
  {
    id: 'heatmap',
    name: 'Incident Heatmap',
    icon: <Map className="h-5 w-5" />,
  },
  {
    id: 'catalog',
    name: 'Catalog',
    icon: <Shield className="h-5 w-5" />,
  },
  {
    id: 'status-pages',
    name: 'Status Pages',
    icon: <Activity className="h-5 w-5" />,
  }
];

const bottomItems: NavigationItem[] = [
  {
    id: 'api-connection',
    name: 'API Connection',
    icon: <Plug className="h-5 w-5" />,
  },
  {
    id: 'settings',
    name: 'Settings',
    icon: <Settings className="h-5 w-5" />,
  },
  {
    id: 'help',
    name: 'Help & Support',
    icon: <HelpCircle className="h-5 w-5" />,
  }
];

export default function Sidebar({ currentPage, onPageChange }: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const renderNavItem = (item: NavigationItem) => {
    const isActive = currentPage === item.id;
    
    return (
      <button
        key={item.id}
        onClick={() => onPageChange(item.id)}
        className={`w-full flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 group ${
          isActive
            ? 'bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-400 border-r-2 border-orange-500'
            : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white'
        } ${isCollapsed ? 'justify-center' : 'justify-start'}`}
      >
        <span className={`${item.color || ''} ${isActive ? 'text-orange-600 dark:text-orange-400' : ''}`}>
          {item.icon}
        </span>
        {!isCollapsed && (
          <>
            <span className="ml-3 truncate">{item.name}</span>
            {item.badge && (
              <span className="ml-auto inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white bg-orange-500 rounded-full">
                {item.badge}
              </span>
            )}
          </>
        )}
      </button>
    );
  };

  return (
    <div className={`flex flex-col bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 transition-all duration-300 ${
      isCollapsed ? 'w-16' : 'w-64'
    }`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
        {!isCollapsed && (
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-gradient-to-br from-orange-500 to-red-600 rounded-lg flex items-center justify-center">
              <Activity className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900 dark:text-white">incident.io</h1>
              <p className="text-xs text-gray-500 dark:text-gray-400">Dashboard</p>
            </div>
          </div>
        )}
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors duration-200"
        >
          {isCollapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navigationItems.map(renderNavItem)}
      </nav>

      {/* Bottom Navigation */}
      <div className="px-3 py-4 border-t border-gray-200 dark:border-gray-700 space-y-1">
        {bottomItems.map(renderNavItem)}
      </div>

      {/* User Profile */}
      <div className="p-3 border-t border-gray-200 dark:border-gray-700">
        <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'space-x-3'} p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors duration-200 cursor-pointer`}>
          <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
            <Users className="h-4 w-4 text-white" />
          </div>
          {!isCollapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 dark:text-white truncate">Team Admin</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">admin@company.com</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
