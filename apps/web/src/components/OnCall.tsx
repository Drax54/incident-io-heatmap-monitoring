'use client';

import { useState } from 'react';
import { 
  Bell, 
  User, 
  Clock, 
  Calendar, 
  Phone, 
  Mail, 
  Shield,
  AlertTriangle,
  CheckCircle,
  RotateCcw
} from 'lucide-react';

interface OnCallPerson {
  id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  avatar?: string;
  isActive: boolean;
  escalationLevel: number;
  schedule: {
    start: string;
    end: string;
    timezone: string;
  };
}

interface OnCallSchedule {
  team: string;
  primary: OnCallPerson;
  secondary: OnCallPerson;
  coverage: string;
}

const mockOnCallData: OnCallSchedule[] = [
  {
    team: 'Engineering',
    primary: {
      id: '1',
      name: 'John Doe',
      role: 'Senior Engineer',
      email: 'john.doe@company.com',
      phone: '+1 (555) 123-4567',
      isActive: true,
      escalationLevel: 1,
      schedule: {
        start: '2024-01-15T09:00:00Z',
        end: '2024-01-22T09:00:00Z',
        timezone: 'UTC'
      }
    },
    secondary: {
      id: '2',
      name: 'Jane Smith',
      role: 'Tech Lead',
      email: 'jane.smith@company.com',
      phone: '+1 (555) 987-6543',
      isActive: false,
      escalationLevel: 2,
      schedule: {
        start: '2024-01-15T09:00:00Z',
        end: '2024-01-22T09:00:00Z',
        timezone: 'UTC'
      }
    },
    coverage: '24/7'
  },
  {
    team: 'Infrastructure',
    primary: {
      id: '3',
      name: 'Mike Johnson',
      role: 'DevOps Engineer',
      email: 'mike.j@company.com',
      phone: '+1 (555) 456-7890',
      isActive: true,
      escalationLevel: 1,
      schedule: {
        start: '2024-01-15T09:00:00Z',
        end: '2024-01-22T09:00:00Z',
        timezone: 'UTC'
      }
    },
    secondary: {
      id: '4',
      name: 'Sarah Wilson',
      role: 'SRE',
      email: 'sarah.w@company.com',
      phone: '+1 (555) 321-0987',
      isActive: false,
      escalationLevel: 2,
      schedule: {
        start: '2024-01-15T09:00:00Z',
        end: '2024-01-22T09:00:00Z',
        timezone: 'UTC'
      }
    },
    coverage: 'Business Hours'
  }
];

