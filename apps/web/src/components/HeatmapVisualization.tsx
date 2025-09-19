'use client';

import { useState, useEffect, useRef } from 'react';
import { Info, Calendar, Activity, Filter } from 'lucide-react';

interface Incident {
  id: string;
  name: string;
  summary?: string;
  status: string;
  severity: string;
  services: string[];
  createdAt: string;
  updatedAt: string;
}

interface HeatmapCell {
  timeSlot: string;
  service: string;
  incidentCount: number;
  severityWeight: number;
  incidents: Incident[];
  timestamp: Date;
}

interface HeatmapVisualizationProps {
  incidents: Incident[];
  isLoading?: boolean;
}

const severityWeights = {
  'SEV0': 4,
  'SEV1': 3,
  'SEV2': 2,
  'SEV3': 1
};

const getIntensityColor = (weight: number, maxWeight: number) => {
  if (weight === 0) return 'bg-gray-50 dark:bg-gray-800';
  
  const intensity = weight / maxWeight;
  if (intensity <= 0.2) return 'bg-orange-100 dark:bg-orange-900/20';
  if (intensity <= 0.4) return 'bg-orange-200 dark:bg-orange-900/40';
  if (intensity <= 0.6) return 'bg-orange-300 dark:bg-orange-900/60';
  if (intensity <= 0.8) return 'bg-orange-400 dark:bg-orange-900/80';
  return 'bg-red-500 dark:bg-red-600';
};

const formatTimeSlot = (date: Date, hours: number) => {
  const slotDate = new Date(date);
  slotDate.setHours(hours, 0, 0, 0);
  return slotDate.toLocaleTimeString('en-US', { 
    hour: '2-digit', 
    minute: '2-digit', 
    hour12: false 
  });
};

