import { db, AlertRecord, ReadingRecord } from '../database/index.js';
import { ThresholdConfig } from '../config/index.js';
import { AssessmentResult } from './healthEngine.js';

interface AlertStateTracker {
  lastAlertTime: number; // ms timestamp
  lastSeverity: 'WARNING' | 'CRITICAL' | 'FAULT';
  consecutiveNormalCount: number;
}

export class AlertService {
  // Map of `deviceId:sensor` -> AlertStateTracker
  private static trackers = new Map<string, AlertStateTracker>();

  public static processAssessment(
    deviceId: string,
    readingId: number,
    reading: ReadingRecord,
    assessment: AssessmentResult,
    thresholds: ThresholdConfig
  ): AlertRecord[] {
    const createdAlerts: AlertRecord[] = [];
    const now = Date.now();
    const cooldownMs = thresholds.alert_cooldown_sec * 1000;

    // Track active sensors that have violations in this assessment
    const activeViolationSensors = new Set<string>();

    for (const trig of assessment.triggering_sensors) {
      activeViolationSensors.add(trig.sensor);
      const key = `${deviceId}:${trig.sensor}`;
      const tracker = this.trackers.get(key);

      const isCritical = trig.severity === 'CRITICAL';
      const wasWarning = tracker?.lastSeverity === 'WARNING';
      const isEscalation = isCritical && wasWarning;

      const isWithinCooldown = tracker && (now - tracker.lastAlertTime < cooldownMs);

      // Do NOT suppress if escalating to CRITICAL!
      if (isWithinCooldown && !isEscalation) {
        // Suppress duplicate alert creation during cooldown
        continue;
      }

      // Find relevant recommendation/action
      let recommendedAction = 'Inspect equipment and follow safe operating guidelines.';
      if (assessment.recommended_actions.length > 0) {
        recommendedAction = assessment.recommended_actions[0];
      }

      let message = '';
      if (trig.severity === 'FAULT') {
        message = `Instrumentation failure: Sensor ${trig.sensor} is offline or unresponsive.`;
      } else {
        message = `${trig.severity} threshold exceeded on ${trig.sensor}: Observed ${trig.observed} ${trig.unit} (Limit: ${trig.threshold} ${trig.unit}).`;
      }

      const alertData: AlertRecord = {
        device_id: deviceId,
        reading_id: readingId,
        timestamp: new Date().toISOString(),
        sensor: trig.sensor,
        severity: trig.severity,
        observed_value: String(trig.observed ?? 'N/A'),
        threshold_value: String(trig.threshold),
        message,
        recommended_action: recommendedAction,
        status: 'ACTIVE',
      };

      const alertId = db.createAlert(alertData);
      alertData.id = alertId;
      createdAlerts.push(alertData);

      // Update tracker
      this.trackers.set(key, {
        lastAlertTime: now,
        lastSeverity: trig.severity,
        consecutiveNormalCount: 0,
      });
    }

    // Check for sensors that returned to normal to auto-resolve active alerts after consecutive normal readings
    const monitoredSensors = ['TEMPERATURE', 'GAS_ADC', 'VIBRATION', 'DHT11', 'MPU6500'];
    for (const sensor of monitoredSensors) {
      if (!activeViolationSensors.has(sensor)) {
        const key = `${deviceId}:${sensor}`;
        const tracker = this.trackers.get(key);
        if (tracker) {
          tracker.consecutiveNormalCount++;
          if (tracker.consecutiveNormalCount >= (thresholds.consecutive_samples_required || 2)) {
            // Check if there is an active alert in the database for this sensor
            const activeAlert = db.getLatestActiveAlertForSensor(deviceId, sensor);
            if (activeAlert && activeAlert.id) {
              db.updateAlertStatus(
                activeAlert.id,
                'RESOLVED',
                `Condition normalized for ${tracker.consecutiveNormalCount} consecutive samples.`
              );
            }
            this.trackers.delete(key);
          }
        }
      }
    }

    return createdAlerts;
  }
}