export default function OnCall() {
  const [activeTeam, setActiveTeam] = useState<string>('all');

  const filteredSchedules = activeTeam === 'all' 
    ? mockOnCallData 
    : mockOnCallData.filter(schedule => schedule.team.toLowerCase() === activeTeam);

  const formatScheduleTime = (start: string, end: string) => {
    const startDate = new Date(start);
    const endDate = new Date(end);
    return `${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`;
  };

  const getStatusColor = (isActive: boolean) => {
    return isActive 
      ? 'bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400' 
      : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400';
  };

  const getStatusIcon = (isActive: boolean) => {
    return isActive ? (
      <CheckCircle className="h-4 w-4" />
    ) : (
      <Clock className="h-4 w-4" />
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <Bell className="h-6 w-6 text-orange-600 dark:text-orange-400" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                On-Call Schedule
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Current on-call engineers and escalation paths
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            <select
              value={activeTeam}
              onChange={(e) => setActiveTeam(e.target.value)}
              className="bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              <option value="all">All Teams</option>
              <option value="engineering">Engineering</option>
              <option value="infrastructure">Infrastructure</option>
            </select>
            
            <button className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-sm rounded-lg transition-colors duration-200">
              <RotateCcw className="h-4 w-4 inline mr-2" />
              Rotate Schedule
            </button>
          </div>
        </div>

        {/* On-Call Status Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
            <div className="flex items-center space-x-2 mb-2">
              <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400" />
              <span className="text-sm font-medium text-green-800 dark:text-green-200">
                Active On-Call
              </span>
            </div>
            <p className="text-2xl font-bold text-green-900 dark:text-green-100">
              {mockOnCallData.filter(s => s.primary.isActive).length}
            </p>
          </div>
          
          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
            <div className="flex items-center space-x-2 mb-2">
              <AlertTriangle className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
              <span className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                Escalation Ready
              </span>
            </div>
            <p className="text-2xl font-bold text-yellow-900 dark:text-yellow-100">
              {mockOnCallData.length * 2}
            </p>
          </div>
          
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
            <div className="flex items-center space-x-2 mb-2">
              <Shield className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <span className="text-sm font-medium text-blue-800 dark:text-blue-200">
                Coverage
              </span>
            </div>
            <p className="text-lg font-bold text-blue-900 dark:text-blue-100">
              24/7 Active
            </p>
          </div>
        </div>
      </div>

      {/* On-Call Schedules */}
      <div className="space-y-4">
        {filteredSchedules.map((schedule, index) => (
          <div key={index} className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  {schedule.team} Team
                </h3>
                <span className="px-2 py-1 text-xs font-medium bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 rounded">
                  {schedule.coverage}
                </span>
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400">
                {formatScheduleTime(schedule.primary.schedule.start, schedule.primary.schedule.end)}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Primary On-Call */}
              <div className="space-y-4">
                <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center space-x-2">
                  <span>Primary On-Call</span>
                  <span className={`flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(schedule.primary.isActive)}`}>
                    {getStatusIcon(schedule.primary.isActive)}
                    <span>{schedule.primary.isActive ? 'Active' : 'Standby'}</span>
                  </span>
                </h4>
                
                <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                  <div className="flex items-start space-x-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                      <User className="h-5 w-5 text-white" />
                    </div>
                    
                    <div className="flex-1">
                      <h5 className="font-medium text-gray-900 dark:text-white">
                        {schedule.primary.name}
                      </h5>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                        {schedule.primary.role}
                      </p>
                      
                      <div className="space-y-2">
                        <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
                          <Mail className="h-4 w-4" />
                          <a href={`mailto:${schedule.primary.email}`} className="hover:text-orange-600 dark:hover:text-orange-400">
                            {schedule.primary.email}
                          </a>
                        </div>
                        <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
                          <Phone className="h-4 w-4" />
                          <a href={`tel:${schedule.primary.phone}`} className="hover:text-orange-600 dark:hover:text-orange-400">
                            {schedule.primary.phone}
                          </a>
                        </div>
                      </div>
                      
                      <div className="mt-3 flex space-x-2">
                        <button className="px-3 py-1 bg-orange-600 hover:bg-orange-700 text-white text-xs rounded transition-colors duration-200">
                          Page Now
                        </button>
                        <button className="px-3 py-1 bg-gray-600 hover:bg-gray-700 text-white text-xs rounded transition-colors duration-200">
                          Call
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Secondary On-Call */}
              <div className="space-y-4">
                <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center space-x-2">
                  <span>Secondary On-Call</span>
                  <span className={`flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(schedule.secondary.isActive)}`}>
                    {getStatusIcon(schedule.secondary.isActive)}
                    <span>Escalation</span>
                  </span>
                </h4>
                
                <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                  <div className="flex items-start space-x-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-blue-600 rounded-full flex items-center justify-center">
                      <User className="h-5 w-5 text-white" />
                    </div>
                    
                    <div className="flex-1">
                      <h5 className="font-medium text-gray-900 dark:text-white">
                        {schedule.secondary.name}
                      </h5>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                        {schedule.secondary.role}
                      </p>
                      
                      <div className="space-y-2">
                        <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
                          <Mail className="h-4 w-4" />
                          <a href={`mailto:${schedule.secondary.email}`} className="hover:text-orange-600 dark:hover:text-orange-400">
                            {schedule.secondary.email}
                          </a>
                        </div>
                        <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
                          <Phone className="h-4 w-4" />
                          <a href={`tel:${schedule.secondary.phone}`} className="hover:text-orange-600 dark:hover:text-orange-400">
                            {schedule.secondary.phone}
                          </a>
                        </div>
                      </div>
                      
                      <div className="mt-3 flex space-x-2">
                        <button className="px-3 py-1 bg-yellow-600 hover:bg-yellow-700 text-white text-xs rounded transition-colors duration-200">
                          Escalate
                        </button>
                        <button className="px-3 py-1 bg-gray-600 hover:bg-gray-700 text-white text-xs rounded transition-colors duration-200">
                          Call
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Escalation Policy */}
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Escalation Policy
        </h3>
        <div className="space-y-3">
          <div className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
            <div className="w-6 h-6 bg-green-500 text-white rounded-full flex items-center justify-center text-xs font-bold">
              1
            </div>
            <div>
              <p className="font-medium text-gray-900 dark:text-white">Primary On-Call</p>
              <p className="text-sm text-gray-600 dark:text-gray-400">Immediate notification via phone, SMS, and email</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
            <div className="w-6 h-6 bg-yellow-500 text-white rounded-full flex items-center justify-center text-xs font-bold">
              2
            </div>
            <div>
              <p className="font-medium text-gray-900 dark:text-white">Secondary On-Call (5 min)</p>
              <p className="text-sm text-gray-600 dark:text-gray-400">If primary doesn't acknowledge within 5 minutes</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
            <div className="w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center text-xs font-bold">
              3
            </div>
            <div>
              <p className="font-medium text-gray-900 dark:text-white">Team Lead (10 min)</p>
              <p className="text-sm text-gray-600 dark:text-gray-400">Escalate to team leadership if no response</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
