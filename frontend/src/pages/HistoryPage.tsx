import React, { useState, useEffect } from 'react';
import { ReadingRecord } from '../types/index.js';
import { ApiService } from '../services/api.js';
import { 
  Database, 
  Download, 
  Search, 
  RefreshCw, 
  Calendar,
  Layers,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

interface HistoryPageProps {
  deviceId: string;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ deviceId }) => {
  const [readings, setReadings] = useState<ReadingRecord[]>([]);
  const [range, setRange] = useState('24h');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const data = await ApiService.getHistory({
        deviceId,
        range,
        source: sourceFilter,
        limit: 1000,
      });
      setReadings(data.readings || []);
      setPage(1);
    } catch (err) {
      console.error('Failed to load history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [range, sourceFilter, deviceId]);

  const handleExportCSV = () => {
    const url = ApiService.getCsvExportUrl(deviceId, range);
    window.open(url, '_blank');
  };

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(readings.length / pageSize));
  const pagedReadings = readings.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">

      {/* Filter and Export Toolbar */}
      <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 font-mono text-xs">
        
        {/* Range and Source */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center space-x-1">
            <span className="text-slate-400">RANGE:</span>
            <select
              value={range}
              onChange={(e) => setRange(e.target.value)}
              className="bg-industrial-850 text-slate-200 border border-industrial-700 rounded px-2.5 py-1 focus:outline-none focus:border-cyan-500"
            >
              <option value="15m">Last 15 Minutes</option>
              <option value="1h">Last 1 Hour</option>
              <option value="24h">Last 24 Hours</option>
              <option value="7d">Last 7 Days</option>
            </select>
          </div>

          <div className="flex items-center space-x-1">
            <span className="text-slate-400">SOURCE:</span>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="bg-industrial-850 text-slate-200 border border-industrial-700 rounded px-2.5 py-1 focus:outline-none focus:border-cyan-500"
            >
              <option value="all">All Sources</option>
              <option value="hardware">Hardware Only</option>
              <option value="simulation">Simulation Only</option>
            </select>
          </div>
        </div>

        {/* Refresh & CSV Export */}
        <div className="flex items-center space-x-2">
          <span className="text-slate-400 mr-2">
            Total records: <strong className="text-white">{readings.length}</strong>
          </span>

          <button
            onClick={fetchHistory}
            disabled={loading}
            className="p-1.5 rounded-lg bg-industrial-800 hover:bg-industrial-700 text-slate-300 border border-industrial-700 flex items-center space-x-1"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold flex items-center space-x-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>EXPORT CSV</span>
          </button>
        </div>

      </div>

      {/* Records Table */}
      <div className="bg-industrial-900 border border-industrial-800 rounded-xl overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-industrial-950 text-slate-400 border-b border-industrial-800">
              <tr>
                <th className="py-3 px-4">ID / Seq</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-4">Temp (°C)</th>
                <th className="py-3 px-4">Humidity (%)</th>
                <th className="py-3 px-4">Gas ADC</th>
                <th className="py-3 px-4">Gas PPM</th>
                <th className="py-3 px-4">Vibration (mg)</th>
                <th className="py-3 px-4">Accel (X, Y, Z)</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Health</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-industrial-800/60">
              {pagedReadings.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-500">
                    No historical records found for this query filter.
                  </td>
                </tr>
              ) : (
                pagedReadings.map((r) => (
                  <tr key={r.id} className="hover:bg-industrial-850/50 transition-colors">
                    <td className="py-2.5 px-4 text-slate-400">
                      #{r.id} <span className="text-slate-600">({r.sequence_num})</span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-300 whitespace-nowrap">
                      {new Date(r.timestamp).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] uppercase font-bold border ${
                        r.source === 'simulation'
                          ? 'bg-purple-500/10 text-purple-400 border-purple-500/30'
                          : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      }`}>
                        {r.source}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-200">
                      {r.dht_available && r.temperature_c !== null ? `${r.temperature_c.toFixed(1)}` : <span className="text-yellow-400 font-bold">FAULT</span>}
                    </td>
                    <td className="py-2.5 px-4 text-slate-200">
                      {r.dht_available && r.humidity_percent !== null ? `${r.humidity_percent.toFixed(1)}` : <span className="text-yellow-400 font-bold">FAULT</span>}
                    </td>
                    <td className="py-2.5 px-4 text-slate-200">
                      {r.gas_available && r.gas_adc !== null ? r.gas_adc : <span className="text-yellow-400 font-bold">FAULT</span>}
                    </td>
                    <td className="py-2.5 px-4 text-slate-400">
                      {r.gas_ppm !== null ? `~${r.gas_ppm.toFixed(1)}` : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-slate-200">
                      {r.mpu_available && r.vibration_mg !== null ? `${r.vibration_mg.toFixed(1)}` : <span className="text-yellow-400 font-bold">FAULT</span>}
                    </td>
                    <td className="py-2.5 px-4 text-slate-400 whitespace-nowrap">
                      {r.mpu_available && r.accel_x !== null ? `${r.accel_x}, ${r.accel_y}, ${r.accel_z}` : '—'}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                        r.machine_status === 'CRITICAL' ? 'bg-rose-500/20 text-rose-400 border-rose-500/40' :
                        r.machine_status === 'WARNING' ? 'bg-amber-500/20 text-amber-400 border-amber-500/40' :
                        r.machine_status === 'SENSOR_FAULT' ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/40' :
                        'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      }`}>
                        {r.machine_status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-cyan-400 font-bold">
                      {r.health_score}%
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="px-5 py-3 border-t border-industrial-800 bg-industrial-950/60 flex items-center justify-between font-mono text-xs">
          <span className="text-slate-400">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="p-1 rounded bg-industrial-800 hover:bg-industrial-700 disabled:opacity-40 text-slate-300"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              className="p-1 rounded bg-industrial-800 hover:bg-industrial-700 disabled:opacity-40 text-slate-300"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

      </div>

    </div>
  );
};
