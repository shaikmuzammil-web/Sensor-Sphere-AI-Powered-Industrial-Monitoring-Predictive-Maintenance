import React from 'react';
import { 
  DeviceStatusSummary, 
  ThresholdConfig 
} from '../types/index.js';
import { 
  ShieldCheck, 
  ShieldAlert, 
  AlertTriangle, 
  CheckCircle, 
  Info, 
  Thermometer, 
  Activity, 
  Wind, 
  Cpu, 
  FileText 
} from 'lucide-react';

interface HealthPageProps {
  summary: DeviceStatusSummary | null;
  thresholds: ThresholdConfig | null;
}

export const HealthPage: React.FC<HealthPageProps> = ({ summary, thresholds }) => {
  const assessment = summary?.health_assessment;
  const latest = summary?.latest_reading;

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'CRITICAL':
        return 'bg-rose-500/20 text-rose-400 border-rose-500/40 glow-rose';
      case 'WARNING':
        return 'bg-amber-500/20 text-amber-400 border-amber-500/40 glow-amber';
      case 'SENSOR_FAULT':
        return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/40';
      case 'NORMAL':
        return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 glow-emerald';
      default:
        return 'bg-slate-800 text-slate-400 border-slate-700';
    }
  };

  return (
    <div className="space-y-6">

      {/* Main Condition Header Card */}
      <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          
          <div className="space-y-2">
            <div className="flex items-center space-x-3">
              <span className={`px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider border flex items-center space-x-1.5 ${getStatusBadge(summary?.machine_status)}`}>
                {summary?.machine_status === 'NORMAL' ? <ShieldCheck className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
                <span>{summary?.machine_status || 'UNKNOWN CONDITION'}</span>
              </span>
              <span className="text-xs font-mono text-slate-400">
                Operating State: <strong className="text-cyan-400 uppercase">{summary?.operating_state || 'UNKNOWN'}</strong>
              </span>
            </div>

            <h2 className="text-2xl font-bold font-mono text-white">
              Deterministic Machinery Health Assessment
            </h2>

            <p className="text-sm font-mono text-slate-300 max-w-3xl leading-relaxed">
              {assessment?.primary_reason || 'Evaluating active sensor telemetry streams against calibrated industrial thresholds.'}
            </p>
          </div>

          {/* Health Index Card */}
          <div className="bg-industrial-950 p-5 rounded-xl border border-industrial-800 text-center min-w-[160px]">
            <span className="text-xs font-mono text-slate-400 block mb-1">HEALTH INTEGRITY</span>
            <span className="text-4xl font-extrabold font-mono text-white tracking-tight">
              {summary?.health_score ?? 100}%
            </span>
            <span className="text-[11px] font-mono text-slate-500 block mt-1">
              {summary?.health_score && summary.health_score >= 80 ? 'Optimal Performance' : 'Intervention Needed'}
            </span>
          </div>

        </div>

        {/* Contributing Causes Breakdown */}
        {assessment?.contributing_causes && assessment.contributing_causes.length > 0 && (
          <div className="mt-6 pt-5 border-t border-industrial-800 space-y-2">
            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400">
              Contributing Factors & Identified Anomalies:
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {assessment.contributing_causes.map((cause, idx) => (
                <div key={idx} className="bg-industrial-950 p-3 rounded-lg border border-industrial-800/80 text-xs font-mono text-slate-200 flex items-start space-x-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                  <span>{cause}</span>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>

      {/* Subsystem Telemetry & Rule Evaluation Table */}
      <div className="bg-industrial-900 border border-industrial-800 rounded-xl overflow-hidden shadow-lg">
        <div className="px-5 py-4 border-b border-industrial-800 bg-industrial-950/60 flex items-center justify-between font-mono">
          <span className="text-xs font-bold text-slate-200 uppercase">Subsystem Evaluation & Threshold Rules</span>
          <span className="text-[11px] text-slate-500">Device ID: {summary?.device_id || 'ESP32'}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-industrial-950 text-slate-400 border-b border-industrial-800">
              <tr>
                <th className="py-3 px-4">Monitored Subsystem</th>
                <th className="py-3 px-4">Hardware Sensor</th>
                <th className="py-3 px-4">Observed Telemetry</th>
                <th className="py-3 px-4">Warning Limit</th>
                <th className="py-3 px-4">Critical Limit</th>
                <th className="py-3 px-4">Condition</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-industrial-800/60">
              
              {/* Thermal Subsystem */}
              <tr>
                <td className="py-3 px-4 font-bold text-white flex items-center space-x-2">
                  <Thermometer className="w-4 h-4 text-cyan-400" />
                  <span>Thermal Dissipation</span>
                </td>
                <td className="py-3 px-4 text-slate-400">DHT11 (GPIO 4)</td>
                <td className="py-3 px-4 font-bold text-slate-100">
                  {latest?.dht_available && latest?.temperature_c !== null ? `${latest.temperature_c.toFixed(1)} °C` : <span className="text-yellow-400">BUS FAULT</span>}
                </td>
                <td className="py-3 px-4 text-slate-400">{thresholds?.temp_warning ?? 35.0} °C</td>
                <td className="py-3 px-4 text-slate-400">{thresholds?.temp_critical ?? 45.0} °C</td>
                <td className="py-3 px-4">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase ${
                    !latest?.dht_available ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30' :
                    (latest?.temperature_c ?? 0) >= (thresholds?.temp_critical ?? 45) ? 'bg-rose-500/10 text-rose-400 border-rose-500/30' :
                    (latest?.temperature_c ?? 0) >= (thresholds?.temp_warning ?? 35) ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' :
                    'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  }`}>
                    {!latest?.dht_available ? 'FAULT' : (latest?.temperature_c ?? 0) >= (thresholds?.temp_warning ?? 35) ? 'EXCEEDED' : 'NOMINAL'}
                  </span>
                </td>
              </tr>

              {/* Mechanical Vibration Subsystem */}
              <tr>
                <td className="py-3 px-4 font-bold text-white flex items-center space-x-2">
                  <Activity className="w-4 h-4 text-rose-400" />
                  <span>Mechanical Vibration</span>
                </td>
                <td className="py-3 px-4 text-slate-400">MPU6500 I2C (21/22)</td>
                <td className="py-3 px-4 font-bold text-slate-100">
                  {latest?.mpu_available && latest?.vibration_mg !== null ? `${latest.vibration_mg.toFixed(1)} mg` : <span className="text-yellow-400">I2C NACK</span>}
                </td>
                <td className="py-3 px-4 text-slate-400">{thresholds?.vibration_warning ?? 500.0} mg</td>
                <td className="py-3 px-4 text-slate-400">{thresholds?.vibration_critical ?? 1200.0} mg</td>
                <td className="py-3 px-4">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase ${
                    !latest?.mpu_available ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30' :
                    (latest?.vibration_mg ?? 0) >= (thresholds?.vibration_critical ?? 1200) ? 'bg-rose-500/10 text-rose-400 border-rose-500/30' :
                    (latest?.vibration_mg ?? 0) >= (thresholds?.vibration_warning ?? 500) ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' :
                    'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  }`}>
                    {!latest?.mpu_available ? 'FAULT' : (latest?.vibration_mg ?? 0) >= (thresholds?.vibration_warning ?? 500) ? 'EXCEEDED' : 'NOMINAL'}
                  </span>
                </td>
              </tr>

              {/* Gas / Environmental Quality Subsystem */}
              <tr>
                <td className="py-3 px-4 font-bold text-white flex items-center space-x-2">
                  <Wind className="w-4 h-4 text-amber-400" />
                  <span>Atmospheric Fumes</span>
                </td>
                <td className="py-3 px-4 text-slate-400">MQ Analog (GPIO 34)</td>
                <td className="py-3 px-4 font-bold text-slate-100">
                  {latest?.gas_available && latest?.gas_adc !== null ? `${latest.gas_adc} ADC` : <span className="text-yellow-400">FAULT</span>}
                </td>
                <td className="py-3 px-4 text-slate-400">{thresholds?.gas_adc_warning ?? 800} ADC</td>
                <td className="py-3 px-4 text-slate-400">{thresholds?.gas_adc_critical ?? 1600} ADC</td>
                <td className="py-3 px-4">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase ${
                    !latest?.gas_available ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30' :
                    (latest?.gas_adc ?? 0) >= (thresholds?.gas_adc_critical ?? 1600) ? 'bg-rose-500/10 text-rose-400 border-rose-500/30' :
                    (latest?.gas_adc ?? 0) >= (thresholds?.gas_adc_warning ?? 800) ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' :
                    'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  }`}>
                    {!latest?.gas_available ? 'FAULT' : (latest?.gas_adc ?? 0) >= (thresholds?.gas_adc_warning ?? 800) ? 'EXCEEDED' : 'NOMINAL'}
                  </span>
                </td>
              </tr>

              {/* Sensor Bus & Instrumentation Integrity */}
              <tr>
                <td className="py-3 px-4 font-bold text-white flex items-center space-x-2">
                  <Cpu className="w-4 h-4 text-purple-400" />
                  <span>Sensor Bus Integrity</span>
                </td>
                <td className="py-3 px-4 text-slate-400">I2C & OneWire Rails</td>
                <td className="py-3 px-4 font-bold text-slate-100">
                  {latest?.dht_available && latest?.mpu_available ? 'ALL AVAILABLE' : 'BUS CORRUPTED'}
                </td>
                <td className="py-3 px-4 text-slate-400">100% Signal</td>
                <td className="py-3 px-4 text-slate-400">&gt;0 Active Bus</td>
                <td className="py-3 px-4">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase ${
                    latest?.dht_available && latest?.mpu_available
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      : 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30'
                  }`}>
                    {latest?.dht_available && latest?.mpu_available ? 'NOMINAL' : 'HARDWARE FAULT'}
                  </span>
                </td>
              </tr>

            </tbody>
          </table>
        </div>
      </div>

      {/* Recommended Engineering Actions */}
      <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-5 shadow-lg">
        <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider mb-3 flex items-center space-x-2">
          <FileText className="w-4 h-4 text-cyan-400" />
          <span>Engineering Action Checklist</span>
        </h3>

        <div className="space-y-3 font-mono text-xs">
          {assessment?.recommended_actions && assessment.recommended_actions.length > 0 ? (
            assessment.recommended_actions.map((act, i) => (
              <div key={i} className="flex items-start space-x-3 p-3 rounded-lg bg-industrial-950 border border-industrial-800 text-slate-200">
                <CheckCircle className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
                <span className="leading-relaxed">{act}</span>
              </div>
            ))
          ) : (
            <p className="text-slate-400">Standard operating parameters confirmed. No immediate maintenance intervention required.</p>
          )}
        </div>
      </div>

      {/* Prominent Industrial Health Disclaimer */}
      <div className="bg-industrial-950 border border-industrial-800 rounded-xl p-4 flex items-start space-x-3 text-slate-400 text-xs font-mono leading-relaxed">
        <Info className="w-5 h-5 text-cyan-400 flex-shrink-0 mt-0.5" />
        <div>
          <strong className="text-slate-300 block mb-0.5">Engineering Disclaimer</strong>
          {assessment?.disclaimer || 'This assessment is computed by deterministic engineering rules evaluated against active sensor telemetry and configured thresholds. It does not certify structural mechanical immunity against unmonitored sub-assemblies or hidden defects.'}
        </div>
      </div>

    </div>
  );
};