export default function HeatmapVisualization({ incidents, isLoading }: HeatmapVisualizationProps) {
  const [heatmapData, setHeatmapData] = useState<HeatmapCell[][]>([]);
  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(null);
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d'>('24h');
  const [services, setServices] = useState<string[]>([]);
  const [hoveredCell, setHoveredCell] = useState<HeatmapCell | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!incidents || incidents.length === 0) {
      setHeatmapData([]);
      setServices([]);
      return;
    }

    // Get unique services
    const allServices = Array.from(new Set(incidents.flatMap(inc => inc.services)))
      .sort();
    setServices(allServices);

    // Calculate time range
    const now = new Date();
    const hoursToShow = timeRange === '24h' ? 24 : timeRange === '7d' ? 168 : 720; // 24h, 7d, 30d
    const timeSlots: Date[] = [];
    
    for (let i = hoursToShow - 1; i >= 0; i--) {
      const slotTime = new Date(now);
      slotTime.setHours(slotTime.getHours() - i, 0, 0, 0);
      timeSlots.push(slotTime);
    }

    // Create heatmap grid
    const grid: HeatmapCell[][] = [];
    
    timeSlots.forEach((timeSlot, timeIndex) => {
      const row: HeatmapCell[] = [];
      
      allServices.forEach(service => {
        const cellIncidents = incidents.filter(inc => {
          const incidentTime = new Date(inc.createdAt);
          const slotStart = new Date(timeSlot);
          const slotEnd = new Date(timeSlot);
          slotEnd.setHours(slotEnd.getHours() + 1);
          
          return inc.services.includes(service) && 
                 incidentTime >= slotStart && 
                 incidentTime < slotEnd;
        });

        const severityWeight = cellIncidents.reduce((total, inc) => {
          return total + (severityWeights[inc.severity as keyof typeof severityWeights] || 1);
        }, 0);

        row.push({
          timeSlot: formatTimeSlot(timeSlot, timeSlot.getHours()),
          service,
          incidentCount: cellIncidents.length,
          severityWeight,
          incidents: cellIncidents,
          timestamp: timeSlot
        });
      });
      
      grid.push(row);
    });

    setHeatmapData(grid);
  }, [incidents, timeRange]);

  const maxWeight = Math.max(...heatmapData.flat().map(cell => cell.severityWeight), 1);

  const handleCellHover = (cell: HeatmapCell, event: React.MouseEvent) => {
    setHoveredCell(cell);
    
    if (tooltipRef.current) {
      const rect = (event.target as HTMLElement).getBoundingClientRect();
      tooltipRef.current.style.left = `${rect.right + 10}px`;
      tooltipRef.current.style.top = `${rect.top}px`;
    }
  };

  const handleCellLeave = () => {
    setHoveredCell(null);
  };

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-300 dark:bg-gray-600 rounded w-48 mb-4"></div>
          <div className="grid grid-cols-8 gap-1">
            {Array.from({ length: 64 }).map((_, i) => (
              <div key={i} className="h-8 bg-gray-300 dark:bg-gray-600 rounded"></div>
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
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <Activity className="h-6 w-6 text-orange-600 dark:text-orange-400" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                Incident Heatmap
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Time × Service incident density visualization
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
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
        </div>

        {/* Legend */}
        <div className="flex items-center space-x-6 mb-6">
          <div className="flex items-center space-x-2">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Intensity:</span>
            <div className="flex items-center space-x-1">
              <div className="w-4 h-4 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded"></div>
              <span className="text-xs text-gray-500">None</span>
            </div>
            <div className="flex items-center space-x-1">
              <div className="w-4 h-4 bg-orange-200 dark:bg-orange-900/40 rounded"></div>
              <span className="text-xs text-gray-500">Low</span>
            </div>
            <div className="flex items-center space-x-1">
              <div className="w-4 h-4 bg-orange-400 dark:bg-orange-900/80 rounded"></div>
              <span className="text-xs text-gray-500">Medium</span>
            </div>
            <div className="flex items-center space-x-1">
              <div className="w-4 h-4 bg-red-500 dark:bg-red-600 rounded"></div>
              <span className="text-xs text-gray-500">High</span>
            </div>
          </div>
        </div>

        {/* Heatmap Grid */}
        {heatmapData.length === 0 ? (
          <div className="text-center py-12">
            <Calendar className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No data available</h3>
            <p className="text-gray-600 dark:text-gray-400">
              No incidents found for the selected time range
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-full">
              {/* Service Headers */}
              <div className="grid gap-1 mb-2" style={{ gridTemplateColumns: `120px repeat(${services.length}, 60px)` }}>
                <div></div>
                {services.map((service, index) => (
                  <div
                    key={index}
                    className="text-xs font-medium text-gray-700 dark:text-gray-300 text-center py-2 px-1 transform -rotate-45 origin-center"
                    style={{ 
                      writingMode: 'horizontal-tb',
                      height: '60px',
                      display: 'flex',
                      alignItems: 'flex-end',
                      justifyContent: 'center'
                    }}
                  >
                    <span className="transform rotate-45 whitespace-nowrap">{service}</span>
                  </div>
                ))}
              </div>

              {/* Heatmap Rows */}
              <div className="space-y-1">
                {heatmapData.slice(0, 24).map((row, rowIndex) => (
                  <div
                    key={rowIndex}
                    className="grid gap-1"
                    style={{ gridTemplateColumns: `120px repeat(${services.length}, 60px)` }}
                  >
                    {/* Time Label */}
                    <div className="text-xs font-medium text-gray-700 dark:text-gray-300 py-2 px-2 flex items-center">
                      {row[0]?.timeSlot || ''}
                    </div>
                    
                    {/* Cells */}
                    {row.map((cell, cellIndex) => (
                      <div
                        key={cellIndex}
                        className={`h-8 rounded cursor-pointer transition-all duration-200 hover:scale-110 hover:shadow-lg border border-gray-200 dark:border-gray-600 ${getIntensityColor(cell.severityWeight, maxWeight)}`}
                        onMouseEnter={(e) => handleCellHover(cell, e)}
                        onMouseLeave={handleCellLeave}
                        onClick={() => setSelectedCell(cell)}
                      >
                        {cell.incidentCount > 0 && (
                          <div className="w-full h-full flex items-center justify-center">
                            <span className="text-xs font-bold text-gray-800 dark:text-gray-200">
                              {cell.incidentCount}
                            </span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tooltip */}
      {hoveredCell && (
        <div
          ref={tooltipRef}
          className="fixed z-50 bg-gray-900 dark:bg-gray-700 text-white p-3 rounded-lg shadow-lg pointer-events-none"
          style={{ maxWidth: '300px' }}
        >
          <div className="font-semibold mb-1">
            {hoveredCell.service} • {hoveredCell.timeSlot}
          </div>
          <div className="text-sm mb-2">
            {hoveredCell.incidentCount} incidents
            {hoveredCell.severityWeight > 0 && (
              <span className="ml-2 text-orange-400">
                (Severity Weight: {hoveredCell.severityWeight})
              </span>
            )}
          </div>
          {hoveredCell.incidents.length > 0 && (
            <div className="space-y-1">
              {hoveredCell.incidents.slice(0, 3).map((incident, index) => (
                <div key={index} className="text-xs">
                  <span className={`inline-block w-2 h-2 rounded-full mr-2 ${
                    incident.severity === 'SEV0' ? 'bg-red-500' :
                    incident.severity === 'SEV1' ? 'bg-orange-500' :
                    incident.severity === 'SEV2' ? 'bg-yellow-500' : 'bg-blue-500'
                  }`}></span>
                  {incident.name}
                </div>
              ))}
              {hoveredCell.incidents.length > 3 && (
                <div className="text-xs text-gray-400">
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
              {selectedCell.service} • {selectedCell.timeSlot}
            </h3>
            <button
              onClick={() => setSelectedCell(null)}
              className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            >
              ×
            </button>
          </div>
          
          {selectedCell.incidents.length > 0 ? (
            <div className="space-y-3">
              {selectedCell.incidents.map((incident, index) => (
                <div key={index} className="border border-gray-200 dark:border-gray-600 rounded-lg p-3">
                  <div className="flex items-center space-x-2 mb-2">
                    <span className={`px-2 py-1 text-xs font-bold text-white rounded ${
                      incident.severity === 'SEV0' ? 'bg-red-500' :
                      incident.severity === 'SEV1' ? 'bg-orange-500' :
                      incident.severity === 'SEV2' ? 'bg-yellow-500' : 'bg-blue-500'
                    }`}>
                      {incident.severity}
                    </span>
                    <span className="text-sm font-medium text-gray-900 dark:text-white">
                      {incident.name}
                    </span>
                  </div>
                  {incident.summary && (
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                      {incident.summary}
                    </p>
                  )}
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    Created: {new Date(incident.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-600 dark:text-gray-400">No incidents in this time slot</p>
          )}
        </div>
      )}
    </div>
  );
}
