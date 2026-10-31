import React, { useState, useEffect, useRef } from 'react';
import { 
  NavigationTab, 
  DeviceStatusSummary, 
  ReadingRecord, 
  ThresholdConfig, 
  MaintenanceRecord 
} from './types/index.js';
import { ApiService, WebSocketClient } from './services/api.js';
import { Navbar } from './components/Navbar.js';
import { OverviewPage } from './pages/OverviewPage.js';
import { LivePage } from './pages/LivePage.js';
import { ChartsPage } from './pages/ChartsPage.js';
import { HealthPage } from './pages/HealthPage.js';
import { HistoryPage } from './pages/HistoryPage.js';
import { AlertsPage } from './pages/AlertsPage.js';
import { MaintenancePage } from './pages/MaintenancePage.js';
import { SettingsPage } from './pages/SettingsPage.js';

export function App() {
  const [activeTab, setActiveTab] = useState<NavigationTab>('overview');
  const [deviceId] = useState('SensorSphere-ESP32-01');
  const [summary, setSummary] = useState<DeviceStatusSummary | null>(null);
  const [thresholds, setThresholds] = useState<ThresholdConfig | null>(null);
  const [recentReadings, setRecentReadings] = useState<ReadingRecord[]>([]);
  const [recommendations, setRecommendations] = useState<MaintenanceRecord[]>([]);
  const [wsConnected, setWsConnected] = useState(false);

  const wsClientRef = useRef<WebSocketClient | null>(null);

  // Initial Data Fetch
  const loadInitialData = async () => {
    try {
      const sum = await ApiService.getLatestSummary(deviceId);
      setSummary(sum);

      const settings = await ApiService.getSettings(deviceId);
      setThresholds(settings.thresholds);

      const recs = await ApiService.getRecommendations(deviceId);
      setRecommendations(recs);

      const history = await ApiService.getHistory({ deviceId, limit: 30 });
      setRecentReadings(history.readings || []);
    } catch (err) {
      console.warn('Initial data load notice (backend might be starting):', err);
    }
  };

  useEffect(() => {
    loadInitialData();

    // Establish WebSocket telemetry stream
    const ws = new WebSocketClient((connected) => {
      setWsConnected(connected);
    });
    wsClientRef.current = ws;

    const unsubscribe = ws.subscribe((event) => {
      if (event.type === 'SNAPSHOT') {
        setSummary(event.payload);
      } else if (event.type === 'NEW_READING') {
        const { reading, summary: newSummary } = event.payload;
        setSummary(newSummary);
        setRecentReadings((prev) => {
          const updated = [...prev, reading];
          return updated.slice(-60); // Keep last 60 in memory
        });
      } else if (event.type === 'SETTINGS_UPDATED') {
        setThresholds(event.payload.thresholds);
      }
    });

    // Fallback polling every 5s if WebSocket is reconnecting
    const interval = setInterval(() => {
      if (!ws.getIsConnected()) {
        loadInitialData();
      }
    }, 5000);

    return () => {
      clearInterval(interval);
      unsubscribe();
      ws.destroy();
    };
  }, [deviceId]);

  return (
    <div className="min-h-screen bg-industrial-950 text-slate-100 flex flex-col font-sans selection:bg-cyan-500/30 selection:text-cyan-200">
      
      {/* Navbar with brand, status, and navigation tabs */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        summary={summary}
        wsConnected={wsConnected}
        onRefresh={loadInitialData}
      />

      {/* Main Page Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'overview' && (
          <OverviewPage
            summary={summary}
            thresholds={thresholds}
            recommendations={recommendations}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'live' && (
          <LivePage
            summary={summary}
            latestReading={summary?.latest_reading ?? null}
            recentReadings={recentReadings}
            wsConnected={wsConnected}
          />
        )}

        {activeTab === 'charts' && (
          <ChartsPage
            deviceId={deviceId}
            thresholds={thresholds}
          />
        )}

        {activeTab === 'health' && (
          <HealthPage
            summary={summary}
            thresholds={thresholds}
          />
        )}

        {activeTab === 'alerts' && (
          <AlertsPage
            deviceId={deviceId}
          />
        )}

        {activeTab === 'maintenance' && (
          <MaintenancePage
            deviceId={deviceId}
          />
        )}

        {activeTab === 'history' && (
          <HistoryPage
            deviceId={deviceId}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsPage
            deviceId={deviceId}
            initialThresholds={thresholds}
            onThresholdsUpdated={(newThresh) => setThresholds(newThresh)}
          />
        )}
      </main>

      {/* Industrial Footer */}
      <footer className="border-t border-industrial-800/80 bg-industrial-900/60 py-4 font-mono text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
            <span>SensorSphere Edge Telemetry & Predictive Maintenance v1.0.0</span>
          </div>
          <div>
            <span>Hardware: ESP32 DevKit (DHT11, MQ, MPU-6500) · Pin Compatible</span>
          </div>
        </div>
      </footer>

    </div>
  );
}

export default App;
