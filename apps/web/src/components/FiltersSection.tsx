'use client';

import { useState } from 'react';
import { Filter, X, ChevronDown, Search } from 'lucide-react';

interface FilterOption {
  value: string;
  label: string;
  count?: number;
  color?: string;
}

interface Filters {
  severity: string[];
  status: string[];
  services: string[];
  timeRange: string;
  search: string;
}

interface FiltersSectionProps {
  filters: Filters;
  onFiltersChange: (filters: Filters) => void;
  availableServices: string[];
  isLoading?: boolean;
}

const severityOptions: FilterOption[] = [
  { value: 'SEV0', label: 'SEV0 - Critical', color: 'bg-red-500', count: 1 },
  { value: 'SEV1', label: 'SEV1 - High', color: 'bg-orange-500', count: 0 },
  { value: 'SEV2', label: 'SEV2 - Medium', color: 'bg-yellow-500', count: 0 },
  { value: 'SEV3', label: 'SEV3 - Low', color: 'bg-blue-500', count: 0 }
];

const statusOptions: FilterOption[] = [
  { value: 'triage', label: 'Triage', color: 'bg-gray-500', count: 1 },
  { value: 'investigating', label: 'Investigating', color: 'bg-blue-500', count: 0 },
  { value: 'monitoring', label: 'Monitoring', color: 'bg-yellow-500', count: 0 },
  { value: 'resolved', label: 'Resolved', color: 'bg-green-500', count: 0 }
];

const timeRangeOptions: FilterOption[] = [
  { value: 'last-hour', label: 'Last Hour' },
  { value: 'last-day', label: 'Last 24 Hours' },
  { value: 'last-week', label: 'Last Week' },
  { value: 'last-month', label: 'Last Month' },
  { value: 'all', label: 'All Time' }
];

interface MultiSelectProps {
  label: string;
  options: FilterOption[];
  selected: string[];
  onChange: (selected: string[]) => void;
  placeholder: string;
}

function MultiSelect({ label, options, selected, onChange, placeholder }: MultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false);

  const toggleOption = (value: string) => {
    if (selected.includes(value)) {
      onChange(selected.filter(item => item !== value));
    } else {
      onChange([...selected, value]);
    }
  };

  const removeOption = (value: string) => {
    onChange(selected.filter(item => item !== value));
  };

  return (
    <div className="relative">
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
        {label}
      </label>
      
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-left focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors duration-200"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-700 dark:text-gray-300">
              {selected.length > 0 ? `${selected.length} selected` : placeholder}
            </span>
            <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
          </div>
        </button>

        {isOpen && (
          <div className="absolute z-10 mt-1 w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg max-h-60 overflow-auto">
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => toggleOption(option.value)}
                className="w-full px-3 py-2 text-left hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center justify-between transition-colors duration-200"
              >
                <div className="flex items-center space-x-2">
                  {option.color && (
                    <div className={`w-3 h-3 rounded-full ${option.color}`}></div>
                  )}
                  <span className="text-sm text-gray-700 dark:text-gray-300">{option.label}</span>
                </div>
                <div className="flex items-center space-x-2">
                  {option.count !== undefined && (
                    <span className="text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">
                      {option.count}
                    </span>
                  )}
                  <input
                    type="checkbox"
                    checked={selected.includes(option.value)}
                    onChange={() => {}}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Selected items */}
      {selected.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {selected.map((value) => {
            const option = options.find(opt => opt.value === value);
            return (
              <span
                key={value}
                className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200"
              >
                {option?.color && (
                  <div className={`w-2 h-2 rounded-full ${option.color} mr-1`}></div>
                )}
                {option?.label || value}
                <button
                  type="button"
                  onClick={() => removeOption(value)}
                  className="ml-1 inline-flex items-center justify-center w-4 h-4 rounded-full hover:bg-blue-200 dark:hover:bg-blue-800"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function FiltersSection({ filters, onFiltersChange, availableServices, isLoading }: FiltersSectionProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const updateFilters = (key: keyof Filters, value: any) => {
    onFiltersChange({
      ...filters,
      [key]: value
    });
  };

  const clearAllFilters = () => {
    onFiltersChange({
      severity: [],
      status: [],
      services: [],
      timeRange: 'all',
      search: ''
    });
  };

  const hasActiveFilters = filters.severity.length > 0 || 
                          filters.status.length > 0 || 
                          filters.services.length > 0 || 
                          filters.timeRange !== 'all' ||
                          filters.search.length > 0;

  const serviceOptions: FilterOption[] = availableServices.map(service => ({
    value: service,
    label: service,
    count: service === 'Default' ? 1 : 0
  }));

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6 transition-colors duration-200">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-300 dark:bg-gray-600 rounded w-32 mb-4"></div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="space-y-2">
                <div className="h-4 bg-gray-300 dark:bg-gray-600 rounded w-20"></div>
                <div className="h-10 bg-gray-300 dark:bg-gray-600 rounded"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 transition-colors duration-200">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center space-x-2">
          <Filter className="h-5 w-5 text-gray-500 dark:text-gray-400" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white">Filters</h3>
          {hasActiveFilters && (
            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200">
              Active
            </span>
          )}
        </div>
        
        <div className="flex items-center space-x-2">
          {hasActiveFilters && (
            <button
              onClick={clearAllFilters}
              className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors duration-200"
            >
              Clear all
            </button>
          )}
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors duration-200"
          >
            {isExpanded ? 'Collapse' : 'Expand'}
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search incidents..."
            value={filters.search}
            onChange={(e) => updateFilters('search', e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 transition-colors duration-200"
          />
        </div>
      </div>

      {/* Filters */}
      {isExpanded && (
        <div className="p-4 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <MultiSelect
              label="Severity"
              options={severityOptions}
              selected={filters.severity}
              onChange={(selected) => updateFilters('severity', selected)}
              placeholder="All severities"
            />
            
            <MultiSelect
              label="Status"
              options={statusOptions}
              selected={filters.status}
              onChange={(selected) => updateFilters('status', selected)}
              placeholder="All statuses"
            />
            
            <MultiSelect
              label="Services"
              options={serviceOptions}
              selected={filters.services}
              onChange={(selected) => updateFilters('services', selected)}
              placeholder="All services"
            />
            
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Time Range
              </label>
              <select
                value={filters.timeRange}
                onChange={(e) => updateFilters('timeRange', e.target.value)}
                className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-gray-900 dark:text-white transition-colors duration-200"
              >
                {timeRangeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
