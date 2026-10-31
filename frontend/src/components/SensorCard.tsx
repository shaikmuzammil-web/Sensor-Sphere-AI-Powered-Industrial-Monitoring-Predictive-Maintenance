import React from 'react';
import { TrendingUp, TrendingDown, Minus, AlertCircle } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line } from 'recharts';

interface SensorCardProps {
  title: string;
  sensorCode: string;
  currentValue: number | string | null;
  unit: string;
  previousValue: number | string | null;
  trend: { direction: 'UP' | 'DOWN' | 'STABLE'; delta: number };
  status: 'NORMAL' | 'WARNING' | 'CRITICAL' | 'SENSOR_FAULT' | 'OFFLINE';
  sparklineData: number[];
  warningThreshold?: number | string;
  criticalThreshold?: number | string;
  extraInfo?: string;
  isAvailable: boolean;
  icon: React.ReactNode;
}

export const SensorCard: React.FC<SensorCardProps> = ({
  title,
  sensorCode,
  currentValue,
  unit,
  previousValue,
  trend,
  status,
  sparklineData,
  warningThreshold,
  criticalThreshold,
  extraInfo,
  isAvailable,
  icon,
}) => {
  const getStatusStyles = () => {
    if (!isAvailable || status === 'SENSOR_FAULT' || status === 'OFFLINE') {
      return {
        badge: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30',
        card: 'border-yellow-500/20 bg-industrial-900/90',
        stroke: '#eab308',
        label: !isAvailable ? 'SENSOR OFFLINE' : status,
      };
    }
    switch (status) {
      case 'CRITICAL':
        return {
          badge: 'bg-rose-500/15 text-rose-400 border-rose-500/40 animate-pulse',
          card: 'border-rose-500/40 bg-industrial-900/95 glow-rose',
          stroke: '#ef4444',
          label: 'CRITICAL',
        };
      case 'WARNING':
        return {
          badge: 'bg-amber-500/15 text-amber-400 border-amber-500/40',
          card: 'border-amber-500/30 bg-industrial-900/90 glow-amber',
          stroke: '#f59e0b',
          label: 'WARNING',
        };
      case 'NORMAL':
      default:
        return {
          badge: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
          card: 'border-industrial-700/60 bg-industrial-900/90 hover:border-emerald-500/30 transition-colors',
          stroke: '#10b981',
          label: 'NORMAL',
        };
    }
  };

  const style = getStatusStyles();
  const chartData = sparklineData.map((val, idx) => ({ idx, val }));

  return (
    <div className={`rounded-xl border p-5 flex flex-col justify-between shadow-lg relative overflow-hidden backdrop-blur-sm ${style.card}`}>
      
      {/* Top Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 rounded-lg bg-industrial-800/80 border border-industrial-700/50 text-slate-300">
            {icon}
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-200 tracking-wide">{title}</h3>
            <span className="text-[11px] font-mono text-slate-500 uppercase">{sensorCode}</span>
          </div>
        </div>

        {/* Status Pill */}
        <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold tracking-wider border uppercase flex items-center space-x-1 ${style.badge}`}>
          {!isAvailable && <AlertCircle className="w-3 h-3 mr-0.5 inline" />}
          <span>{style.label}</span>
        </span>
      </div>

      {/* Main Measurement */}
      <div className="my-4">
        {isAvailable && currentValue !== null ? (
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-bold font-mono text-white tracking-tight">
              {typeof currentValue === 'number' ? currentValue.toFixed(1) : currentValue}
            </span>
            <span className="text-sm font-mono text-slate-400 font-medium">{unit}</span>
          </div>
        ) : (
          <div className="flex items-center space-x-2 text-yellow-400 font-mono text-lg font-bold py-1">
            <AlertCircle className="w-5 h-5" />
            <span>DISCONNECTED</span>
          </div>
        )}

        {/* Secondary Info (e.g. PPM or raw Accel) */}
        {extraInfo && (
          <p className="text-xs font-mono text-slate-400 mt-0.5">{extraInfo}</p>
        )}
      </div>

      {/* Sparkline Visualizer */}
      <div className="h-12 w-full my-1">
        {chartData.length > 1 && isAvailable ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <Line 
                type="monotone" 
                dataKey="val" 
                stroke={style.stroke} 
                strokeWidth={2} 
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full flex items-center justify-center border border-dashed border-industrial-800 rounded text-[11px] text-slate-500 font-mono">
            {isAvailable ? 'Awaiting samples...' : 'No signal stream'}
          </div>
        )}
      </div>

      {/* Bottom Metadata & Trend */}
      <div className="pt-3 border-t border-industrial-800/80 flex items-center justify-between text-xs font-mono text-slate-400">
        <div className="flex items-center space-x-1">
          <span className="text-[11px] text-slate-500">Prev:</span>
          <span>{previousValue !== null && previousValue !== undefined ? `${previousValue} ${unit}` : '—'}</span>
        </div>

        {/* Trend Indicator */}
        <div className="flex items-center space-x-1">
          {trend.direction === 'UP' ? (
            <span className="flex items-center text-rose-400">
              <TrendingUp className="w-3.5 h-3.5 mr-0.5" />
              <span>+{Math.abs(trend.delta)}</span>
            </span>
          ) : trend.direction === 'DOWN' ? (
            <span className="flex items-center text-cyan-400">
              <TrendingDown className="w-3.5 h-3.5 mr-0.5" />
              <span>-{Math.abs(trend.delta)}</span>
            </span>
          ) : (
            <span className="flex items-center text-slate-400">
              <Minus className="w-3.5 h-3.5 mr-0.5" />
              <span>0.0</span>
            </span>
          )}
        </div>
      </div>

      {/* Configured Thresholds Footer */}
      {(warningThreshold || criticalThreshold) && (
        <div className="mt-2 text-[10px] font-mono text-slate-500 flex justify-between">
          <span>Warn: {warningThreshold ?? 'N/A'} {unit}</span>
          <span>Crit: {criticalThreshold ?? 'N/A'} {unit}</span>
        </div>
      )}

    </div>
  );
};
