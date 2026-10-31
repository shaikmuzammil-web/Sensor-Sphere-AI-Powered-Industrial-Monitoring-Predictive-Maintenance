import React, { useState, useEffect } from 'react';
import { ThresholdConfig } from '../types/index.js';
import { ApiService } from '../services/api.js';
import { 
  Settings, 
  Save, 
  Check, 
  RotateCcw, 
  ShieldAlert, 
  Key, 
  Sliders, 
  Clock, 
  Cpu 
} from 'lucide-react';

interface SettingsPageProps {
  deviceId: string;
  initialThresholds: ThresholdConfig | null;
  onThresholdsUpdated: (newThresholds: ThresholdConfig) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  deviceId,
  initialThresholds,
  onThresholdsUpdated,
}) => {
  const [formData, setFormData] = useState<ThresholdConfig>({
    temp_warning: 35.0,
    temp_critical: 45.0,
    humidity_warning_min: 20.0,
    humidity_warning_max: 80.0,
    gas_adc_warning: 800,
    gas_adc_critical: 1600,
    vibration_warning: 500.0,
    vibration_critical: 1200.0,
    stale_timeout_sec: 10,
    alert_cooldown_sec: 30,
    consecutive_samples_required: 2,
  });

  const [deviceName, setDeviceName] = useState('Industrial Extruder Unit 01');
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (initialThresholds) {
      setFormData(initialThresholds);
    }
  }, [initialThresholds]);

  const handleChange = (field: keyof ThresholdConfig, value: number) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleResetDefaults = () => {
    setFormData({
      temp_warning: 35.0,
      temp_critical: 45.0,
      humidity_warning_min: 20.0,
      humidity_warning_max: 80.0,
      gas_adc_warning: 800,
      gas_adc_critical: 1600,
      vibration_warning: 500.0,
      vibration_critical: 1200.0,
      stale_timeout_sec: 10,
      alert_cooldown_sec: 30,
      consecutive_samples_required: 2,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);

    try {
      const success = await ApiService.updateSettings(deviceId, formData);
      if (success) {
        setSavedSuccess(true);
        onThresholdsUpdated(formData);
        setTimeout(() => setSavedSuccess(false), 3000);
      }
    } catch (err) {
      console.error('Failed to update settings:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">

      <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-6 shadow-xl">
        <div className="flex items-center space-x-3 text-cyan-400 mb-2">
          <Settings className="w-5 h-5" />
          <h2 className="text-xl font-bold font-mono text-white">System & Threshold Configuration</h2>
        </div>
        <p className="text-xs font-mono text-slate-400">
          Adjust machinery health evaluation limits, alert anti-flapping cooldown windows, and stale telemetry timeouts. Values are stored persistently in the database.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">

        {/* Device Information Section */}
        <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-5 shadow-lg space-y-4">
          <div className="flex items-center space-x-2 text-sm font-bold font-mono text-white border-b border-industrial-800 pb-3">
            <Cpu className="w-4 h-4 text-cyan-400" />
            <span>DEVICE IDENTITY</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Device Identifier (Read-only)</label>
              <input
                type="text"
                value={deviceId}
                disabled
                className="w-full bg-industrial-950 border border-industrial-800 rounded px-3 py-2 text-slate-400 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Machine Alias / Location</label>
              <input
                type="text"
                value={deviceName}
                onChange={(e) => setDeviceName(e.target.value)}
                className="w-full bg-industrial-950 border border-industrial-700 rounded px-3 py-2 text-white focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>
        </div>

        {/* Sensor Warning & Critical Thresholds */}
        <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-5 shadow-lg space-y-4">
          <div className="flex items-center space-x-2 text-sm font-bold font-mono text-white border-b border-industrial-800 pb-3">
            <Sliders className="w-4 h-4 text-cyan-400" />
            <span>CALIBRATED THRESHOLDS & ALARM LIMITS</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 font-mono text-xs">
            
            {/* Temperature Thresholds */}
            <div className="p-4 rounded-lg bg-industrial-950 border border-industrial-800/80 space-y-3">
              <span className="text-white font-bold block text-sm">Temperature (°C)</span>
              
              <div>
                <label className="block text-slate-400 mb-1">Warning Threshold (°C)</label>
                <input
                  type="number"
                  step="0.5"
                  value={formData.temp_warning}
                  onChange={(e) => handleChange('temp_warning', parseFloat(e.target.value))}
                  className="w-full bg-industrial-900 border border-industrial-700 rounded px-3 py-1.5 text-amber-400 font-bold focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Critical Limit (°C)</label>
                <input
                  type="number"
                  step="0.5"
                  value={formData.temp_critical}
                  onChange={(e) => handleChange('temp_critical', parseFloat(e.target.value))}
                  className="w-full bg-industrial-900 border border-industrial-700 rounded px-3 py-1.5 text-rose-400 font-bold focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>
            </div>

            {/* Vibration Thresholds */}
            <div className="p-4 rounded-lg bg-industrial-950 border border-industrial-800/80 space-y-3">
              <span className="text-white font-bold block text-sm">Vibration Indicator (mg)</span>
              
              <div>
                <label className="block text-slate-400 mb-1">Warning Threshold (mg)</label>
                <input
                  type="number"
                  step="10"
                  value={formData.vibration_warning}
                  onChange={(e) => handleChange('vibration_warning', parseFloat(e.target.value))}
                  className="w-full bg-industrial-900 border border-industrial-700 rounded px-3 py-1.5 text-amber-400 font-bold focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Critical Limit (mg)</label>
                <input
                  type="number"
                  step="10"
                  value={formData.vibration_critical}
                  onChange={(e) => handleChange('vibration_critical', parseFloat(e.target.value))}
                  className="w-full bg-industrial-900 border border-industrial-700 rounded px-3 py-1.5 text-rose-400 font-bold focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>
            </div>

            {/* Gas Sensor Thresholds */}
            <div className="p-4 rounded-lg bg-industrial-950 border border-industrial-800/80 space-y-3">
              <span className="text-white font-bold block text-sm">Combustible Gas (ADC 0-4095)</span>
              
              <div>
                <label className="block text-slate-400 mb-1">Warning Threshold (ADC)</label>
                <input
                  type="number"
                  step="10"
                  value={formData.gas_adc_warning}
                  onChange={(e) => handleChange('gas_adc_warning', parseInt(e.target.value, 10))}
                  className="w-full bg-industrial-900 border border-industrial-700 rounded px-3 py-1.5 text-amber-400 font-bold focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Critical Limit (ADC)</label>
                <input
                  type="number"
                  step="10"
                  value={formData.gas_adc_critical}
                  onChange={(e) => handleChange('gas_adc_critical', parseInt(e.target.value, 10))}
                  className="w-full bg-industrial-900 border border-industrial-700 rounded px-3 py-1.5 text-rose-400 font-bold focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>
            </div>

            {/* Telemetry Timing & Cooldown */}
            <div className="p-4 rounded-lg bg-industrial-950 border border-industrial-800/80 space-y-3">
              <span className="text-white font-bold block text-sm">Timing & State Management</span>
              
              <div>
                <label className="block text-slate-400 mb-1">Stale Data Timeout (sec)</label>
                <input
                  type="number"
                  value={formData.stale_timeout_sec}
                  onChange={(e) => handleChange('stale_timeout_sec', parseInt(e.target.value, 10))}
                  className="w-full bg-industrial-900 border border-industrial-700 rounded px-3 py-1.5 text-white font-bold focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Alert Anti-Flapping Cooldown (sec)</label>
                <input
                  type="number"
                  value={formData.alert_cooldown_sec}
                  onChange={(e) => handleChange('alert_cooldown_sec', parseInt(e.target.value, 10))}
                  className="w-full bg-industrial-900 border border-industrial-700 rounded px-3 py-1.5 text-white font-bold focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>
            </div>

          </div>
        </div>

        {/* Buttons Bar */}
        <div className="flex items-center justify-between font-mono text-xs">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3 py-2 rounded bg-industrial-800 hover:bg-industrial-700 text-slate-300 border border-industrial-700 flex items-center space-x-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Factory Defaults</span>
          </button>

          <div className="flex items-center space-x-3">
            {savedSuccess && (
              <span className="text-emerald-400 flex items-center space-x-1">
                <Check className="w-4 h-4" />
                <span>Configuration saved successfully!</span>
              </span>
            )}

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold flex items-center space-x-2 shadow-lg shadow-cyan-500/10"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
            </button>
          </div>
        </div>

      </form>

    </div>
  );
};
