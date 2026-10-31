import React, { useState, useEffect } from 'react';
import { MaintenanceRecord } from '../types/index.js';
import { ApiService } from '../services/api.js';
import { 
  Wrench, 
  CheckCircle, 
  AlertTriangle, 
  TrendingUp, 
  Activity, 
  Cpu, 
  Check, 
  Layers, 
  Clock, 
  ExternalLink,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

interface MaintenancePageProps {
  deviceId: string;
}

export const MaintenancePage: React.FC<MaintenancePageProps> = ({ deviceId }) => {
  const [recommendations, setRecommendations] = useState<MaintenanceRecord[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchRecommendations = async () => {
    setLoading(true);
    try {
      const data = await ApiService.getRecommendations(deviceId);
      setRecommendations(data || []);
    } catch (err) {
      console.error('Failed to load maintenance recommendations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecommendations();
  }, [deviceId]);

  const handleResolve = async (id: number) => {
    try {
      await ApiService.resolveRecommendation(id);
      fetchRecommendations();
    } catch (err) {
      console.error('Failed to resolve recommendation:', err);
    }
  };

  const getCategoryIcon = (cat: string) => {
    switch (cat) {
      case 'THERMAL_DRIFT':
        return <TrendingUp className="w-5 h-5 text-cyan-400" />;
      case 'VIBRATION_FATIGUE':
        return <Activity className="w-5 h-5 text-rose-400" />;
      case 'INTERMITTENT_WIRING':
        return <Cpu className="w-5 h-5 text-yellow-400" />;
      default:
        return <Wrench className="w-5 h-5 text-blue-400" />;
    }
  };

  return (
    <div className="space-y-6">

      {/* Header Info */}
      <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-cyan-400 mb-1">
              <Wrench className="w-5 h-5" />
              <span className="text-xs font-mono font-bold uppercase tracking-wider">Predictive Maintenance & Diagnostics</span>
            </div>
            <h2 className="text-xl font-bold font-mono text-white">Machine Health Degradation Patterns</h2>
            <p className="text-xs font-mono text-slate-400 mt-1 max-w-2xl">
              Continuous multi-sample statistical trend evaluation detecting thermal accumulation, bearing wear impulse density, volatile gas baseline drift, and bus dropouts.
            </p>
          </div>

          <div className="flex items-center space-x-3 text-xs font-mono">
            <span className="px-3 py-1.5 rounded-lg bg-industrial-950 border border-industrial-800 text-slate-300">
              Active Diagnostics: <strong className="text-cyan-400">{recommendations.length}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Recommendations List */}
      <div className="space-y-4">
        {recommendations.length === 0 ? (
          <div className="bg-industrial-900 border border-industrial-800 rounded-xl p-12 text-center font-mono">
            <CheckCircle className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-white mb-1">No Machinery Degradation Detected</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Thermal trends, mechanical vibration impulses, and instrumentation bus connectivity remain within steady nominal parameters over recent operating windows.
            </p>
          </div>
        ) : (
          recommendations.map((rec) => {
            const isExpanded = expandedId === rec.id;
            let evidence: any = null;
            try {
              evidence = rec.evidence_json ? JSON.parse(rec.evidence_json) : null;
            } catch (e) {}

            return (
              <div 
                key={rec.id}
                className="bg-industrial-900 border border-industrial-800 rounded-xl overflow-hidden shadow-lg transition-all"
              >
                {/* Header row */}
                <div className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-start space-x-3">
                    <div className="p-2.5 rounded-lg bg-industrial-950 border border-industrial-800 flex-shrink-0 mt-0.5">
                      {getCategoryIcon(rec.category)}
                    </div>
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-sm font-bold font-mono text-white">{rec.title}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase border ${
                          rec.severity === 'HIGH' || rec.severity === 'CRITICAL'
                            ? 'bg-rose-500/15 text-rose-400 border-rose-500/40'
                            : 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                        }`}>
                          {rec.severity} SEVERITY
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1 font-mono leading-relaxed">{rec.explanation}</p>
                    </div>
                  </div>

                  {/* Actions & Expand Toggle */}
                  <div className="flex items-center space-x-2 font-mono text-xs flex-shrink-0 self-end sm:self-center">
                    <button
                      onClick={() => handleResolve(rec.id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1"
                      title="Mark maintenance inspection complete"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Resolve</span>
                    </button>

                    <button
                      onClick={() => setExpandedId(isExpanded ? null : rec.id)}
                      className="px-3 py-1.5 rounded-lg bg-industrial-800 hover:bg-industrial-700 text-slate-300 border border-industrial-700 flex items-center space-x-1"
                    >
                      <span>Evidence</span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {/* Recommended Action Pill */}
                <div className="px-5 pb-4">
                  <div className="p-3 rounded-lg bg-cyan-950/20 border border-cyan-800/40 text-xs font-mono text-cyan-200">
                    <strong className="text-cyan-400 uppercase tracking-wider block mb-1">Engineering Action:</strong>
                    {rec.recommended_action}
                  </div>
                </div>

                {/* Evidence Drawer */}
                {isExpanded && evidence && (
                  <div className="px-5 py-4 bg-industrial-950/80 border-t border-industrial-800 font-mono text-xs space-y-2">
                    <span className="text-slate-400 font-bold block uppercase tracking-wider text-[11px]">
                      Supporting Telemetry Metrics & Detection Method:
                    </span>
                    <pre className="p-3 rounded bg-industrial-950 border border-industrial-800 text-slate-300 overflow-x-auto text-[11px] leading-relaxed">
                      {JSON.stringify(evidence, null, 2)}
                    </pre>
                  </div>
                )}

              </div>
            );
          })
        )}
      </div>

    </div>
  );
};
