import { 
  DeviceStatusSummary, 
  ReadingRecord, 
  AlertRecord, 
  MaintenanceRecord, 
  ThresholdConfig 
} from '../types/index.js';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3001/api';
const WS_BASE = import.meta.env.VITE_WS_BASE || 'ws://localhost:3001/ws';
const API_KEY = import.meta.env.VITE_API_KEY || 'sensorsphere_secret_key_dev';

export class ApiService {
  public static async getLatestSummary(deviceId = 'SensorSphere-ESP32-01'): Promise<DeviceStatusSummary> {
    const res = await fetch(`${API_BASE}/readings/latest?deviceId=${encodeURIComponent(deviceId)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch latest summary`);
    return res.json();
  }

  public static async getHistory(options: {
    deviceId?: string;
    range?: string;
    source?: string;
    since?: string;
    until?: string;
    limit?: number;
  }): Promise<{ count: number; readings: ReadingRecord[] }> {
    const params = new URLSearchParams();
    if (options.deviceId) params.append('deviceId', options.deviceId);
    if (options.range) params.append('range', options.range);
    if (options.source) params.append('source', options.source);
    if (options.since) params.append('since', options.since);
    if (options.until) params.append('until', options.until);
    if (options.limit) params.append('limit', String(options.limit));

    const res = await fetch(`${API_BASE}/readings/history?${params.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch historical telemetry`);
    return res.json();
  }

  public static async getAlerts(options?: {
    deviceId?: string;
    status?: string;
    severity?: string;
  }): Promise<{ count: number; alerts: AlertRecord[] }> {
    const params = new URLSearchParams();
    if (options?.deviceId) params.append('deviceId', options.deviceId);
    if (options?.status) params.append('status', options.status);
    if (options?.severity) params.append('severity', options.severity);

    const res = await fetch(`${API_BASE}/alerts?${params.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch alerts`);
    return res.json();
  }

  public static async updateAlertStatus(
    id: number, 
    status: 'ACKNOWLEDGED' | 'RESOLVED', 
    notes?: string
  ): Promise<boolean> {
    const res = await fetch(`${API_BASE}/alerts/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, resolution_notes: notes }),
    });
    return res.ok;
  }

  public static async getRecommendations(deviceId = 'SensorSphere-ESP32-01'): Promise<MaintenanceRecord[]> {
    const res = await fetch(`${API_BASE}/recommendations?deviceId=${encodeURIComponent(deviceId)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch recommendations`);
    const data = await res.json();
    return data.recommendations || [];
  }

  public static async resolveRecommendation(id: number): Promise<boolean> {
    const res = await fetch(`${API_BASE}/recommendations/${id}/resolve`, {
      method: 'PATCH',
    });
    return res.ok;
  }

  public static async getSettings(deviceId = 'SensorSphere-ESP32-01'): Promise<{
    device_id: string;
    thresholds: ThresholdConfig;
    api_key_configured: boolean;
  }> {
    const res = await fetch(`${API_BASE}/settings?deviceId=${encodeURIComponent(deviceId)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch settings`);
    return res.json();
  }

  public static async updateSettings(deviceId: string, thresholds: Partial<ThresholdConfig>): Promise<boolean> {
    const res = await fetch(`${API_BASE}/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': API_KEY,
      },
      body: JSON.stringify({ device_id: deviceId, thresholds }),
    });
    return res.ok;
  }

  public static getCsvExportUrl(deviceId = 'SensorSphere-ESP32-01', range = '24h'): string {
    return `${API_BASE}/export/csv?deviceId=${encodeURIComponent(deviceId)}&range=${range}`;
  }

  public static async controlSimulation(action: 'start' | 'stop', scenario = 'normal'): Promise<any> {
    const res = await fetch(`${API_BASE}/simulation/control`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, scenario }),
    });
    return res.json();
  }
}

// WebSocket Live Stream Client
type WSListener = (event: { type: string; payload: any; timestamp: string }) => void;

export class WebSocketClient {
  private ws: WebSocket | null = null;
  private listeners: Set<WSListener> = new Set();
  private reconnectTimer: any = null;
  private isConnected = false;
  private onConnectionChange?: (connected: boolean) => void;

  constructor(onConnectionChange?: (connected: boolean) => void) {
    this.onConnectionChange = onConnectionChange;
    this.connect();
  }

  public connect() {
    if (this.ws) {
      try { this.ws.close(); } catch(e) {}
    }

    try {
      this.ws = new WebSocket(WS_BASE);

      this.ws.onopen = () => {
        this.isConnected = true;
        this.onConnectionChange?.(true);
        if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          for (const listener of this.listeners) {
            listener(data);
          }
        } catch (err) {
          console.error('[WS Client] Failed to parse frame:', err);
        }
      };

      this.ws.onclose = () => {
        this.isConnected = false;
        this.onConnectionChange?.(false);
        this.scheduleReconnect();
      };

      this.ws.onerror = (err) => {
        this.isConnected = false;
        this.onConnectionChange?.(false);
      };
    } catch (err) {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, 3000);
  }

  public subscribe(listener: WSListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getIsConnected(): boolean {
    return this.isConnected;
  }

  public destroy() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.ws) this.ws.close();
    this.listeners.clear();
  }
}
