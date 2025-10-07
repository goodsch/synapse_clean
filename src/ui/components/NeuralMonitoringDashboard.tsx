/**
 * NeuralMonitoringDashboard - Comprehensive neural processing monitoring interface
 *
 * Features:
 * - Real-time pipeline status tracking
 * - Entity metrics with breakdown visualization
 * - Memory decay heatmap
 * - Pathway strength visualization
 * - System health monitoring (DB, API, Memory)
 * - WebSocket-powered live updates
 *
 * Uses Recharts for visualizations and Tailwind CSS for styling
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  AreaChart, Area, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { useNeuralProcessing } from '../hooks/useNeuralProcessing';
import { useSystemHealth } from '../hooks/useSystemHealth';
import { useWebSocket } from '../hooks/useWebSocket';
import { useMemoryDecay } from '../hooks/useMemoryDecay';

// Color schemes for visualizations
const COLORS = {
  primary: '#10b981',
  secondary: '#3b82f6',
  tertiary: '#8b5cf6',
  warning: '#f59e0b',
  danger: '#ef4444',
  success: '#059669',
  info: '#0ea5e9'
};

const STATUS_COLORS = {
  healthy: COLORS.success,
  degraded: COLORS.warning,
  unhealthy: COLORS.danger,
  processing: COLORS.primary,
  idle: '#6b7280',
  error: COLORS.danger
};

const PIPELINE_STAGES = [
  'Input Processing',
  'Tokenization',
  'Entity Recognition',
  'Concept Extraction',
  'Taxonomy Mapping',
  'Relationship Detection',
  'Pathway Generation',
  'Strength Calculation',
  'Decay Modeling',
  'Integration',
  'Output Generation'
];

interface PipelineStatus {
  currentStage: string;
  stageIndex: number;
  progress: number;
  status: 'idle' | 'processing' | 'completed' | 'error';
  startTime?: Date;
  estimatedCompletion?: Date;
}

interface EntityMetrics {
  totalEntities: number;
  entityBreakdown: Array<{ name: string; count: number; percentage: number }>;
  conceptsExtracted: number;
  pathwaysGenerated: number;
  relationshipsFormed: number;
  taxonomyLevels: number;
}

interface PathwayStrength {
  source: string;
  target: string;
  strength: number;
  type: string;
  decayRate: number;
}

interface SystemHealth {
  api: { status: string; latency: number; uptime: number };
  databases: {
    postgres: { status: string; connections: number; latency: number };
    neo4j: { status: string; connections: number; latency: number };
    qdrant: { status: string; collections: number; latency: number };
    redis: { status: string; memory: number; latency: number };
  };
  resources: {
    cpu: number;
    memory: { used: number; total: number; percentage: number };
    disk: { used: number; total: number; percentage: number };
  };
}

export const NeuralMonitoringDashboard: React.FC = () => {
  // State management
  const [activeTab, setActiveTab] = useState<'overview' | 'pipeline' | 'entities' | 'pathways' | 'health'>('overview');
  const [timeRange, setTimeRange] = useState<'5m' | '1h' | '24h' | '7d'>('1h');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState(2000);

  // Custom hooks for data
  const {
    pipelineStatus,
    entityMetrics,
    processingHistory,
    isProcessing,
    error: processingError
  } = useNeuralProcessing({ refreshInterval: autoRefresh ? refreshInterval : null });

  const {
    systemHealth,
    cpuUsage,
    memoryUsage,
    diskUsage,
    databaseStatus,
    apiLatency
  } = useSystemHealth({ refreshInterval: autoRefresh ? refreshInterval : null });

  const {
    decayData,
    pathwayStrengths,
    strongestConnections,
    decayingPathways
  } = useMemoryDecay({ refreshInterval: autoRefresh ? refreshInterval : null });

  const { messages, connectionStatus, send } = useWebSocket({
    enabled: true,
    topics: ['pipeline_update', 'entity_metrics', 'system_health', 'pathway_update'],
    onMessage: useCallback((message: any) => {
      console.log('Dashboard received update:', message.type);
    }, [])
  });

  // Calculate aggregate metrics
  const aggregateMetrics = useMemo(() => {
    return {
      totalDocumentsProcessed: processingHistory?.length || 0,
      averageProcessingTime: processingHistory?.reduce((acc, doc) => acc + (doc.processingTime || 0), 0) / (processingHistory?.length || 1),
      successRate: processingHistory ? (processingHistory.filter(d => d.status === 'completed').length / processingHistory.length) * 100 : 0,
      activeProcessingJobs: processingHistory?.filter(d => d.status === 'processing').length || 0
    };
  }, [processingHistory]);

  // Pipeline progress visualization data
  const pipelineData = useMemo(() => {
    return PIPELINE_STAGES.map((stage, index) => ({
      stage,
      status: index < (pipelineStatus?.stageIndex || 0) ? 'completed' :
              index === (pipelineStatus?.stageIndex || 0) ? 'processing' : 'pending',
      progress: index === (pipelineStatus?.stageIndex || 0) ? (pipelineStatus?.progress || 0) :
                index < (pipelineStatus?.stageIndex || 0) ? 100 : 0
    }));
  }, [pipelineStatus]);

  // Memory decay heatmap data
  const decayHeatmapData = useMemo(() => {
    if (!decayData || !Array.isArray(decayData)) return [];

    return decayData.map((item, index) => ({
      id: index,
      pathway: item.pathway || `Pathway ${index + 1}`,
      strength: item.currentStrength || 0,
      decay: item.decayRate || 0,
      age: item.age || 0
    }));
  }, [decayData]);

  // Format bytes helper
  const formatBytes = (bytes: number) => {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
  };

  // Format percentage helper
  const formatPercentage = (value: number) => `${value.toFixed(1)}%`;

  // Format duration helper
  const formatDuration = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  // Render section headers
  const SectionHeader: React.FC<{ title: string; icon: string; subtitle?: string }> = ({ title, icon, subtitle }) => (
    <div className="mb-4">
      <div className="flex items-center gap-3 mb-1">
        <span className="text-2xl">{icon}</span>
        <h3 className="text-xl font-semibold text-gray-900 dark:text-white">{title}</h3>
      </div>
      {subtitle && <p className="text-sm text-gray-600 dark:text-gray-400 ml-11">{subtitle}</p>}
    </div>
  );

  // Render metric card
  const MetricCard: React.FC<{
    label: string;
    value: string | number;
    trend?: number;
    color?: string;
    icon?: string;
  }> = ({ label, value, trend, color = COLORS.primary, icon }) => (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-4 shadow-sm border border-gray-200 dark:border-gray-700">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-gray-600 dark:text-gray-400">{label}</span>
        {icon && <span className="text-xl">{icon}</span>}
      </div>
      <div className="flex items-end justify-between">
        <span className="text-2xl font-bold" style={{ color }}>{value}</span>
        {trend !== undefined && (
          <span className={`text-sm font-medium ${trend >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {trend >= 0 ? '↑' : '↓'} {Math.abs(trend).toFixed(1)}%
          </span>
        )}
      </div>
    </div>
  );

  // Render pipeline status section
  const renderPipelineStatus = () => (
    <div className="space-y-6">
      <SectionHeader
        title="Neural Processing Pipeline"
        icon="🧠"
        subtitle="Real-time tracking of document processing stages"
      />

      {/* Current stage indicator */}
      <div className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-gray-800 dark:to-gray-700 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h4 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
              {pipelineStatus?.currentStage || 'Idle'}
            </h4>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Stage {(pipelineStatus?.stageIndex || 0) + 1} of {PIPELINE_STAGES.length}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div
              className="w-3 h-3 rounded-full animate-pulse"
              style={{ backgroundColor: STATUS_COLORS[pipelineStatus?.status || 'idle'] }}
            />
            <span className="text-sm font-medium capitalize">{pipelineStatus?.status || 'Idle'}</span>
          </div>
        </div>

        {/* Progress bar */}
        <div className="relative h-4 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
          <div
            className="absolute h-full bg-gradient-to-r from-green-500 to-blue-500 transition-all duration-500"
            style={{ width: `${pipelineStatus?.progress || 0}%` }}
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-xs font-medium text-white">
              {(pipelineStatus?.progress || 0).toFixed(0)}%
            </span>
          </div>
        </div>
      </div>

      {/* Stage breakdown */}
      <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Processing Stages</h4>
        <div className="space-y-2">
          {pipelineData.map((stage, index) => (
            <div key={index} className="flex items-center gap-3">
              <div className={`
                w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold
                ${stage.status === 'completed' ? 'bg-green-500 text-white' :
                  stage.status === 'processing' ? 'bg-blue-500 text-white' :
                  'bg-gray-300 dark:bg-gray-600 text-gray-600 dark:text-gray-400'}
              `}>
                {stage.status === 'completed' ? '✓' : stage.status === 'processing' ? '⋯' : index + 1}
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-sm ${
                    stage.status === 'processing' ? 'font-semibold text-gray-900 dark:text-white' :
                    'text-gray-600 dark:text-gray-400'
                  }`}>
                    {stage.stage}
                  </span>
                  {stage.status === 'processing' && (
                    <span className="text-xs text-blue-600 dark:text-blue-400">{stage.progress}%</span>
                  )}
                </div>
                {stage.status === 'processing' && (
                  <div className="h-1 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 transition-all duration-300"
                      style={{ width: `${stage.progress}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  // Render entity metrics section
  const renderEntityMetrics = () => (
    <div className="space-y-6">
      <SectionHeader
        title="Entity Metrics"
        icon="📊"
        subtitle="Breakdown of extracted entities and concepts"
      />

      {/* Metrics grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Total Entities"
          value={entityMetrics?.totalEntities || 0}
          icon="🔍"
          color={COLORS.primary}
        />
        <MetricCard
          label="Concepts"
          value={entityMetrics?.conceptsExtracted || 0}
          icon="💡"
          color={COLORS.secondary}
        />
        <MetricCard
          label="Pathways"
          value={entityMetrics?.pathwaysGenerated || 0}
          icon="🛤️"
          color={COLORS.tertiary}
        />
        <MetricCard
          label="Relationships"
          value={entityMetrics?.relationshipsFormed || 0}
          icon="🔗"
          color={COLORS.warning}
        />
      </div>

      {/* Entity breakdown visualization */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pie chart */}
        <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Entity Distribution</h4>
          {entityMetrics?.entityBreakdown && entityMetrics.entityBreakdown.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={entityMetrics.entityBreakdown}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label={({ name, percentage }) => `${name} (${percentage.toFixed(1)}%)`}
                >
                  {entityMetrics.entityBreakdown.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={Object.values(COLORS)[index % Object.values(COLORS).length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[250px] flex items-center justify-center text-gray-400">
              No entity data available
            </div>
          )}
        </div>

        {/* Bar chart */}
        <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Entity Counts</h4>
          {entityMetrics?.entityBreakdown && entityMetrics.entityBreakdown.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={entityMetrics.entityBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill={COLORS.primary} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[250px] flex items-center justify-center text-gray-400">
              No entity data available
            </div>
          )}
        </div>
      </div>
    </div>
  );

  // Render pathway strength section
  const renderPathwayStrength = () => (
    <div className="space-y-6">
      <SectionHeader
        title="Neural Pathways"
        icon="🌐"
        subtitle="Strongest connections and relationship strength"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Strongest connections */}
        <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Strongest Connections</h4>
          <div className="space-y-3">
            {strongestConnections && strongestConnections.length > 0 ? (
              strongestConnections.slice(0, 10).map((pathway: PathwayStrength, index: number) => (
                <div key={index} className="flex items-center gap-3">
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        {pathway.source} → {pathway.target}
                      </span>
                      <span className="text-xs text-gray-600 dark:text-gray-400 capitalize">
                        {pathway.type}
                      </span>
                    </div>
                    <div className="relative h-2 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
                      <div
                        className="absolute h-full bg-gradient-to-r from-green-500 to-blue-500"
                        style={{ width: `${pathway.strength * 100}%` }}
                      />
                    </div>
                  </div>
                  <span className="text-sm font-bold text-green-600">
                    {(pathway.strength * 100).toFixed(0)}%
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center text-gray-400 py-8">No pathway data available</div>
            )}
          </div>
        </div>

        {/* Pathway strength radar */}
        <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Pathway Distribution</h4>
          {pathwayStrengths && pathwayStrengths.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <RadarChart data={pathwayStrengths.slice(0, 6)}>
                <PolarGrid stroke="#e5e7eb" />
                <PolarAngleAxis dataKey="type" tick={{ fontSize: 12 }} />
                <PolarRadiusAxis angle={90} domain={[0, 1]} />
                <Radar name="Strength" dataKey="strength" stroke={COLORS.primary} fill={COLORS.primary} fillOpacity={0.6} />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[250px] flex items-center justify-center text-gray-400">
              No pathway strength data available
            </div>
          )}
        </div>
      </div>
    </div>
  );

  // Render memory decay heatmap
  const renderMemoryDecay = () => (
    <div className="space-y-6">
      <SectionHeader
        title="Memory Decay Analysis"
        icon="⏳"
        subtitle="Pathway decay rates and aging patterns"
      />

      <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Decay Heatmap</h4>
        {decayHeatmapData && decayHeatmapData.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={decayHeatmapData}>
              <defs>
                <linearGradient id="strengthGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={COLORS.success} stopOpacity={0.8}/>
                  <stop offset="95%" stopColor={COLORS.success} stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="decayGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={COLORS.danger} stopOpacity={0.8}/>
                  <stop offset="95%" stopColor={COLORS.danger} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="id" label={{ value: 'Pathway ID', position: 'insideBottom', offset: -5 }} />
              <YAxis label={{ value: 'Strength / Decay', angle: -90, position: 'insideLeft' }} />
              <Tooltip />
              <Legend />
              <Area type="monotone" dataKey="strength" stroke={COLORS.success} fillOpacity={1} fill="url(#strengthGradient)" name="Current Strength" />
              <Area type="monotone" dataKey="decay" stroke={COLORS.danger} fillOpacity={1} fill="url(#decayGradient)" name="Decay Rate" />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[300px] flex items-center justify-center text-gray-400">
            No decay data available
          </div>
        )}
      </div>

      {/* Decaying pathways list */}
      <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Rapidly Decaying Pathways</h4>
        <div className="space-y-2">
          {decayingPathways && decayingPathways.length > 0 ? (
            decayingPathways.slice(0, 5).map((pathway: any, index: number) => (
              <div key={index} className="flex items-center justify-between p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{pathway.pathway}</p>
                  <p className="text-xs text-gray-600 dark:text-gray-400">
                    Strength: {(pathway.currentStrength * 100).toFixed(0)}% | Age: {pathway.age}h
                  </p>
                </div>
                <span className="text-sm font-bold text-red-600 dark:text-red-400">
                  -{(pathway.decayRate * 100).toFixed(1)}%/h
                </span>
              </div>
            ))
          ) : (
            <div className="text-center text-gray-400 py-4">No decaying pathways detected</div>
          )}
        </div>
      </div>
    </div>
  );

  // Render system health section
  const renderSystemHealth = () => {
    const healthData: SystemHealth = systemHealth as any || {
      api: { status: 'unknown', latency: 0, uptime: 0 },
      databases: {
        postgres: { status: 'unknown', connections: 0, latency: 0 },
        neo4j: { status: 'unknown', connections: 0, latency: 0 },
        qdrant: { status: 'unknown', collections: 0, latency: 0 },
        redis: { status: 'unknown', memory: 0, latency: 0 }
      },
      resources: {
        cpu: cpuUsage || 0,
        memory: memoryUsage || { used: 0, total: 0, percentage: 0 },
        disk: diskUsage || { used: 0, total: 0, percentage: 0 }
      }
    };

    return (
      <div className="space-y-6">
        <SectionHeader
          title="System Health"
          icon="💚"
          subtitle="API status, database connections, and resource usage"
        />

        {/* Overall system status */}
        <div className="bg-gradient-to-r from-green-50 to-blue-50 dark:from-gray-800 dark:to-gray-700 rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
                System Status: {healthData.api.status === 'healthy' ? 'Operational' : 'Degraded'}
              </h4>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                API Latency: {healthData.api.latency}ms | Uptime: {healthData.api.uptime}h
              </p>
            </div>
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center text-3xl"
              style={{
                backgroundColor: STATUS_COLORS[healthData.api.status as keyof typeof STATUS_COLORS] || STATUS_COLORS.unhealthy,
                opacity: 0.2
              }}
            >
              {healthData.api.status === 'healthy' ? '✓' : '!'}
            </div>
          </div>
        </div>

        {/* Database status */}
        <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Database Connections</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Object.entries(healthData.databases).map(([name, db]) => (
              <div key={name} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-900 dark:text-white capitalize">{name}</span>
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: STATUS_COLORS[db.status as keyof typeof STATUS_COLORS] || STATUS_COLORS.unhealthy }}
                  />
                </div>
                <div className="space-y-1 text-xs text-gray-600 dark:text-gray-400">
                  <div className="flex justify-between">
                    <span>Status:</span>
                    <span className="capitalize">{db.status}</span>
                  </div>
                  {'connections' in db && (
                    <div className="flex justify-between">
                      <span>Connections:</span>
                      <span>{db.connections}</span>
                    </div>
                  )}
                  {'collections' in db && (
                    <div className="flex justify-between">
                      <span>Collections:</span>
                      <span>{db.collections}</span>
                    </div>
                  )}
                  {'memory' in db && (
                    <div className="flex justify-between">
                      <span>Memory:</span>
                      <span>{formatBytes(db.memory)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Latency:</span>
                    <span>{db.latency}ms</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Resource usage */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* CPU */}
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">CPU Usage</h4>
            <div className="relative pt-1">
              <div className="flex mb-2 items-center justify-between">
                <div>
                  <span className="text-2xl font-bold text-gray-900 dark:text-white">
                    {healthData.resources.cpu.toFixed(1)}%
                  </span>
                </div>
              </div>
              <div className="overflow-hidden h-4 text-xs flex rounded-full bg-gray-200 dark:bg-gray-600">
                <div
                  style={{ width: `${healthData.resources.cpu}%` }}
                  className={`shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center ${
                    healthData.resources.cpu > 80 ? 'bg-red-500' :
                    healthData.resources.cpu > 60 ? 'bg-yellow-500' :
                    'bg-green-500'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Memory */}
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Memory Usage</h4>
            <div className="relative pt-1">
              <div className="flex mb-2 items-center justify-between">
                <div>
                  <span className="text-2xl font-bold text-gray-900 dark:text-white">
                    {healthData.resources.memory.percentage.toFixed(1)}%
                  </span>
                  <p className="text-xs text-gray-600 dark:text-gray-400">
                    {formatBytes(healthData.resources.memory.used)} / {formatBytes(healthData.resources.memory.total)}
                  </p>
                </div>
              </div>
              <div className="overflow-hidden h-4 text-xs flex rounded-full bg-gray-200 dark:bg-gray-600">
                <div
                  style={{ width: `${healthData.resources.memory.percentage}%` }}
                  className={`shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center ${
                    healthData.resources.memory.percentage > 80 ? 'bg-red-500' :
                    healthData.resources.memory.percentage > 60 ? 'bg-yellow-500' :
                    'bg-green-500'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Disk */}
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Disk Usage</h4>
            <div className="relative pt-1">
              <div className="flex mb-2 items-center justify-between">
                <div>
                  <span className="text-2xl font-bold text-gray-900 dark:text-white">
                    {healthData.resources.disk.percentage.toFixed(1)}%
                  </span>
                  <p className="text-xs text-gray-600 dark:text-gray-400">
                    {formatBytes(healthData.resources.disk.used)} / {formatBytes(healthData.resources.disk.total)}
                  </p>
                </div>
              </div>
              <div className="overflow-hidden h-4 text-xs flex rounded-full bg-gray-200 dark:bg-gray-600">
                <div
                  style={{ width: `${healthData.resources.disk.percentage}%` }}
                  className={`shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center ${
                    healthData.resources.disk.percentage > 90 ? 'bg-red-500' :
                    healthData.resources.disk.percentage > 70 ? 'bg-yellow-500' :
                    'bg-green-500'
                  }`}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Render overview dashboard
  const renderOverview = () => (
    <div className="space-y-6">
      {/* Key metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Documents Processed"
          value={aggregateMetrics.totalDocumentsProcessed}
          icon="📄"
          color={COLORS.primary}
        />
        <MetricCard
          label="Active Jobs"
          value={aggregateMetrics.activeProcessingJobs}
          icon="⚡"
          color={COLORS.secondary}
        />
        <MetricCard
          label="Success Rate"
          value={`${aggregateMetrics.successRate.toFixed(1)}%`}
          icon="✅"
          color={COLORS.success}
        />
        <MetricCard
          label="Avg Processing Time"
          value={formatDuration(aggregateMetrics.averageProcessingTime)}
          icon="⏱️"
          color={COLORS.warning}
        />
      </div>

      {/* Quick view panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pipeline mini-view */}
        <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Pipeline Status</h4>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600 dark:text-gray-400">Current Stage</span>
              <span className="text-sm font-medium text-gray-900 dark:text-white">
                {pipelineStatus?.currentStage || 'Idle'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600 dark:text-gray-400">Progress</span>
              <span className="text-sm font-medium text-gray-900 dark:text-white">
                {(pipelineStatus?.progress || 0).toFixed(0)}%
              </span>
            </div>
            <div className="h-2 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-green-500 to-blue-500 transition-all duration-500"
                style={{ width: `${pipelineStatus?.progress || 0}%` }}
              />
            </div>
          </div>
        </div>

        {/* System health mini-view */}
        <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">System Health</h4>
          <div className="grid grid-cols-2 gap-3">
            <div className="text-center">
              <div className={`text-2xl font-bold ${cpuUsage && cpuUsage > 80 ? 'text-red-600' : 'text-green-600'}`}>
                {(cpuUsage || 0).toFixed(0)}%
              </div>
              <div className="text-xs text-gray-600 dark:text-gray-400">CPU</div>
            </div>
            <div className="text-center">
              <div className={`text-2xl font-bold ${memoryUsage?.percentage && memoryUsage.percentage > 80 ? 'text-red-600' : 'text-green-600'}`}>
                {(memoryUsage?.percentage || 0).toFixed(0)}%
              </div>
              <div className="text-xs text-gray-600 dark:text-gray-400">Memory</div>
            </div>
            <div className="text-center">
              <div className={`text-2xl font-bold ${databaseStatus?.postgres ? 'text-green-600' : 'text-red-600'}`}>
                {Object.values(databaseStatus || {}).filter(Boolean).length}/{Object.keys(databaseStatus || {}).length}
              </div>
              <div className="text-xs text-gray-600 dark:text-gray-400">Databases</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">
                {apiLatency || 0}ms
              </div>
              <div className="text-xs text-gray-600 dark:text-gray-400">API Latency</div>
            </div>
          </div>
        </div>
      </div>

      {/* Processing history */}
      <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Recent Processing History</h4>
        {processingHistory && processingHistory.length > 0 ? (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={processingHistory.slice(-20)}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="timestamp" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="processingTime" stroke={COLORS.primary} name="Processing Time (ms)" />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[200px] flex items-center justify-center text-gray-400">
            No processing history available
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="neural-monitoring-dashboard min-h-screen bg-gray-50 dark:bg-gray-900 p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
              🧠 Neural Processing Monitor
            </h1>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Real-time monitoring of document processing and system health
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* WebSocket status */}
            <div className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
              <div
                className={`w-2 h-2 rounded-full ${connectionStatus === 'connected' ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}
              />
              <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
                {connectionStatus === 'connected' ? 'LIVE' : 'OFFLINE'}
              </span>
            </div>

            {/* Auto-refresh toggle */}
            <button
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors ${
                autoRefresh
                  ? 'bg-green-600 text-white hover:bg-green-700'
                  : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
              }`}
            >
              {autoRefresh ? '⟳ Auto' : '⏸ Paused'}
            </button>

            {/* Time range selector */}
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value as any)}
              className="px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            >
              <option value="5m">Last 5 minutes</option>
              <option value="1h">Last hour</option>
              <option value="24h">Last 24 hours</option>
              <option value="7d">Last 7 days</option>
            </select>
          </div>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="mb-6">
        <div className="flex flex-wrap gap-2 border-b border-gray-200 dark:border-gray-700">
          {[
            { id: 'overview', label: 'Overview', icon: '📊' },
            { id: 'pipeline', label: 'Pipeline', icon: '🧠' },
            { id: 'entities', label: 'Entities', icon: '🔍' },
            { id: 'pathways', label: 'Pathways', icon: '🌐' },
            { id: 'health', label: 'System Health', icon: '💚' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`
                flex items-center gap-2 px-4 py-3 font-medium text-sm transition-colors
                ${activeTab === tab.id
                  ? 'text-green-600 dark:text-green-400 border-b-2 border-green-600 dark:border-green-400'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'}
              `}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Error display */}
      {processingError && (
        <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
          <div className="flex items-start gap-3">
            <span className="text-xl">⚠️</span>
            <div>
              <h4 className="text-sm font-semibold text-red-900 dark:text-red-200 mb-1">Processing Error</h4>
              <p className="text-sm text-red-700 dark:text-red-300">{processingError}</p>
            </div>
          </div>
        </div>
      )}

      {/* Main content area */}
      <div className="space-y-6">
        {activeTab === 'overview' && renderOverview()}
        {activeTab === 'pipeline' && renderPipelineStatus()}
        {activeTab === 'entities' && renderEntityMetrics()}
        {activeTab === 'pathways' && (
          <>
            {renderPathwayStrength()}
            {renderMemoryDecay()}
          </>
        )}
        {activeTab === 'health' && renderSystemHealth()}
      </div>

      {/* Footer */}
      <div className="mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 text-sm text-gray-600 dark:text-gray-400">
          <div>
            Last updated: {new Date().toLocaleTimeString()} |
            Updates every {refreshInterval / 1000}s
          </div>
          <div className="flex items-center gap-4">
            <span>Processing: {isProcessing ? '⚡ Active' : '💤 Idle'}</span>
            <span>Messages: {messages.length}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NeuralMonitoringDashboard;