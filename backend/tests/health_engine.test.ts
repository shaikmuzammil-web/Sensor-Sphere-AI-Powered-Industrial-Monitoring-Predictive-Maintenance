import test from 'node:test';
import assert from 'node:assert/strict';
import { HealthEngine } from '../src/services/healthEngine.js';

const defaultThresholds = {
  temp_warning: 35.0,
  temp_critical: 45.0,
  humidity_warning_min: 20.0,
  humidity_warning_max: 80.0,
  gas_adc_warning: 800,
  gas_adc_critical: 1600,
  vibration_warning: 500.0,
  vibration_critical: 1200.0,
  stale_timeout_sec: 10,
  alert_cooldown_sec: 30,
  consecutive_samples_required: 2,
};

test('HealthEngine: Normal Nominal Conditions', () => {
  const normalReading = {
    dht_available: true,
    temperature_c: 28.0,
    humidity_percent: 50.0,
    gas_available: true,
    gas_adc: 400,
    mpu_available: true,
    vibration_mg: 120.0,
  };

  const result = HealthEngine.assessReading(normalReading, defaultThresholds);
  assert.equal(result.machine_status, 'NORMAL');
  assert.equal(result.operating_state, 'OPTIMAL');
  assert.equal(result.highest_severity, 'NORMAL');
  assert.equal(result.triggering_sensors.length, 0);
  assert.ok(result.health_score >= 95);
});

test('HealthEngine: Temperature Warning and Critical Limits', () => {
  const warningReading = {
    dht_available: true,
    temperature_c: 38.5, // > 35.0
    humidity_percent: 55.0,
    gas_available: true,
    gas_adc: 400,
    mpu_available: true,
    vibration_mg: 100.0,
  };

  const warnResult = HealthEngine.assessReading(warningReading, defaultThresholds);
  assert.equal(warnResult.machine_status, 'WARNING');
  assert.equal(warnResult.highest_severity, 'WARNING');
  assert.equal(warnResult.triggering_sensors.length, 1);
  assert.equal(warnResult.triggering_sensors[0].sensor, 'TEMPERATURE');

  const criticalReading = {
    dht_available: true,
    temperature_c: 48.0, // > 45.0
    humidity_percent: 55.0,
    gas_available: true,
    gas_adc: 400,
    mpu_available: true,
    vibration_mg: 100.0,
  };

  const critResult = HealthEngine.assessReading(criticalReading, defaultThresholds);
  assert.equal(critResult.machine_status, 'CRITICAL');
  assert.equal(critResult.highest_severity, 'CRITICAL');
  assert.equal(critResult.operating_state, 'CRITICAL_HAZARD');
});

test('HealthEngine: Vibration Spike Prioritization', () => {
  const vibCritReading = {
    dht_available: true,
    temperature_c: 37.0, // WARNING
    humidity_percent: 50.0,
    gas_available: true,
    gas_adc: 400,
    mpu_available: true,
    vibration_mg: 1350.0, // CRITICAL (> 1200)
  };

  const result = HealthEngine.assessReading(vibCritReading, defaultThresholds);
  assert.equal(result.machine_status, 'CRITICAL');
  assert.equal(result.highest_severity, 'CRITICAL');
  assert.equal(result.triggering_sensors.length, 2);
});

test('HealthEngine: Missing Sensor Treated as Instrumentation Fault', () => {
  const missingDhtReading = {
    dht_available: false,
    temperature_c: null,
    humidity_percent: null,
    gas_available: true,
    gas_adc: 400,
    mpu_available: true,
    vibration_mg: 100.0,
  };

  const result = HealthEngine.assessReading(missingDhtReading, defaultThresholds);
  assert.equal(result.machine_status, 'SENSOR_FAULT');
  assert.equal(result.operating_state, 'INSTRUMENTATION_FAULT');
  assert.ok(result.triggering_sensors.some((s) => s.sensor === 'DHT11' && s.severity === 'FAULT'));
});
