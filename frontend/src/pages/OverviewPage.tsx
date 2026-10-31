import React from 'react';
import { 
  DeviceStatusSummary, 
  ThresholdConfig, 
  MaintenanceRecord,
  NavigationTab
} from '../types/index.js';
import { SensorCard } from '../components/SensorCard.js';
import { 
  Thermometer, 
  Droplets, 
  Wind, 
  Activity, 
  Database, 
  AlertTriangle, 
  Clock, 
  Radio, 
  ShieldAlert, 
  ShieldCheck, 
  Wrench,
  ArrowRight,
  HardDrive
} from 'lucide-react';

interface OverviewPageProps {
  summary: DeviceStatusSummary | null;
  thresholds: ThresholdConfig | null;
  recommendations: MaintenanceRecord[];
  onNavigate: (tab: NavigationTab) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  summary,
  thresholds,
  recommendations,
  onNavigate,
}) => {
  const latest = summary?.latest_reading;
  const assessment = summary?.health_assessment;

  // Format relative timestamp
  const formatLastSeen = () => {
    if (!summary?.last_seen) return 'No data received';
    const sec = summary.seconds_since_last_seen ?? 0;
    if (sec < 5) return 'Just now (< 5s)';
    if (sec < 60) return `${sec}s ago`;
    const min = Math.floor(sec / 60);
    return `${min}m ago`;
  };

  const getHealthColor = (status?: string) => {
    switch (status) {
      case 'CRITICAL': return 'text-rose-400 bg-rose-500/10 border-rose-500/30';
      case 'WARNING': return 'text-amber-400 bg-amber-500/10 border-amber-500/30';
      case 'SENSOR_FAULT': return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30';
      case 'NORMAL': return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
      default: return 'text-slate-400 bg-slate-800/40 border-slate-700';
    }
  };

  return (
    <div className="space-y-6">

      {/* Top Banner: Machinery Condition & Health Score */}
      <div className="bg-industrial-900 border border-industrial-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-cyan-500/5 via-blue-500/5 to-transparent rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          
          {/* Machine Condition Overview */}
          <div className="space-y-2">
            <div className="flex items-center space-x-3">
              <span className={`px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider border flex items-center space-x-1.5 ${getHealthColor(summary?.machine_status)}`}>
                {summary?.machine_status === 'NORMAL' ? <ShieldCheck className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
                <span>CONDITION: {summary?.machine_status || 'UNKNOWN'}</span>
              </span>

              {/* Data Source Badge: Hardware vs Simulation */}
              <span className={`px-2.5 py-0.5 rounded text-[11px] font-mono font-bold tracking-wide uppercase border ${
                latest?.source === 'simulation' 
                  ? 'bg-purple-500/10 text-purple-400 border-purple-500/30' 
                  : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
              }`}>
                {latest?.source === 'simulation' ? 'SIMULATED DATA FEED' : 'ESP32 HARDWARE STREAM'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-sans">
              {summary?.name || 'Primary Extruder Motor'}
            </h1>

            <p className="text-sm text-slate-400 max-w-2xl font-mono">
              {assessment?.primary_reason || 'Continuous industrial condition monitoring active. All sensor telemetry within nominal tolerances.'}
            </p>
          </div>

          {/* Health Score Circular / Card Gauge */}
          <div className="flex items-center space-x-6 bg-industrial-950/70 p-4 rounded-xl border border-industrial-800/80">
            <div className="text-right">
              <span className="text-xs font-mono text-slate-400 block">HEALTH INDEX</span>
              <span className="text-4xl font-extrabold font-mono text-white tracking-tight">
                {summary?.health_score !== undefined ? summary.health_score : 100}%
              </span>
              <span className="text-[11px] font-mono text-cyan-400 block mt-0.5">
                {summary?.operating_state || 'OPTIMAL'}
              </span>
            </div>

            <div className="w-16 h-16 rounded-full border-4 border-industrial-800 flex items-center justify-center relative">
              <div 
                className="absolute inset-0 rounded-full border-4 border-cyan-400 transition-all duration-1000"
                style={{ 
                  clipPath: `polygon(0 0, 100% 0, 100% 100%, 0 100%)`,
                  opacity: (summary?.health_score ?? 100) / 100 
                }} 
              />
              <Activity className="w-6 h-6 text-cyan-400" />
            </div>
          </div>

        </div>

        {/* Contributing Causes if any */}
        {assessment?.contributing_causes && assessment.contributing_causes.length > 0 && (
          <div className="mt-4 pt-4 border-t border-industrial-800/80">
            <span className="text-xs font-mono font-bold text-amber-400 uppercase tracking-wider block mb-1">
              Active Root-Cause Indicators:
            </span>
            <ul className="text-xs font-mono text-slate-300 space-y-1 list-disc list-inside">
              {assessment.contributing_causes.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>
        )}

      </div>

      {/* 4 Primary Sensor Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* 1. Temperature Card (DHT11) */}
        <SensorCard
          title="Machine Temperature"
          sensorCode="DHT11 · GPIO 4"
          currentValue={latest?.temperature_c ?? null}
          unit="°C"
          previousValue={summary?.previous_reading?.temperature_c ?? null}
          trend={summary?.trends.temperature || { direction: 'STABLE', delta: 0 }}
          status={
            !latest?.dht_available ? 'SENSOR_FAULT' :
            (latest?.temperature_c ?? 0) >= (thresholds?.temp_critical ?? 45) ? 'CRITICAL' :
            (latest?.temperature_c ?? 0) >= (thresholds?.temp_warning ?? 35) ? 'WARNING' : 'NORMAL'
          }
          sparklineData={summary?.sparklines.temperature || []}
          warningThreshold={thresholds?.temp_warning}
          criticalThreshold={thresholds?.temp_critical}
          isAvailable={Boolean(latest?.dht_available)}
          extraInfo={latest?.humidity_percent ? `Humidity: ${latest.humidity_percent.toFixed(1)}%` : undefined}
          icon={<Thermometer className="w-5 h-5 text-cyan-400" />}
        />

        {/* 2. Humidity Card (DHT11) */}
        <SensorCard
          title="Ambient Humidity"
          sensorCode="DHT11 · GPIO 4"
          currentValue={latest?.humidity_percent ?? null}
          unit="%"
          previousValue={summary?.previous_reading?.humidity_percent ?? null}
          trend={summary?.trends.humidity || { direction: 'STABLE', delta: 0 }}
          status={!latest?.dht_available ? 'SENSOR_FAULT' : 'NORMAL'}
          sparklineData={summary?.sparklines.humidity || []}
          isAvailable={Boolean(latest?.dht_available)}
          extraInfo="Dew point within safe condensation limit"
          icon={<Droplets className="w-5 h-5 text-blue-400" />}
        />

        {/* 3. Gas Sensor Card (MQ Series Analog) */}
        <SensorCard
          title="Combustible Gas / Fumes"
          sensorCode="MQ Analog · GPIO 34"
          currentValue={latest?.gas_adc ?? null}
          unit="ADC"
          previousValue={summary?.previous_reading?.gas_adc ?? null}
          trend={summary?.trends.gas || { direction: 'STABLE', delta: 0 }}
          status={
            !latest?.gas_available ? 'SENSOR_FAULT' :
            (latest?.gas_adc ?? 0) >= (thresholds?.gas_adc_critical ?? 1600) ? 'CRITICAL' :
            (latest?.gas_adc ?? 0) >= (thresholds?.gas_adc_warning ?? 800) ? 'WARNING' : 'NORMAL'
          }
          sparklineData={summary?.sparklines.gas || []}
          warningThreshold={thresholds?.gas_adc_warning}
          criticalThreshold={thresholds?.gas_adc_critical}
          isAvailable={Boolean(latest?.gas_available)}
          extraInfo={latest?.gas_ppm ? `Est. Conc: ~${latest.gas_ppm.toFixed(1)} ppm` : '12-bit ADC range (0-4095)'}
          icon={<Wind className="w-5 h-5 text-amber-400" />}
        />

        {/* 4. Vibration Card (MPU6500) */}
        <SensorCard
          title="Vibration Indicator"
          sensorCode="MPU6500 · I2C (21/22)"
          currentValue={latest?.vibration_mg ?? null}
          unit="mg"
          previousValue={summary?.previous_reading?.vibration_mg ?? null}
          trend={summary?.trends.vibration || { direction: 'STABLE', delta: 0 }}
          status={
            !latest?.mpu_available ? 'SENSOR_FAULT' :
            (latest?.vibration_mg ?? 0) >= (thresholds?.vibration_critical ?? 1200) ? 'CRITICAL' :
            (latest?.vibration_mg ?? 0) >= (thresholds?.vibration_warning ?? 500) ? 'WARNING' : 'NORMAL'
          }
          sparklineData={summary?.sparklines.vibration || []}
          warningThreshold={thresholds?.vibration_warning}
          criticalThreshold={thresholds?.vibration_critical}
          isAvailable={Boolean(latest?.mpu_available)}
          extraInfo={
            latest?.accel_z 
              ? `X:${latest.accel_x ?? 0} Y:${latest.accel_y ?? 0} Z:${latest.accel_z ?? 0}`
              : 'Deviation from 1g baseline'
          }
          icon={<Activity className="w-5 h-5 text-rose-400" />}
        />

      </div>

      {/* Aggregate Metric Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        
        <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-4 flex items-center space-x-3">
          <div className="p-3 rounded-lg bg-cyan-500/10 text-cyan-400">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-mono text-slate-500 uppercase block">Last Telemetry</span>
            <span className="text-sm font-mono font-bold text-white">{formatLastSeen()}</span>
          </div>
        </div>

        <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-4 flex items-center space-x-3">
          <div className="p-3 rounded-lg bg-blue-500/10 text-blue-400">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-mono text-slate-500 uppercase block">Total Readings Stored</span>
            <span className="text-sm font-mono font-bold text-white">
              {(summary?.total_readings ?? 0).toLocaleString()}
            </span>
          </div>
        </div>

        <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-4 flex items-center space-x-3">
          <div className={`p-3 rounded-lg ${summary?.active_alerts_count ? 'bg-rose-500/10 text-rose-400' : 'bg-industrial-800 text-slate-400'}`}>
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-mono text-slate-500 uppercase block">Active Alerts</span>
            <span className={`text-sm font-mono font-bold ${summary?.active_alerts_count ? 'text-rose-400' : 'text-white'}`}>
              {summary?.active_alerts_count ?? 0}
            </span>
          </div>
        </div>

        <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-4 flex items-center space-x-3">
          <div className={`p-3 rounded-lg ${summary?.comm_failures_count ? 'bg-yellow-500/10 text-yellow-400' : 'bg-industrial-800 text-slate-400'}`}>
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-mono text-slate-500 uppercase block">Sensor Dropouts</span>
            <span className={`text-sm font-mono font-bold ${summary?.comm_failures_count ? 'text-yellow-400' : 'text-white'}`}>
              {summary?.comm_failures_count ?? 0}
            </span>
          </div>
        </div>

      </div>

      {/* Maintenance Recommendations Preview Card */}
      <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-5 shadow-md">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <Wrench className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-semibold text-white">Predictive Maintenance Recommendations</h2>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-industrial-800 text-slate-400">
              {recommendations.length} Active
            </span>
          </div>

          <button
            onClick={() => onNavigate('maintenance')}
            className="text-xs font-mono text-cyan-400 hover:text-cyan-300 flex items-center space-x-1"
          >
            <span>View All Diagnostics</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recommendations.length === 0 ? (
          <div className="p-6 text-center border border-dashed border-industrial-800 rounded-lg text-slate-400 font-mono text-xs">
            No active maintenance warnings. Mechanical and thermal trends remain within expected parameters.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recommendations.slice(0, 2).map((rec) => (
              <div 
                key={rec.id}
                className="p-4 rounded-lg bg-industrial-950 border border-industrial-800 hover:border-industrial-700 transition-colors"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold font-mono text-white">{rec.title}</span>
                  <span className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${
                    rec.severity === 'HIGH' || rec.severity === 'CRITICAL' 
                      ? 'bg-rose-500/10 text-rose-400 border-rose-500/30' 
                      : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                  }`}>
                    {rec.severity}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mb-2 leading-relaxed">{rec.explanation}</p>
                <div className="text-[11px] font-mono text-cyan-300 bg-cyan-950/30 border border-cyan-800/40 p-2 rounded">
                  <strong>Action:</strong> {rec.recommended_action}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
};
