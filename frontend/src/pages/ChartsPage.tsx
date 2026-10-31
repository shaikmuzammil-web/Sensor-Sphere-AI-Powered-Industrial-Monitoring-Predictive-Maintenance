import React, { useState, useEffect } from 'react';
import { ReadingRecord, ThresholdConfig } from '../types/index.js';
import { ApiService } from '../services/api.js';
import { 
  ResponsiveContainer, 
  LineChart, 
  Line, 
  AreaChart, 
  Area, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid, 
  Legend, 
  ReferenceLine 
} from 'recharts';
import { 
  Download, 
  Calendar, 
  Filter, 
  Layers, 
  Activity, 
  Thermometer, 
  Wind, 
  Droplets,
  RefreshCw
} from 'lucide-react';

interface ChartsPageProps {
  deviceId: string;
  thresholds: ThresholdConfig | null;
}

export const ChartsPage: React.FC<ChartsPageProps> = ({ deviceId, thresholds }) => {
  const [range, setRange] = useState('1h');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [readings, setReadings] = useState<ReadingRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeSensors, setActiveSensors] = useState({
    temperature: true,
    humidity: true,
    gas: true,
    vibration: true,
  });

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const data = await ApiService.getHistory({
        deviceId,
        range,
        source: sourceFilter,
        limit: 500,
      });
      setReadings(data.readings || []);
    } catch (err) {
      console.error('Failed to load chart history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [range, sourceFilter, deviceId]);

  // Format data points for charts; format timestamps nicely
  const chartData = readings.map((r) => {
    const d = new Date(r.timestamp);
    const timeLabel = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    return {
      id: r.id,
      timestamp: r.timestamp,
      time: timeLabel,
      temperature: r.dht_available ? r.temperature_c : null,
      humidity: r.dht_available ? r.humidity_percent : null,
      gas: r.gas_available ? r.gas_adc : null,
      vibration: r.mpu_available ? r.vibration_mg : null,
      health: r.health_score,
      status: r.machine_status,
      // Normalized 0-100 values for combined comparison chart
      normTemp: r.dht_available && r.temperature_c !== null ? Math.min(100, (r.temperature_c / 60) * 100) : null,
      normGas: r.gas_available && r.gas_adc !== null ? Math.min(100, (r.gas_adc / 2000) * 100) : null,
      normVib: r.mpu_available && r.vibration_mg !== null ? Math.min(100, (r.vibration_mg / 1500) * 100) : null,
    };
  });

  const handleExportCSV = () => {
    const url = ApiService.getCsvExportUrl(deviceId, range);
    window.open(url, '_blank');
  };

  const toggleSensor = (sensorKey: keyof typeof activeSensors) => {
    setActiveSensors({ ...activeSensors, [sensorKey]: !activeSensors[sensorKey] });
  };

  return (
    <div className="space-y-6">

      {/* Top Filter and Controls Bar */}
      <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        
        {/* Time Ranges */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono text-slate-400 flex items-center space-x-1 mr-1">
            <Calendar className="w-3.5 h-3.5" />
            <span>RANGE:</span>
          </span>

          {[
            { id: '15m', label: '15 Min' },
            { id: '1h', label: '1 Hour' },
            { id: '24h', label: '24 Hours' },
            { id: '7d', label: '7 Days' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setRange(item.id)}
              className={`px-3 py-1 rounded text-xs font-mono font-medium transition-colors ${
                range === item.id
                  ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40'
                  : 'bg-industrial-850 text-slate-400 hover:text-slate-200 border border-industrial-700/50'
              }`}
            >
              {item.label}
            </button>
          ))}

          {/* Source Filter */}
          <div className="flex items-center space-x-1 ml-2 pl-2 border-l border-industrial-700">
            <span className="text-xs font-mono text-slate-400">SOURCE:</span>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="bg-industrial-850 text-slate-200 border border-industrial-700 rounded px-2 py-1 text-xs font-mono focus:outline-none focus:border-cyan-500"
            >
              <option value="all">All Sources</option>
              <option value="hardware">Hardware Only</option>
              <option value="simulation">Simulation Only</option>
            </select>
          </div>
        </div>

        {/* Refresh & CSV Export */}
        <div className="flex items-center space-x-2">
          <button
            onClick={fetchHistory}
            disabled={loading}
            className="p-1.5 rounded-lg bg-industrial-800 hover:bg-industrial-700 text-slate-300 border border-industrial-700 text-xs font-mono flex items-center space-x-1"
            title="Refresh historical query"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-mono font-bold flex items-center space-x-1.5 shadow-md shadow-cyan-500/10"
          >
            <Download className="w-3.5 h-3.5" />
            <span>EXPORT CSV</span>
          </button>
        </div>

      </div>

      {/* Sensor Layer Toggles */}
      <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
        <span className="text-slate-400 flex items-center space-x-1 mr-1">
          <Layers className="w-3.5 h-3.5" />
          <span>DISPLAY CHANNELS:</span>
        </span>

        <button
          onClick={() => toggleSensor('temperature')}
          className={`px-2.5 py-1 rounded border flex items-center space-x-1.5 transition-colors ${
            activeSensors.temperature ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300' : 'bg-industrial-900 border-industrial-800 text-slate-600'
          }`}
        >
          <Thermometer className="w-3.5 h-3.5" />
          <span>Temperature (°C)</span>
        </button>

        <button
          onClick={() => toggleSensor('humidity')}
          className={`px-2.5 py-1 rounded border flex items-center space-x-1.5 transition-colors ${
            activeSensors.humidity ? 'bg-blue-500/15 border-blue-500/40 text-blue-300' : 'bg-industrial-900 border-industrial-800 text-slate-600'
          }`}
        >
          <Droplets className="w-3.5 h-3.5" />
          <span>Humidity (%)</span>
        </button>

        <button
          onClick={() => toggleSensor('gas')}
          className={`px-2.5 py-1 rounded border flex items-center space-x-1.5 transition-colors ${
            activeSensors.gas ? 'bg-amber-500/15 border-amber-500/40 text-amber-300' : 'bg-industrial-900 border-industrial-800 text-slate-600'
          }`}
        >
          <Wind className="w-3.5 h-3.5" />
          <span>Gas Sensor (ADC)</span>
        </button>

        <button
          onClick={() => toggleSensor('vibration')}
          className={`px-2.5 py-1 rounded border flex items-center space-x-1.5 transition-colors ${
            activeSensors.vibration ? 'bg-rose-500/15 border-rose-500/40 text-rose-300' : 'bg-industrial-900 border-industrial-800 text-slate-600'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Vibration Indicator (mg)</span>
        </button>
      </div>

      {/* Grid of Interactive Recharts Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* 1. Temperature & Humidity vs Time */}
        {(activeSensors.temperature || activeSensors.humidity) && (
          <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-5 shadow-lg">
            <div className="flex items-center justify-between mb-4 font-mono">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <Thermometer className="w-4 h-4 text-cyan-400" />
                <span>TEMPERATURE & HUMIDITY PROFILE</span>
              </h3>
              <span className="text-[11px] text-slate-500">{readings.length} points</span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis yAxisId="temp" stroke="#06b6d4" tick={{ fontSize: 10, fill: '#06b6d4' }} domain={['auto', 'auto']} />
                  <YAxis yAxisId="hum" orientation="right" stroke="#3b82f6" tick={{ fontSize: 10, fill: '#3b82f6' }} domain={[0, 100]} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0b0f17', borderColor: '#1e293b', borderRadius: '8px', fontSize: '11px', fontFamily: 'monospace' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace' }} />

                  {/* Warning & Critical Reference Lines for Temperature */}
                  {thresholds && (
                    <ReferenceLine yAxisId="temp" y={thresholds.temp_warning} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: 'Warn: 35°C', fill: '#f59e0b', fontSize: 10 }} />
                  )}
                  {thresholds && (
                    <ReferenceLine yAxisId="temp" y={thresholds.temp_critical} stroke="#ef4444" strokeDasharray="3 3" label={{ value: 'Crit: 45°C', fill: '#ef4444', fontSize: 10 }} />
                  )}

                  {activeSensors.temperature && (
                    <Line yAxisId="temp" type="monotone" dataKey="temperature" name="Temp (°C)" stroke="#06b6d4" strokeWidth={2} dot={false} connectNulls={false} />
                  )}
                  {activeSensors.humidity && (
                    <Line yAxisId="hum" type="monotone" dataKey="humidity" name="Humidity (%)" stroke="#3b82f6" strokeWidth={1.5} dot={false} connectNulls={false} />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* 2. Vibration vs Time (MPU6500) */}
        {activeSensors.vibration && (
          <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-5 shadow-lg">
            <div className="flex items-center justify-between mb-4 font-mono">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <Activity className="w-4 h-4 text-rose-400" />
                <span>MECHANICAL VIBRATION (mg)</span>
              </h3>
              <span className="text-[11px] text-slate-500">1g baseline deviation</span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="vibGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis stroke="#ef4444" tick={{ fontSize: 10, fill: '#ef4444' }} domain={[0, 'auto']} />
                  <Tooltip contentStyle={{ backgroundColor: '#0b0f17', borderColor: '#1e293b', borderRadius: '8px', fontSize: '11px', fontFamily: 'monospace' }} />
                  <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace' }} />

                  {thresholds && (
                    <ReferenceLine y={thresholds.vibration_warning} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: 'Warn: 500mg', fill: '#f59e0b', fontSize: 10 }} />
                  )}
                  {thresholds && (
                    <ReferenceLine y={thresholds.vibration_critical} stroke="#ef4444" strokeDasharray="3 3" label={{ value: 'Crit: 1200mg', fill: '#ef4444', fontSize: 10 }} />
                  )}

                  <Area type="monotone" dataKey="vibration" name="Vibration (mg)" stroke="#ef4444" strokeWidth={2} fillOpacity={1} fill="url(#vibGradient)" connectNulls={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* 3. Gas Readings vs Time (MQ Analog) */}
        {activeSensors.gas && (
          <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-5 shadow-lg">
            <div className="flex items-center justify-between mb-4 font-mono">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <Wind className="w-4 h-4 text-amber-400" />
                <span>COMBUSTIBLE GAS / FUMES (ADC 0-4095)</span>
              </h3>
              <span className="text-[11px] text-slate-500">Analog GPIO 34</span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis stroke="#f59e0b" tick={{ fontSize: 10, fill: '#f59e0b' }} domain={[200, 'auto']} />
                  <Tooltip contentStyle={{ backgroundColor: '#0b0f17', borderColor: '#1e293b', borderRadius: '8px', fontSize: '11px', fontFamily: 'monospace' }} />
                  <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace' }} />

                  {thresholds && (
                    <ReferenceLine y={thresholds.gas_adc_warning} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: 'Warn: 800 ADC', fill: '#f59e0b', fontSize: 10 }} />
                  )}
                  {thresholds && (
                    <ReferenceLine y={thresholds.gas_adc_critical} stroke="#ef4444" strokeDasharray="3 3" label={{ value: 'Crit: 1600 ADC', fill: '#ef4444', fontSize: 10 }} />
                  )}

                  <Line type="monotone" dataKey="gas" name="Gas (ADC)" stroke="#f59e0b" strokeWidth={2} dot={false} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* 4. Combined Sensor Trend Comparison (Normalized 0-100%) */}
        <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-5 shadow-lg">
          <div className="flex items-center justify-between mb-4 font-mono">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <Layers className="w-4 h-4 text-purple-400" />
              <span>COMBINED MULTI-SENSOR LOAD (% NORMALIZED)</span>
            </h3>
            <span className="text-[11px] text-slate-500">Cross-parameter correlation</span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="time" stroke="#64748b" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis stroke="#94a3b8" tick={{ fontSize: 10, fill: '#94a3b8' }} domain={[0, 100]} />
                <Tooltip contentStyle={{ backgroundColor: '#0b0f17', borderColor: '#1e293b', borderRadius: '8px', fontSize: '11px', fontFamily: 'monospace' }} />
                <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'monospace' }} />

                <Line type="monotone" dataKey="normTemp" name="Temp Load %" stroke="#06b6d4" strokeWidth={1.5} dot={false} connectNulls={false} />
                <Line type="monotone" dataKey="normVib" name="Vibration Load %" stroke="#ef4444" strokeWidth={1.5} dot={false} connectNulls={false} />
                <Line type="monotone" dataKey="normGas" name="Gas Load %" stroke="#f59e0b" strokeWidth={1.5} dot={false} connectNulls={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

    </div>
  );
};
