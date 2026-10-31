import React, { useState, useEffect } from 'react';
import { AlertRecord } from '../types/index.js';
import { ApiService } from '../services/api.js';
import { 
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  Filter, 
  ShieldAlert, 
  Check, 
  X,
  RefreshCw,
  Bell
} from 'lucide-react';

interface AlertsPageProps {
  deviceId: string;
}

export const AlertsPage: React.FC<AlertsPageProps> = ({ deviceId }) => {
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [resolvingAlertId, setResolvingAlertId] = useState<number | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');

  const fetchAlerts = async () => {
    setLoading(true);
    try {
      const data = await ApiService.getAlerts({
        deviceId,
        status: statusFilter,
        severity: severityFilter,
      });
      setAlerts(data.alerts || []);
    } catch (err) {
      console.error('Failed to load alerts:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, [statusFilter, severityFilter, deviceId]);

  const handleAcknowledge = async (id: number) => {
    try {
      await ApiService.updateAlertStatus(id, 'ACKNOWLEDGED', 'Operator acknowledged via dashboard');
      fetchAlerts();
    } catch (err) {
      console.error('Failed to acknowledge alert:', err);
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvingAlertId) return;

    try {
      await ApiService.updateAlertStatus(
        resolvingAlertId, 
        'RESOLVED', 
        resolutionNotes || 'Condition checked and cleared by operator'
      );
      setResolvingAlertId(null);
      setResolutionNotes('');
      fetchAlerts();
    } catch (err) {
      console.error('Failed to resolve alert:', err);
    }
  };

  const getSeverityBadge = (sev: string) => {
    switch (sev) {
      case 'CRITICAL':
        return 'bg-rose-500/15 text-rose-400 border-rose-500/40 glow-rose';
      case 'WARNING':
        return 'bg-amber-500/15 text-amber-400 border-amber-500/40';
      case 'FAULT':
        return 'bg-yellow-500/15 text-yellow-400 border-yellow-500/40';
      default:
        return 'bg-slate-800 text-slate-400 border-slate-700';
    }
  };

  return (
    <div className="space-y-6">

      {/* Top Controls & Filter Bar */}
      <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        
        {/* Status and Severity Filters */}
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
          <div className="flex items-center space-x-1">
            <span className="text-slate-400">STATUS:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-industrial-850 text-slate-200 border border-industrial-700 rounded px-2.5 py-1 focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">All States</option>
              <option value="ACTIVE">Active Only</option>
              <option value="ACKNOWLEDGED">Acknowledged</option>
              <option value="RESOLVED">Resolved</option>
            </select>
          </div>

          <div className="flex items-center space-x-1">
            <span className="text-slate-400">SEVERITY:</span>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="bg-industrial-850 text-slate-200 border border-industrial-700 rounded px-2.5 py-1 focus:outline-none focus:border-cyan-500"
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="WARNING">Warning</option>
              <option value="FAULT">Sensor Fault</option>
            </select>
          </div>
        </div>

        {/* Counter and Refresh */}
        <div className="flex items-center space-x-3 text-xs font-mono">
          <span className="text-slate-400">
            Found <strong className="text-white">{alerts.length}</strong> alerts
          </span>

          <button
            onClick={fetchAlerts}
            disabled={loading}
            className="p-1.5 rounded-lg bg-industrial-800 hover:bg-industrial-700 text-slate-300 border border-industrial-700 flex items-center space-x-1"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

      </div>

      {/* Alerts Table */}
      <div className="bg-industrial-900 border border-industrial-800 rounded-xl overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-industrial-950 text-slate-400 border-b border-industrial-800">
              <tr>
                <th className="py-3 px-4">Time</th>
                <th className="py-3 px-4">Severity</th>
                <th className="py-3 px-4">Sensor Channel</th>
                <th className="py-3 px-4">Observed vs Threshold</th>
                <th className="py-3 px-4">Message & Action</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-industrial-800/60">
              {alerts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500 font-mono">
                    <CheckCircle className="w-8 h-8 mx-auto mb-2 text-emerald-500/40" />
                    No alerts match the selected criteria. System nominal.
                  </td>
                </tr>
              ) : (
                alerts.map((alert) => (
                  <tr 
                    key={alert.id}
                    className={`hover:bg-industrial-850/50 transition-colors ${
                      alert.status === 'ACTIVE' && alert.severity === 'CRITICAL' ? 'bg-rose-500/5' : ''
                    }`}
                  >
                    <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                      {new Date(alert.timestamp).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase ${getSeverityBadge(alert.severity)}`}>
                        {alert.severity}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-white font-bold whitespace-nowrap">
                      {alert.sensor}
                    </td>

                    <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                      <span className="text-white font-bold">{alert.observed_value}</span>
                      <span className="text-slate-500 text-[11px] block">Limit: {alert.threshold_value}</span>
                    </td>

                    <td className="py-3 px-4 max-w-md">
                      <p className="text-slate-200 mb-1">{alert.message}</p>
                      <p className="text-[11px] text-cyan-400 font-mono">Action: {alert.recommended_action}</p>
                      {alert.resolution_notes && (
                        <p className="text-[10px] text-slate-500 mt-1 italic">Resolution note: {alert.resolution_notes}</p>
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                        alert.status === 'ACTIVE' ? 'bg-rose-500/10 text-rose-400 border-rose-500/30' :
                        alert.status === 'ACKNOWLEDGED' ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' :
                        'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      }`}>
                        {alert.status}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end space-x-1.5">
                        {alert.status === 'ACTIVE' && (
                          <button
                            onClick={() => handleAcknowledge(alert.id)}
                            className="px-2 py-1 rounded bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[11px]"
                            title="Acknowledge alert"
                          >
                            Ack
                          </button>
                        )}
                        {alert.status !== 'RESOLVED' && (
                          <button
                            onClick={() => setResolvingAlertId(alert.id)}
                            className="px-2 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[11px]"
                            title="Resolve alert with note"
                          >
                            Resolve
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Resolve Modal */}
      {resolvingAlertId && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-5 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-industrial-800 pb-3">
              <h3 className="text-sm font-bold font-mono text-white flex items-center space-x-2">
                <Check className="w-4 h-4 text-emerald-400" />
                <span>RESOLVE ALERT #{resolvingAlertId}</span>
              </h3>
              <button 
                onClick={() => setResolvingAlertId(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleResolveSubmit} className="space-y-3 font-mono text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Corrective Action Notes:</label>
                <textarea
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="e.g. Cleaned fan filter, tightened motor mount bolts, verified sensor connection..."
                  className="w-full h-24 bg-industrial-950 border border-industrial-700 rounded-lg p-2.5 text-slate-200 focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResolvingAlertId(null)}
                  className="px-3 py-1.5 rounded bg-industrial-800 hover:bg-industrial-700 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                >
                  Confirm Resolution
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
