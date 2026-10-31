import React, { useState } from 'react';
import { 
  NavigationTab, 
  DeviceStatusSummary 
} from '../types/index.js';
import { 
  Activity, 
  BarChart2, 
  Radio, 
  ShieldCheck, 
  AlertTriangle, 
  Wrench, 
  Settings, 
  Database,
  Wifi, 
  WifiOff,
  Play,
  Square,
  Cpu
} from 'lucide-react';
import { ApiService } from '../services/api.js';

interface NavbarProps {
  activeTab: NavigationTab;
  setActiveTab: (tab: NavigationTab) => void;
  summary: DeviceStatusSummary | null;
  wsConnected: boolean;
  onRefresh?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  summary,
  wsConnected,
}) => {
  const [simRunning, setSimRunning] = useState(false);
  const [simScenario, setSimScenario] = useState('normal');

  const navItems: Array<{ id: NavigationTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'overview', label: 'Overview', icon: <Activity className="w-4 h-4" /> },
    { id: 'live', label: 'Live Telemetry', icon: <Radio className="w-4 h-4" /> },
    { id: 'charts', label: 'Analysis', icon: <BarChart2 className="w-4 h-4" /> },
    { id: 'health', label: 'Machinery Health', icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'alerts', label: 'Alerts', icon: <AlertTriangle className="w-4 h-4" />, badge: summary?.active_alerts_count },
    { id: 'maintenance', label: 'Maintenance', icon: <Wrench className="w-4 h-4" /> },
    { id: 'history', label: 'Records', icon: <Database className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const handleSimToggle = async () => {
    try {
      const nextAction = simRunning ? 'stop' : 'start';
      await ApiService.controlSimulation(nextAction, simScenario);
      setSimRunning(!simRunning);
    } catch (e) {
      console.error('Failed to toggle simulation:', e);
    }
  };

  const handleScenarioChange = async (newScenario: string) => {
    setSimScenario(newScenario);
    if (simRunning) {
      await ApiService.controlSimulation('start', newScenario);
    }
  };

  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'NORMAL':
        return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
      case 'WARNING':
        return 'text-amber-400 bg-amber-500/10 border-amber-500/30';
      case 'CRITICAL':
        return 'text-rose-400 bg-rose-500/10 border-rose-500/30 animate-pulse';
      case 'SENSOR_FAULT':
        return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30';
      default:
        return 'text-slate-400 bg-slate-800/40 border-slate-700';
    }
  };

  return (
    <header className="bg-industrial-900 border-b border-industrial-800 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Logo & Brand */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Cpu className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-lg text-white tracking-wider font-mono">SENSOR<span className="text-cyan-400">SPHERE</span></span>
                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-industrial-800 text-slate-300 border border-industrial-700">ESP32 IoT</span>
              </div>
              <div className="text-xs text-slate-400 font-mono flex items-center space-x-2">
                <span>{summary?.name || 'Unit 01'}</span>
                <span>•</span>
                <span className="text-slate-500">{summary?.device_id || 'ESP32'}</span>
              </div>
            </div>
          </div>

          {/* Machine Condition Status & Hardware Link */}
          <div className="hidden lg:flex items-center space-x-4">
            {/* Status Pill */}
            <div className={`px-3 py-1 rounded-full border text-xs font-mono font-medium flex items-center space-x-2 ${getStatusColor(summary?.machine_status)}`}>
              <span className="w-2 h-2 rounded-full bg-current" />
              <span>{summary?.machine_status || 'INITIALIZING'}</span>
              {summary?.health_score !== undefined && (
                <span className="text-[11px] opacity-75">({summary.health_score}%)</span>
              )}
            </div>

            {/* ESP32 Connection Badge */}
            <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-industrial-850 border border-industrial-700/60 text-xs font-mono">
              {summary?.connection_status === 'CONNECTED' ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">ESP32 ONLINE</span>
                </>
              ) : summary?.connection_status === 'STALE' ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-amber-400">STALE ({summary.seconds_since_last_seen}s)</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-slate-500" />
                  <span className="text-slate-400">HARDWARE OFFLINE</span>
                </>
              )}
            </div>

            {/* Simulation Feeder Controls */}
            <div className="flex items-center space-x-2 bg-industrial-950/80 p-1 rounded-lg border border-industrial-700/60 text-xs">
              <span className="text-[11px] font-mono text-slate-400 px-1">SIM FEEDER:</span>
              <select 
                value={simScenario} 
                onChange={(e) => handleScenarioChange(e.target.value)}
                className="bg-industrial-850 text-slate-200 border border-industrial-700 rounded px-2 py-0.5 text-xs focus:outline-none focus:border-cyan-500 font-mono"
              >
                <option value="normal">Scenario: Normal</option>
                <option value="overheat">Scenario: Overheat (&gt;35°C)</option>
                <option value="bearing_failure">Scenario: Vibration Shock (&gt;500mg)</option>
                <option value="gas_leak">Scenario: Gas Accumulation (&gt;800 ADC)</option>
                <option value="sensor_fault">Scenario: Sensor Dropout (Fault)</option>
              </select>
              <button
                onClick={handleSimToggle}
                className={`px-2 py-1 rounded text-xs font-mono font-medium flex items-center space-x-1 transition-colors ${
                  simRunning 
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30' 
                    : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-500/30'
                }`}
                title={simRunning ? "Stop Simulated Feeder" : "Start Simulated Telemetry Feeder"}
              >
                {simRunning ? (
                  <>
                    <Square className="w-3 h-3 fill-current" />
                    <span>STOP</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 fill-current" />
                    <span>FEED</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* WS Status Dot */}
          <div className="flex items-center space-x-2">
            <div className="flex items-center space-x-1.5 text-xs font-mono text-slate-400">
              <span className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-emerald-400 shadow-sm shadow-emerald-400' : 'bg-rose-500 animate-ping'}`} />
              <span className="hidden sm:inline">{wsConnected ? 'LIVE WS' : 'CONNECTING...'}</span>
            </div>
          </div>

        </div>

        {/* Navigation Tabs Bar */}
        <div className="flex space-x-1 overflow-x-auto py-2 scrollbar-none border-t border-industrial-800/60">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center space-x-2 px-3 py-1.5 rounded-md text-xs font-medium font-mono whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-industrial-800/50'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-rose-500 text-white font-bold">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

      </div>
    </header>
  );
};
