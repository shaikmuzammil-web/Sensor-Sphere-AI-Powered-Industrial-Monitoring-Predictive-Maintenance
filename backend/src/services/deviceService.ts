import { db, ReadingRecord } from '../database/index.js';
import { HealthEngine, AssessmentResult } from './healthEngine.js';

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

export class DeviceService {
  public static getDeviceSummary(deviceId: string): DeviceStatusSummary {
    const devices = db.getDevices();
    const dev = devices.find((d) => d.device_id === deviceId) || {
      device_id: deviceId,
      name: 'SensorSphere Unit 01',
    };

    const thresholds = db.getThresholdConfig(deviceId);
    const latest = db.getLatestReading(deviceId);
    const previous = db.getPreviousReading(deviceId);
    const totalReadings = db.getTotalReadingsCount(deviceId);
    const activeAlerts = db.getActiveAlerts(deviceId);
    const commFailures = db.getCommunicationFailureCount(deviceId);
    const recent = db.getRecentReadings(deviceId, 15);

    let connection_status: DeviceStatusSummary['connection_status'] = 'DISCONNECTED';
    let seconds_since_last_seen: number | null = null;
    let last_seen: string | null = null;

    if (latest) {
      last_seen = latest.received_at || latest.timestamp;
      const lastSeenMs = new Date(last_seen).getTime();
      const nowMs = Date.now();
      seconds_since_last_seen = Math.max(0, Math.floor((nowMs - lastSeenMs) / 1000));

      if (seconds_since_last_seen <= thresholds.stale_timeout_sec) {
        connection_status = 'CONNECTED';
      } else if (seconds_since_last_seen <= 60) {
        connection_status = 'STALE';
      } else {
        connection_status = 'DISCONNECTED';
      }
    }

    // Calculate trends between latest and previous reading
    const calcTrend = (curr: number | null, prev: number | null) => {
      if (curr === null || prev === null) return { direction: 'STABLE' as const, delta: 0 };
      const delta = Math.round((curr - prev) * 10) / 10;
      if (delta > 0.3) return { direction: 'UP' as const, delta };
      if (delta < -0.3) return { direction: 'DOWN' as const, delta };
      return { direction: 'STABLE' as const, delta: 0 };
    };

    const trends = {
      temperature: calcTrend(latest?.temperature_c ?? null, previous?.temperature_c ?? null),
      humidity: calcTrend(latest?.humidity_percent ?? null, previous?.humidity_percent ?? null),
      gas: calcTrend(latest?.gas_adc ?? null, previous?.gas_adc ?? null),
      vibration: calcTrend(latest?.vibration_mg ?? null, previous?.vibration_mg ?? null),
    };

    // Build sparklines from the recent readings
    const sparklines = {
      temperature: recent.filter((r) => r.temperature_c !== null).map((r) => r.temperature_c!),
      humidity: recent.filter((r) => r.humidity_percent !== null).map((r) => r.humidity_percent!),
      gas: recent.filter((r) => r.gas_adc !== null).map((r) => r.gas_adc!),
      vibration: recent.filter((r) => r.vibration_mg !== null).map((r) => r.vibration_mg!),
    };

    // Calculate assessment
    let assessment: AssessmentResult | null = null;
    let machine_status = 'OFFLINE';
    let operating_state = 'INSTRUMENTATION_OFFLINE';
    let health_score = 100.0;

    if (latest && connection_status !== 'DISCONNECTED') {
      assessment = HealthEngine.assessReading(latest, thresholds);
      machine_status = assessment.machine_status;
      operating_state = assessment.operating_state;
      health_score = assessment.health_score;
    } else if (latest) {
      // Offline but with last stored reading
      assessment = HealthEngine.assessReading(latest, thresholds);
      machine_status = 'OFFLINE';
      operating_state = 'INSTRUMENTATION_OFFLINE';
      health_score = Math.min(assessment.health_score, 70.0);
    }

    return {
      device_id: deviceId,
      name: dev.name,
      connection_status,
      machine_status,
      operating_state,
      health_score,
      last_seen,
      seconds_since_last_seen,
      total_readings: totalReadings,
      active_alerts_count: activeAlerts.length,
      comm_failures_count: commFailures,
      latest_reading: latest,
      previous_reading: previous,
      trends,
      sparklines,
      health_assessment: assessment,
    };
  }
}
