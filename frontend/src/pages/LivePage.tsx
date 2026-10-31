import React, { useState, useEffect } from 'react';
import { 
  DeviceStatusSummary, 
  ReadingRecord 
} from '../types/index.js';
import { 
  Radio, 
  Pause, 
  Play, 
  Wifi, 
  WifiOff, 
  Clock, 
  Cpu, 
  Gauge, 
  AlertTriangle,
  RefreshCw
} from 'lucide-react';

interface LivePageProps {
  summary: DeviceStatusSummary | null;
  latestReading: ReadingRecord | null;
  recentReadings: ReadingRecord[];
  wsConnected: boolean;
}

export const LivePage: React.FC<LivePageProps> = ({
  summary,
  latestReading,
  recentReadings,
  wsConnected,
}) => {
  const [isPaused, setIsPaused] = useState(false);
  const [frozenReadings, setFrozenReadings] = useState<ReadingRecord[]>([]);

  // When not paused, sync frozenReadings with recentReadings
  useEffect(() => {
    if (!isPaused) {
      setFrozenReadings(recentReadings);
    }
  }, [recentReadings, isPaused]);

  const displayList = isPaused ? frozenReadings : recentReadings;

  const togglePause = () => {
    if (!isPaused) {
      setFrozenReadings([...recentReadings]);
    }
    setIsPaused(!isPaused);
  };

  const isDisconnected = summary?.connection_status === 'DISCONNECTED';
  const isStale = summary?.connection_status === 'STALE';

  return (
    <div className="space-y-6">

      {/* Disconnection or Stale Warning Banner */}
      {isDisconnected && (
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-4 flex items-center space-x-3 text-rose-300">
          <WifiOff className="w-6 h-6 flex-shrink-0" />
          <div className="text-xs font-mono">
            <strong className="font-bold text-sm block">ESP32 Hardware Disconnected</strong>
            No telemetry received for over 60 seconds. Showing last recorded state from persistent database storage. Check USB serial cable, 3.3V power, or local WiFi network status.
          </div>
        </div>
      )}

      {isStale && !isDisconnected && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex items-center space-x-3 text-amber-300">
          <AlertTriangle className="w-6 h-6 flex-shrink-0" />
          <div className="text-xs font-mono">
            <strong className="font-bold text-sm block">Telemetry Stale ({summary?.seconds_since_last_seen}s)</strong>
            Expected 2000ms sample interval exceeded. Possible network packet loss or sensor bus delay on ESP32.
          </div>
        </div>
      )}

      {/* Live Stream Telemetry Header Controls */}
      <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <Radio className={`w-5 h-5 ${wsConnected ? 'text-cyan-400 animate-pulse' : 'text-slate-500'}`} />
            <h2 className="text-lg font-bold text-white font-mono">LIVE TELEMETRY STREAM</h2>
            {isPaused && (
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                VIEW PAUSED
              </span>
            )}
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Receiving telemetry via WebSocket from ESP32 edge firmware ({summary?.device_id || 'ESP32'}). Data collection continues in background even while view is paused.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center space-x-3">
          <button
            onClick={togglePause}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium flex items-center space-x-1.5 transition-colors border ${
              isPaused
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30'
                : 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
            }`}
          >
            {isPaused ? (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>RESUME FEED</span>
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" />
                <span>PAUSE FEED</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Sensor Freshness & Hardware Instrumentation Gauges */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        
        {/* DHT11 Freshness */}
        <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-4 flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[11px] font-mono text-slate-400 uppercase">DHT11 Temp/Hum</span>
            <div className="text-sm font-bold font-mono text-white flex items-center space-x-2">
              <span className={`w-2 h-2 rounded-full ${latestReading?.dht_available ? 'bg-emerald-400' : 'bg-rose-500'}`} />
              <span>{latestReading?.dht_available ? 'BUS READY (GPIO 4)' : 'BUS FAULT'}</span>
            </div>
          </div>
          <div className="text-right font-mono text-xs text-slate-400">
            <div>{latestReading?.temperature_c !== null ? `${latestReading?.temperature_c?.toFixed(1)} °C` : 'N/A'}</div>
            <div>{latestReading?.humidity_percent !== null ? `${latestReading?.humidity_percent?.toFixed(1)} %` : 'N/A'}</div>
          </div>
        </div>

        {/* MQ Gas Freshness */}
        <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-4 flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[11px] font-mono text-slate-400 uppercase">MQ Gas ADC</span>
            <div className="text-sm font-bold font-mono text-white flex items-center space-x-2">
              <span className={`w-2 h-2 rounded-full ${latestReading?.gas_available ? 'bg-emerald-400' : 'bg-rose-500'}`} />
              <span>{latestReading?.gas_available ? 'ADC READY (GPIO 34)' : 'UNAVAILABLE'}</span>
            </div>
          </div>
          <div className="text-right font-mono text-xs text-slate-400">
            <div>{latestReading?.gas_adc !== null ? `${latestReading?.gas_adc} ADC` : 'N/A'}</div>
            <div className="text-slate-500">~{latestReading?.gas_ppm ?? 0} ppm</div>
          </div>
        </div>

        {/* MPU6500 Freshness */}
        <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-4 flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[11px] font-mono text-slate-400 uppercase">MPU6500 I2C</span>
            <div className="text-sm font-bold font-mono text-white flex items-center space-x-2">
              <span className={`w-2 h-2 rounded-full ${latestReading?.mpu_available ? 'bg-emerald-400' : 'bg-rose-500'}`} />
              <span>{latestReading?.mpu_available ? '0x68 ACK (SDA:21/SCL:22)' : 'I2C NACK'}</span>
            </div>
          </div>
          <div className="text-right font-mono text-xs text-slate-400">
            <div>{latestReading?.vibration_mg !== null ? `${latestReading?.vibration_mg?.toFixed(1)} mg` : 'N/A'}</div>
            <div className="text-slate-500">Z: {latestReading?.accel_z ?? 'N/A'}</div>
          </div>
        </div>

      </div>

      {/* Live Stream Table */}
      <div className="bg-industrial-900 border border-industrial-800 rounded-xl overflow-hidden shadow-lg">
        <div className="px-5 py-3 border-b border-industrial-800 flex items-center justify-between bg-industrial-950/60 font-mono text-xs">
          <span className="text-slate-300 font-bold uppercase">Latest Incoming Telemetry Frames ({displayList.length})</span>
          <span className="text-slate-500">Sampling Rate: ~2000 ms</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-industrial-950 text-slate-400 border-b border-industrial-800">
              <tr>
                <th className="py-2.5 px-4">Seq</th>
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-4">Source</th>
                <th className="py-2.5 px-4">Temp (°C)</th>
                <th className="py-2.5 px-4">Humidity (%)</th>
                <th className="py-2.5 px-4">Gas ADC</th>
                <th className="py-2.5 px-4">Vib (mg)</th>
                <th className="py-2.5 px-4">Accel (X, Y, Z)</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-industrial-800/60">
              {displayList.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500 font-mono">
                    Awaiting telemetry frames from ESP32 or simulation...
                  </td>
                </tr>
              ) : (
                displayList.slice(-25).reverse().map((r, i) => (
                  <tr 
                    key={r.id || i}
                    className={`hover:bg-industrial-850/50 transition-colors ${
                      r.machine_status === 'CRITICAL' ? 'bg-rose-500/5' :
                      r.machine_status === 'WARNING' ? 'bg-amber-500/5' :
                      r.machine_status === 'SENSOR_FAULT' ? 'bg-yellow-500/5' : ''
                    }`}
                  >
                    <td className="py-2 px-4 text-slate-400">#{r.sequence_num}</td>
                    <td className="py-2 px-4 text-slate-300 whitespace-nowrap">
                      {new Date(r.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2 px-4">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] uppercase font-bold border ${
                        r.source === 'simulation'
                          ? 'bg-purple-500/10 text-purple-400 border-purple-500/30'
                          : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      }`}>
                        {r.source}
                      </span>
                    </td>
                    <td className="py-2 px-4 text-slate-200">
                      {r.dht_available && r.temperature_c !== null ? `${r.temperature_c.toFixed(1)}` : <span className="text-yellow-400 font-bold">FAULT</span>}
                    </td>
                    <td className="py-2 px-4 text-slate-200">
                      {r.dht_available && r.humidity_percent !== null ? `${r.humidity_percent.toFixed(1)}` : <span className="text-yellow-400 font-bold">FAULT</span>}
                    </td>
                    <td className="py-2 px-4 text-slate-200">
                      {r.gas_available && r.gas_adc !== null ? r.gas_adc : <span className="text-yellow-400 font-bold">FAULT</span>}
                    </td>
                    <td className="py-2 px-4 text-slate-200">
                      {r.mpu_available && r.vibration_mg !== null ? `${r.vibration_mg.toFixed(1)}` : <span className="text-yellow-400 font-bold">FAULT</span>}
                    </td>
                    <td className="py-2 px-4 text-slate-400 whitespace-nowrap">
                      {r.mpu_available && r.accel_x !== null ? `${r.accel_x}, ${r.accel_y}, ${r.accel_z}` : '—'}
                    </td>
                    <td className="py-2 px-4 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                        r.machine_status === 'CRITICAL' ? 'bg-rose-500/20 text-rose-400 border-rose-500/40' :
                        r.machine_status === 'WARNING' ? 'bg-amber-500/20 text-amber-400 border-amber-500/40' :
                        r.machine_status === 'SENSOR_FAULT' ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/40' :
                        'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      }`}>
                        {r.machine_status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};
