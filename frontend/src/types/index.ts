export interface ReadingRecord {
  id: number;
  device_id: string;
  sequence_num: number;
  timestamp: string;
  received_at?: string;
  source: 'hardware' | 'simulation';
  temperature_c: number | null;
  humidity_percent: number | null;
  dht_available: boolean;
  gas_adc: number | null;
  gas_ppm: number | null;
  gas_available: boolean;
  accel_x: number | null;
  accel_y: number | null;
  accel_z: number | null;
  vibration_mg: number | null;
  mpu_available: boolean;
  machine_status: 'NORMAL' | 'WARNING' | 'CRITICAL' | 'SENSOR_FAULT' | 'OFFLINE';
  health_score: number;
  rssi?: number | null;
  ip_address?: string | null;
}

export interface AlertRecord {
  id: number;
  device_id: string;
  reading_id?: number | null;
  timestamp: string;
  sensor: string;
  severity: 'WARNING' | 'CRITICAL' | 'FAULT';
  observed_value: string;
  threshold_value: string;
  message: string;
  recommended_action: string;
  status: 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED';
  acknowledged_at?: string | null;
  resolved_at?: string | null;
  resolution_notes?: string | null;
}

export interface MaintenanceRecord {
  id: number;
  device_id: string;
  created_at: string;
  category: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  title: string;
  explanation: string;
  recommended_action: string;
  evidence_json: string;
  is_active: boolean;
  resolved_at?: string | null;
}

export interface ThresholdConfig {
  temp_warning: number;
  temp_critical: number;
  humidity_warning_min: number;
  humidity_warning_max: number;
  gas_adc_warning: number;
  gas_adc_critical: number;
  vibration_warning: number;
  vibration_critical: number;
  stale_timeout_sec: number;
  alert_cooldown_sec: number;
  consecutive_samples_required: number;
}

export interface AssessmentResult {
  machine_status: 'NORMAL' | 'WARNING' | 'CRITICAL' | 'SENSOR_FAULT';
  operating_state: string;
  health_score: number;
  highest_severity: 'NORMAL' | 'WARNING' | 'CRITICAL' | 'FAULT';
  primary_reason: string;
  contributing_causes: string[];
  recommended_actions: string[];
  triggering_sensors: Array<{
    sensor: string;
    observed: number | string | null;
    threshold: number | string;
    severity: 'WARNING' | 'CRITICAL' | 'FAULT';
    unit: string;
  }>;
  disclaimer: string;
}

export interface DeviceStatusSummary {
  device_id: string;
  name: string;
  connection_status: 'CONNECTED' | 'STALE' | 'DISCONNECTED';
  machine_status: string;
  operating_state: string;
  health_score: number;
  last_seen: string | null;
  seconds_since_last_seen: number | null;
  total_readings: number;
  active_alerts_count: number;
  comm_failures_count: number;
  latest_reading: ReadingRecord | null;
  previous_reading: ReadingRecord | null;
  trends: {
    temperature: { direction: 'UP' | 'DOWN' | 'STABLE'; delta: number };
    humidity: { direction: 'UP' | 'DOWN' | 'STABLE'; delta: number };
    gas: { direction: 'UP' | 'DOWN' | 'STABLE'; delta: number };
    vibration: { direction: 'UP' | 'DOWN' | 'STABLE'; delta: number };
  };
  sparklines: {
    temperature: number[];
    humidity: number[];
    gas: number[];
    vibration: number[];
  };
  health_assessment: AssessmentResult | null;
}

export type NavigationTab = 
  | 'overview'
  | 'live'
  | 'charts'
  | 'health'
  | 'history'
  | 'alerts'
  | 'maintenance'
  | 'settings';
