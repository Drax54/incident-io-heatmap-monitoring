'use client';

import { useState, useEffect, useRef } from 'react';
import {
  Map,
  Filter,
  Download,
  Maximize2,
  Minimize2, 
  Info,
  AlertTriangle,
  Clock,
  TrendingUp,
  TrendingDown,
  Activity,
  Search,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

interface Incident {
  id: string;
  name: string;
  summary?: string;
  status: string;
  severity: string;
  services: string[];
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  slaBreached: boolean;
}

interface HeatmapCell {
  date: Date;
  dayOfWeek: number;
  hour: number;
  incidents: Incident[];
  incidentCount: number;
  severityWeight: number;
  avgResolutionTime: number;
  slaBreachCount: number;
  displayDate: string;
  displayTime: string;
}

interface AdvancedHeatmapProps {
  incidents: Incident[];
  isLoading?: boolean;
}

const severityWeights = {
  'SEV0': 4,
  'SEV1': 3,
  'SEV2': 2,
  'SEV3': 1
};

const severityColors = {
  'SEV0': 'bg-red-500',
  'SEV1': 'bg-orange-500',
  'SEV2': 'bg-yellow-500',
  'SEV3': 'bg-blue-500'
};

const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const hourLabels = Array.from({ length: 24 }, (_, i) => `${i.toString().padStart(2, '0')}:00`);

const getIntensityColor = (weight: number, maxWeight: number, theme: 'blue' | 'orange' | 'red' | 'green' = 'orange') => {
  if (weight === 0) return 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700';
  
  const intensity = Math.min(weight / Math.max(maxWeight, 1), 1);
  
  const colors = {
    blue: [
      'bg-blue-100 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800',
      'bg-blue-200 dark:bg-blue-900/40 border-blue-300 dark:border-blue-700',
      'bg-blue-300 dark:bg-blue-900/60 border-blue-400 dark:border-blue-600',
      'bg-blue-400 dark:bg-blue-900/80 border-blue-500 dark:border-blue-500',
      'bg-blue-500 dark:bg-blue-600 border-blue-600 dark:border-blue-400'
    ],
    orange: [
      'bg-orange-100 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800',
      'bg-orange-200 dark:bg-orange-900/40 border-orange-300 dark:border-orange-700',
      'bg-orange-300 dark:bg-orange-900/60 border-orange-400 dark:border-orange-600',
      'bg-orange-400 dark:bg-orange-900/80 border-orange-500 dark:border-orange-500',
      'bg-orange-500 dark:bg-orange-600 border-orange-600 dark:border-orange-400'
    ],
    red: [
      'bg-red-100 dark:bg-red-900/20 border-red-200 dark:border-red-800',
      'bg-red-200 dark:bg-red-900/40 border-red-300 dark:border-red-700',
      'bg-red-300 dark:bg-red-900/60 border-red-400 dark:border-red-600',
      'bg-red-400 dark:bg-red-900/80 border-red-500 dark:border-red-500',
      'bg-red-500 dark:bg-red-600 border-red-600 dark:border-red-400'
    ],
    green: [
      'bg-green-100 dark:bg-green-900/20 border-green-200 dark:border-green-800',
      'bg-green-200 dark:bg-green-900/40 border-green-300 dark:border-green-700',
      'bg-green-300 dark:bg-green-900/60 border-green-400 dark:border-green-600',
      'bg-green-400 dark:bg-green-900/80 border-green-500 dark:border-green-500',
      'bg-green-500 dark:bg-green-600 border-green-600 dark:border-green-400'
    ]
  };
  
  const colorIndex = Math.floor(intensity * 4);
  return colors[theme][colorIndex] || colors[theme][4];
};

export default function AdvancedHeatmap({ incidents, isLoading }: AdvancedHeatmapProps) {
  const [heatmapData, setHeatmapData] = useState<HeatmapCell[][]>([]);
  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(null);
  const [viewMode, setViewMode] = useState<'count' | 'severity' | 'sla' | 'resolution'>('count');
  const [timeRange, setTimeRange] = useState<1 | 7 | 30>(7);
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [selectedSeverities, setSelectedSeverities] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [currentWeekOffset, setCurrentWeekOffset] = useState(0);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [hoveredCell, setHoveredCell] = useState<HeatmapCell | null>(null);

  const allServices = Array.from(new Set(incidents.flatMap(inc => inc.services))).sort();
  const allSeverities = ['SEV0', 'SEV1', 'SEV2', 'SEV3'];

  // Filter incidents based on current filters
  const filteredIncidents = incidents.filter(incident => {
    if (selectedServices.length > 0 && !incident.services.some(service => selectedServices.includes(service))) {
      return false;
    }
    if (selectedSeverities.length > 0 && !selectedSeverities.includes(incident.severity)) {
      return false;
    }
    if (searchTerm && !incident.name.toLowerCase().includes(searchTerm.toLowerCase())) {
      return false;
    }
    return true;
  });

  useEffect(() => {
    if (!filteredIncidents || filteredIncidents.length === 0) {
      setHeatmapData([]);
      return;
    }

    const now = new Date();
    const days: HeatmapCell[][] = [];
    
    for (let dayOffset = timeRange - 1; dayOffset >= 0; dayOffset--) {
      const currentDate = new Date(now);
      currentDate.setDate(currentDate.getDate() - dayOffset);
      currentDate.setHours(0, 0, 0, 0);
      
      // Create 3 rows of 8 hours each for this day
      const dayHours: HeatmapCell[] = [];
      
      for (let hour = 0; hour < 24; hour++) {
        const cellStart = new Date(currentDate);
        cellStart.setHours(hour, 0, 0, 0);
        const cellEnd = new Date(cellStart);
        cellEnd.setHours(hour + 1, 0, 0, 0);

        const cellIncidents = filteredIncidents.filter(inc => {
          const incidentTime = new Date(inc.createdAt);
          return incidentTime >= cellStart && incidentTime < cellEnd;
        });

        const severityWeight = cellIncidents.reduce((total, inc) => {
          return total + (severityWeights[inc.severity as keyof typeof severityWeights] || 1);
        }, 0);

        const avgResolutionTime = cellIncidents.length > 0 
          ? cellIncidents
              .filter(inc => inc.resolvedAt)
              .reduce((total, inc) => {
                const created = new Date(inc.createdAt);
                const resolved = new Date(inc.resolvedAt!);
                return total + (resolved.getTime() - created.getTime());
              }, 0) / cellIncidents.filter(inc => inc.resolvedAt).length
          : 0;

        const slaBreachCount = cellIncidents.filter(inc => inc.slaBreached).length;

        dayHours.push({
          date: new Date(cellStart),
          dayOfWeek: cellStart.getDay(),
          hour,
          incidents: cellIncidents,
          incidentCount: cellIncidents.length,
          severityWeight,
          avgResolutionTime,
          slaBreachCount,
          displayDate: cellStart.toLocaleDateString('en-US', { 
            weekday: 'short', 
            month: 'short', 
            day: 'numeric' 
          }),
          displayTime: `${hour.toString().padStart(2, '0')}:00`
        });
      }
      
      days.push(dayHours);
    }

    setHeatmapData(days);
  }, [filteredIncidents, timeRange, selectedServices, selectedSeverities, searchTerm]);

  const getMaxValue = () => {
    const allCells = heatmapData.flat();
    switch (viewMode) {
      case 'count':
        return Math.max(...allCells.map(cell => cell.incidentCount), 1);
      case 'severity':
        return Math.max(...allCells.map(cell => cell.severityWeight), 1);
      case 'sla':
        return Math.max(...allCells.map(cell => cell.slaBreachCount), 1);
      case 'resolution':
        return Math.max(...allCells.map(cell => cell.avgResolutionTime), 1);
      default:
        return 1;
    }
  };

  const getCellValue = (cell: HeatmapCell) => {
    switch (viewMode) {
      case 'count':
        return cell.incidentCount;
      case 'severity':
        return cell.severityWeight;
      case 'sla':
        return cell.slaBreachCount;
      case 'resolution':
        return cell.avgResolutionTime;
      default:
        return cell.incidentCount;
    }
  };

  const getThemeColor = () => {
    switch (viewMode) {
      case 'count':
        return 'blue';
      case 'severity':
        return 'orange';
      case 'sla':
        return 'red';
      case 'resolution':
        return 'green';
      default:
        return 'blue';
    }
  };

  const handleCellHover = (cell: HeatmapCell, event: React.MouseEvent) => {
    setHoveredCell(cell);
    
    if (tooltipRef.current) {
      const rect = (event.target as HTMLElement).getBoundingClientRect();
      tooltipRef.current.style.left = `${rect.right + 10}px`;
      tooltipRef.current.style.top = `${rect.top}px`;
    }
  };

  const exportData = () => {
    const csvData = heatmapData.flat().map(cell => ({
      date: cell.displayDate,
      time: cell.displayTime,
      incidents: cell.incidentCount,
      severity: cell.severityWeight,
      slaBreaches: cell.slaBreachCount,
      avgResolution: cell.avgResolutionTime
    }));
    
    const csv = [
      ['Date', 'Time', 'Incidents', 'Severity Weight', 'SLA Breaches', 'Avg Resolution Time'],
      ...csvData.map(row => Object.values(row))
    ].map(row => row.join(',')).join('\n');
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `incident-heatmap-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalIncidents = filteredIncidents.length;
  const criticalIncidents = filteredIncidents.filter(inc => inc.severity === 'SEV0' || inc.severity === 'SEV1').length;
  const slaBreaches = filteredIncidents.filter(inc => inc.slaBreached).length;
  const avgSeverity = filteredIncidents.length > 0 
    ? filteredIncidents.reduce((sum, inc) => sum + (severityWeights[inc.severity as keyof typeof severityWeights] || 1), 0) / filteredIncidents.length
    : 0;

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-300 dark:bg-gray-600 rounded w-64"></div>
          <div className="grid grid-cols-24 gap-1">
            {Array.from({ length: 168 }).map((_, i) => (
              <div key={i} className="h-8 bg-gray-300 dark:bg-gray-600 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${isFullscreen ? 'fixed inset-0 z-50 bg-white dark:bg-gray-900' : ''} p-6 space-y-6`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <Map className="h-6 w-6 text-orange-600 dark:text-orange-400" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              Advanced Incident Heatmap
            </h1>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Hourly incident pattern analysis • 8 hours per row, 3 rows per day
            </p>
          </div>
        </div>
        
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              showFilters 
                ? 'bg-orange-100 dark:bg-orange-900/20 text-orange-700 dark:text-orange-400' 
                : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
            }`}
          >
            <Filter className="h-4 w-4 mr-2 inline" />
            Filters
          </button>
          <button
            onClick={exportData}
            className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <Download className="h-4 w-4 mr-2 inline" />
            Export CSV
          </button>
          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="px-3 py-2 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg text-sm font-medium transition-colors"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Search */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Search Incidents
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by name..."
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>
            </div>

            {/* Time Range */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Time Range
              </label>
              <select
                value={timeRange}
                onChange={(e) => setTimeRange(Number(e.target.value) as 1 | 7 | 30)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
              >
                <option value={1}>Today (1 Day)</option>
                <option value={7}>This Week (7 Days)</option>
                <option value={30}>Last 30 Days</option>
              </select>
            </div>

            {/* Services */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Services ({selectedServices.length})
              </label>
              <div className="max-h-32 overflow-y-auto border border-gray-300 dark:border-gray-600 rounded-lg p-2 bg-white dark:bg-gray-700">
                {allServices.map(service => (
                  <label key={service} className="flex items-center space-x-2 text-sm">
                    <input
                      type="checkbox"
                      checked={selectedServices.includes(service)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedServices([...selectedServices, service]);
                        } else {
                          setSelectedServices(selectedServices.filter(s => s !== service));
                        }
                      }}
                      className="rounded text-orange-600 focus:ring-orange-500"
                    />
                    <span className="text-gray-700 dark:text-gray-300">{service}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Severities */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Severities ({selectedSeverities.length})
              </label>
              <div className="space-y-2">
                {allSeverities.map(severity => (
                  <label key={severity} className="flex items-center space-x-2 text-sm">
                    <input
                      type="checkbox"
                      checked={selectedSeverities.includes(severity)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedSeverities([...selectedSeverities, severity]);
                        } else {
                          setSelectedSeverities(selectedSeverities.filter(s => s !== severity));
                        }
                      }}
                      className="rounded text-orange-600 focus:ring-orange-500"
                    />
                    <span className={`px-2 py-1 text-xs font-bold text-white rounded ${severityColors[severity as keyof typeof severityColors]}`}>
                      {severity}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Clear Filters */}
          {(selectedServices.length > 0 || selectedSeverities.length > 0 || searchTerm) && (
            <button
              onClick={() => {
                setSelectedServices([]);
                setSelectedSeverities([]);
                setSearchTerm('');
              }}
              className="px-3 py-1 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
            >
              <X className="h-4 w-4 mr-1 inline" />
              Clear all filters
            </button>
          )}
        </div>
      )}

      {/* Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
          <div className="flex items-center space-x-2 mb-2">
            <Activity className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span className="text-sm text-gray-600 dark:text-gray-400">Total Incidents</span>
          </div>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalIncidents}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
          <div className="flex items-center space-x-2 mb-2">
            <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
            <span className="text-sm text-gray-600 dark:text-gray-400">Critical</span>
          </div>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{criticalIncidents}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
          <div className="flex items-center space-x-2 mb-2">
            <Clock className="h-4 w-4 text-orange-600 dark:text-orange-400" />
            <span className="text-sm text-gray-600 dark:text-gray-400">SLA Breaches</span>
          </div>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{slaBreaches}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
          <div className="flex items-center space-x-2 mb-2">
            <TrendingUp className="h-4 w-4 text-green-600 dark:text-green-400" />
            <span className="text-sm text-gray-600 dark:text-gray-400">Avg Severity</span>
          </div>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{avgSeverity.toFixed(1)}</p>
        </div>
      </div>

      {/* View Mode Selector */}
      <div className="flex items-center space-x-4">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">View Mode:</span>
        <div className="flex space-x-2">
          {[
            { id: 'count', label: 'Incident Count', icon: Activity },
            { id: 'severity', label: 'Severity Weight', icon: AlertTriangle },
            { id: 'sla', label: 'SLA Breaches', icon: Clock },
            { id: 'resolution', label: 'Resolution Time', icon: TrendingUp }
          ].map(mode => {
            const Icon = mode.icon;
            return (
              <button
                key={mode.id}
                onClick={() => setViewMode(mode.id as any)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  viewMode === mode.id
                    ? 'bg-orange-100 dark:bg-orange-900/20 text-orange-700 dark:text-orange-400'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                }`}
              >
                <Icon className="h-4 w-4 mr-2 inline" />
                {mode.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Heatmap */}
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
        {heatmapData.length === 0 ? (
          <div className="text-center py-12">
            <Map className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No data available</h3>
            <p className="text-gray-600 dark:text-gray-400">
              No incidents found for the selected filters and time range
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Heatmap Grid - Each Day */}
            {heatmapData.map((dayHours, dayIndex) => {
              if (dayHours.length === 0) return null;
              
              const dayDate = dayHours[0].displayDate;
              
              return (
                <div key={dayIndex} className="space-y-3">
                  {/* Day Header */}
                  <div className="flex items-center space-x-3">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      {dayDate}
                    </h3>
                    <div className="flex-1 h-px bg-gray-200 dark:bg-gray-600"></div>
                  </div>
                  
                  {/* 3 Rows of 8 Hours Each */}
                  <div className="space-y-2">
                    {/* Row 1: Hours 0-7 */}
                    <div className="flex items-center space-x-2">
                      <div className="w-16 text-xs text-gray-500 dark:text-gray-400 text-right">
                        00-07:
                      </div>
                      <div className="grid grid-cols-8 gap-2 flex-1">
                        {dayHours.slice(0, 8).map((cell, hourIndex) => {
                          const value = getCellValue(cell);
                          const maxValue = getMaxValue();
                          return (
                            <div
                              key={hourIndex}
                              className={`
                                h-12 rounded-lg border cursor-pointer transition-all duration-200 hover:scale-105 hover:shadow-lg relative
                                ${getIntensityColor(value, maxValue, getThemeColor() as any)}
                              `}
                              onMouseEnter={(e) => handleCellHover(cell, e)}
                              onMouseLeave={() => setHoveredCell(null)}
                              onClick={() => setSelectedCell(selectedCell === cell ? null : cell)}
                              title={`${cell.displayTime}: ${cell.incidentCount} incidents`}
                            >
                              <div className="absolute inset-0 flex flex-col items-center justify-center">
                                <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
                                  {cell.hour.toString().padStart(2, '0')}
                                </span>
                                {cell.incidentCount > 0 && (
                                  <span className="text-xs font-bold text-gray-900 dark:text-gray-100">
                                    {cell.incidentCount > 9 ? '9+' : cell.incidentCount}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Row 2: Hours 8-15 */}
                    <div className="flex items-center space-x-2">
                      <div className="w-16 text-xs text-gray-500 dark:text-gray-400 text-right">
                        08-15:
                      </div>
                      <div className="grid grid-cols-8 gap-2 flex-1">
                        {dayHours.slice(8, 16).map((cell, hourIndex) => {
                          const value = getCellValue(cell);
                          const maxValue = getMaxValue();
                          return (
                            <div
                              key={hourIndex}
                              className={`
                                h-12 rounded-lg border cursor-pointer transition-all duration-200 hover:scale-105 hover:shadow-lg relative
                                ${getIntensityColor(value, maxValue, getThemeColor() as any)}
                              `}
                              onMouseEnter={(e) => handleCellHover(cell, e)}
                              onMouseLeave={() => setHoveredCell(null)}
                              onClick={() => setSelectedCell(selectedCell === cell ? null : cell)}
                              title={`${cell.displayTime}: ${cell.incidentCount} incidents`}
                            >
                              <div className="absolute inset-0 flex flex-col items-center justify-center">
                                <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
                                  {cell.hour.toString().padStart(2, '0')}
                                </span>
                                {cell.incidentCount > 0 && (
                                  <span className="text-xs font-bold text-gray-900 dark:text-gray-100">
                                    {cell.incidentCount > 9 ? '9+' : cell.incidentCount}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Row 3: Hours 16-23 */}
                    <div className="flex items-center space-x-2">
                      <div className="w-16 text-xs text-gray-500 dark:text-gray-400 text-right">
                        16-23:
                      </div>
                      <div className="grid grid-cols-8 gap-2 flex-1">
                        {dayHours.slice(16, 24).map((cell, hourIndex) => {
                          const value = getCellValue(cell);
                          const maxValue = getMaxValue();
                          return (
                            <div
                              key={hourIndex}
                              className={`
                                h-12 rounded-lg border cursor-pointer transition-all duration-200 hover:scale-105 hover:shadow-lg relative
                                ${getIntensityColor(value, maxValue, getThemeColor() as any)}
                              `}
                              onMouseEnter={(e) => handleCellHover(cell, e)}
                              onMouseLeave={() => setHoveredCell(null)}
                              onClick={() => setSelectedCell(selectedCell === cell ? null : cell)}
                              title={`${cell.displayTime}: ${cell.incidentCount} incidents`}
                            >
                              <div className="absolute inset-0 flex flex-col items-center justify-center">
                                <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
                                  {cell.hour.toString().padStart(2, '0')}
                                </span>
                                {cell.incidentCount > 0 && (
                                  <span className="text-xs font-bold text-gray-900 dark:text-gray-100">
                                    {cell.incidentCount > 9 ? '9+' : cell.incidentCount}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Legend */}
            <div className="flex items-center justify-between pt-6 border-t border-gray-200 dark:border-gray-600">
              <div className="flex items-center space-x-4">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Intensity:</span>
                <div className="flex items-center space-x-3">
                  {[0, 0.25, 0.5, 0.75, 1].map((intensity, index) => (
                    <div key={index} className="flex items-center space-x-2">
                      <div className={`w-5 h-5 rounded border ${getIntensityColor(intensity * getMaxValue(), getMaxValue(), getThemeColor() as any)}`}></div>
                      {index === 0 && <span className="text-xs text-gray-500 dark:text-gray-400">Low</span>}
                      {index === 2 && <span className="text-xs text-gray-500 dark:text-gray-400">Medium</span>}
                      {index === 4 && <span className="text-xs text-gray-500 dark:text-gray-400">High</span>}
                    </div>
                  ))}
                </div>
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400">
                Showing {viewMode} data • {timeRange === 1 ? 'Today' : timeRange === 7 ? 'Last 7 days' : 'Last 30 days'}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tooltip */}
      {hoveredCell && (
        <div
          ref={tooltipRef}
          className="fixed z-50 bg-gray-900 dark:bg-gray-700 text-white p-4 rounded-lg shadow-lg pointer-events-none max-w-sm"
        >
          <div className="font-semibold mb-2">
            {dayNames[hoveredCell.dayOfWeek]} {hoveredCell.displayDate} • {hoveredCell.displayTime}
          </div>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span>Incidents:</span>
              <span className="font-medium">{hoveredCell.incidentCount}</span>
            </div>
            <div className="flex justify-between">
              <span>Severity Weight:</span>
              <span className="font-medium">{hoveredCell.severityWeight.toFixed(1)}</span>
            </div>
            <div className="flex justify-between">
              <span>SLA Breaches:</span>
              <span className="font-medium">{hoveredCell.slaBreachCount}</span>
            </div>
            {hoveredCell.avgResolutionTime > 0 && (
              <div className="flex justify-between">
                <span>Avg Resolution:</span>
                <span className="font-medium">
                  {Math.round(hoveredCell.avgResolutionTime / (1000 * 60))}m
                </span>
              </div>
            )}
          </div>
          {hoveredCell.incidents.length > 0 && (
            <div className="mt-3 pt-2 border-t border-gray-600">
              <div className="font-medium mb-1">Recent Incidents:</div>
              {hoveredCell.incidents.slice(0, 3).map((incident, index) => (
                <div key={index} className="text-xs flex items-center space-x-2">
                  <span className={`inline-block w-2 h-2 rounded-full ${severityColors[incident.severity as keyof typeof severityColors]}`}></span>
                  <span className="truncate">{incident.name}</span>
                </div>
              ))}
              {hoveredCell.incidents.length > 3 && (
                <div className="text-xs text-gray-400 mt-1">
                  +{hoveredCell.incidents.length - 3} more...
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Selected Cell Details */}
      {selectedCell && (
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              {dayNames[selectedCell.dayOfWeek]} {selectedCell.displayDate} • {selectedCell.displayTime}
            </h3>
            <button
              onClick={() => setSelectedCell(null)}
              className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          
          {selectedCell.incidents.length > 0 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900 dark:text-white">{selectedCell.incidentCount}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">Incidents</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900 dark:text-white">{selectedCell.severityWeight.toFixed(1)}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">Severity Weight</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900 dark:text-white">{selectedCell.slaBreachCount}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">SLA Breaches</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900 dark:text-white">
                    {selectedCell.avgResolutionTime > 0 ? `${Math.round(selectedCell.avgResolutionTime / (1000 * 60))}m` : 'N/A'}
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">Avg Resolution</div>
                </div>
              </div>

              <div className="space-y-3">
                {selectedCell.incidents.map((incident, index) => (
                  <div key={index} className="border border-gray-200 dark:border-gray-600 rounded-lg p-4">
                    <div className="flex items-center space-x-3 mb-2">
                      <span className={`px-2 py-1 text-xs font-bold text-white rounded ${severityColors[incident.severity as keyof typeof severityColors]}`}>
                        {incident.severity}
                      </span>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        {incident.name}
                      </span>
                      {incident.slaBreached && (
                        <span className="px-2 py-1 text-xs bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-400 rounded">
                          SLA Breached
                        </span>
                      )}
                    </div>
                    {incident.summary && (
                      <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                        {incident.summary}
                      </p>
                    )}
                    <div className="flex items-center space-x-4 text-xs text-gray-500 dark:text-gray-400">
                      <span>Created: {new Date(incident.createdAt).toLocaleString()}</span>
                      {incident.resolvedAt && (
                        <span>Resolved: {new Date(incident.resolvedAt).toLocaleString()}</span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {incident.services.map((service, serviceIndex) => (
                        <span
                          key={serviceIndex}
                          className="px-2 py-1 text-xs bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 rounded"
                        >
                          {service}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-gray-600 dark:text-gray-400">No incidents in this time slot</p>
          )}
        </div>
      )}
    </div>
  );
}
