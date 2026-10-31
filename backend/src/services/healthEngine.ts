import { ThresholdConfig } from '../config/index.js';
import { ReadingRecord } from '../database/index.js';

export interface AssessmentResult {
  machine_status: 'NORMAL' | 'WARNING' | 'CRITICAL' | 'SENSOR_FAULT';
  operating_state: 'OPTIMAL' | 'DEGRADED' | 'CRITICAL_HAZARD' | 'MAINTENANCE_REQUIRED' | 'INSTRUMENTATION_FAULT';
  health_score: number; // 0 to 100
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

export class HealthEngine {
  public static assessReading(reading: Partial<ReadingRecord>, thresholds: ThresholdConfig): AssessmentResult {
    const triggering_sensors: AssessmentResult['triggering_sensors'] = [];
    const contributing_causes: string[] = [];
    const recommended_actions: string[] = [];
    let severityOrder = 0; // 0: NORMAL, 1: WARNING, 2: FAULT, 3: CRITICAL

    let score = 100.0;

    // 1. Check Sensor Availability / Instrumentation Integrity
    if (!reading.dht_available) {
      triggering_sensors.push({
        sensor: 'DHT11',
        observed: 'NO_SIGNAL',
        threshold: 'AVAILABLE',
        severity: 'FAULT',
        unit: 'digital',
      });
      contributing_causes.push('DHT11 temperature/humidity sensor communication lost on GPIO 4');
      recommended_actions.push('Inspect DHT11 data line on GPIO 4, 3.3V/5V supply rail, and 4.7k-10k pull-up resistor.');
      severityOrder = Math.max(severityOrder, 2);
      score -= 25.0;
    }

    if (!reading.mpu_available) {
      triggering_sensors.push({
        sensor: 'MPU6500',
        observed: 'I2C_NACK',
        threshold: 'AVAILABLE',
        severity: 'FAULT',
        unit: 'I2C',
      });
      contributing_causes.push('MPU-6500 accelerometer I2C bus not responding on SDA:21 / SCL:22 (0x68)');
      recommended_actions.push('Verify I2C wiring (GPIO 21/22), sensor power rails, WHO_AM_I register connectivity, and address line AD0.');
      severityOrder = Math.max(severityOrder, 2);
      score -= 30.0;
    }

    // 2. Check Vibration (MPU6500)
    if (reading.mpu_available && reading.vibration_mg !== null && reading.vibration_mg !== undefined) {
      const vib = reading.vibration_mg;
      if (vib >= thresholds.vibration_critical) {
        triggering_sensors.push({
          sensor: 'VIBRATION',
          observed: vib,
          threshold: thresholds.vibration_critical,
          severity: 'CRITICAL',
          unit: 'mg',
        });
        contributing_causes.push(`Extreme mechanical vibration detected: ${vib.toFixed(1)} mg exceeds critical threshold (${thresholds.vibration_critical} mg)`);
        recommended_actions.push('Immediate machine inspection required: check mounting bolts, severe shaft misalignment, loose bearings, or catastrophic imbalance.');
        severityOrder = Math.max(severityOrder, 3);
        score -= 45.0;
      } else if (vib >= thresholds.vibration_warning) {
        triggering_sensors.push({
          sensor: 'VIBRATION',
          observed: vib,
          threshold: thresholds.vibration_warning,
          severity: 'WARNING',
          unit: 'mg',
        });
        contributing_causes.push(`Elevated vibration: ${vib.toFixed(1)} mg exceeds warning limit (${thresholds.vibration_warning} mg)`);
        recommended_actions.push('Inspect mechanical hold-down bolts, motor-to-load coupling, bearing lubrication, and rotor balance.');
        severityOrder = Math.max(severityOrder, 1);
        score -= 20.0;
      }
    }

    // 3. Check Temperature (DHT11)
    if (reading.dht_available && reading.temperature_c !== null && reading.temperature_c !== undefined) {
      const temp = reading.temperature_c;
      if (temp >= thresholds.temp_critical) {
        triggering_sensors.push({
          sensor: 'TEMPERATURE',
          observed: temp,
          threshold: thresholds.temp_critical,
          severity: 'CRITICAL',
          unit: '°C',
        });
        contributing_causes.push(`Severe thermal stress: ${temp.toFixed(1)} °C exceeds critical limit (${thresholds.temp_critical} °C)`);
        recommended_actions.push('Halt machine if continuous; verify cooling fan airflow, heat sink clearance, bearing thermal dissipation, and electrical drive overload.');
        severityOrder = Math.max(severityOrder, 3);
        score -= 40.0;
      } else if (temp >= thresholds.temp_warning) {
        triggering_sensors.push({
          sensor: 'TEMPERATURE',
          observed: temp,
          threshold: thresholds.temp_warning,
          severity: 'WARNING',
          unit: '°C',
        });
        contributing_causes.push(`Operating temperature elevated: ${temp.toFixed(1)} °C exceeds warning limit (${thresholds.temp_warning} °C)`);
        recommended_actions.push('Inspect ventilation filters, radiator fins, ambient enclosure temperature, and motor thermal dissipation.');
        severityOrder = Math.max(severityOrder, 1);
        score -= 15.0;
      }
    }

    // 4. Check Gas Sensor (MQ Series Analog ADC)
    if (reading.gas_available && reading.gas_adc !== null && reading.gas_adc !== undefined) {
      const gas = reading.gas_adc;
      if (gas >= thresholds.gas_adc_critical) {
        triggering_sensors.push({
          sensor: 'GAS_ADC',
          observed: gas,
          threshold: thresholds.gas_adc_critical,
          severity: 'CRITICAL',
          unit: 'ADC (12-bit)',
        });
        contributing_causes.push(`Dangerous gas / vapor accumulation: ADC ${gas} exceeds critical threshold (${thresholds.gas_adc_critical})`);
        recommended_actions.push('Follow industrial toxic/combustible safety protocol: evacuate area if necessary, check exhaust ventilation, inspect valves/seals for leak source.');
        severityOrder = Math.max(severityOrder, 3);
        score -= 50.0;
      } else if (gas >= thresholds.gas_adc_warning) {
        triggering_sensors.push({
          sensor: 'GAS_ADC',
          observed: gas,
          threshold: thresholds.gas_adc_warning,
          severity: 'WARNING',
          unit: 'ADC (12-bit)',
        });
        contributing_causes.push(`Elevated gas / volatile concentration: ADC ${gas} exceeds warning limit (${thresholds.gas_adc_warning})`);
        recommended_actions.push('Verify sensor heater stability, investigate surrounding chemical/exhaust emissions, and verify ambient ventilation.');
        severityOrder = Math.max(severityOrder, 1);
        score -= 15.0;
      }
    }

    // Normalize Health Score
    score = Math.max(0.0, Math.min(100.0, score));

    // Synthesize Machine Status & Operating State
    let machine_status: AssessmentResult['machine_status'] = 'NORMAL';
    let operating_state: AssessmentResult['operating_state'] = 'OPTIMAL';
    let highest_severity: AssessmentResult['highest_severity'] = 'NORMAL';
    let primary_reason = 'All monitored parameters are within nominal thresholds.';

    if (severityOrder === 3) {
      machine_status = 'CRITICAL';
      operating_state = 'CRITICAL_HAZARD';
      highest_severity = 'CRITICAL';
      primary_reason = contributing_causes[0] || 'Critical parameter violation detected';
    } else if (severityOrder === 2) {
      machine_status = 'SENSOR_FAULT';
      operating_state = 'INSTRUMENTATION_FAULT';
      highest_severity = 'FAULT';
      primary_reason = contributing_causes[0] || 'Sensor communication fault';
    } else if (severityOrder === 1) {
      machine_status = 'WARNING';
      operating_state = 'DEGRADED';
      highest_severity = 'WARNING';
      primary_reason = contributing_causes[0] || 'Warning parameter threshold exceeded';
    }

    if (recommended_actions.length === 0) {
      recommended_actions.push('Continue scheduled preventive maintenance routine and periodic inspection logs.');
    }

    return {
      machine_status,
      operating_state,
      health_score: Math.round(score * 10) / 10,
      highest_severity,
      primary_reason,
      contributing_causes,
      recommended_actions,
      triggering_sensors,
      disclaimer: 'This assessment is computed by rule-based engineering logic evaluated against current sensor telemetry and configured thresholds. It does not certify structural mechanical immunity against unmonitored sub-assemblies or hidden defects.',
    };
  }
}
