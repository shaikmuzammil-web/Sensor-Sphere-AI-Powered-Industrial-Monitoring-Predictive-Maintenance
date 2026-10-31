import test from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/database/index.js';

test('Database: Ingestion and Retrieval', () => {
  const testDevId = 'SensorSphere-ESP32-01';
  const initialCount = db.getTotalReadingsCount(testDevId);

  const testReading = {
    device_id: testDevId,
    sequence_num: 9999,
    timestamp: new Date().toISOString(),
    source: 'simulation' as const,
    temperature_c: 29.4,
    humidity_percent: 54.2,
    dht_available: true,
    gas_adc: 450,
    gas_ppm: 42.8,
    gas_available: true,
    accel_x: 120,
    accel_y: -80,
    accel_z: 16300,
    vibration_mg: 95.0,
    mpu_available: true,
    machine_status: 'NORMAL',
    health_score: 100.0,
  };

  const insertedId = db.insertReading(testReading);
  assert.ok(insertedId > 0, 'Reading must receive an auto-incrementing ID');

  const newCount = db.getTotalReadingsCount(testDevId);
  assert.equal(newCount, initialCount + 1, 'Total count must increment by 1');

  const latest = db.getLatestReading(testDevId);
  assert.ok(latest, 'Latest reading must be retrievable');
  assert.equal(latest.sequence_num, 9999);
  assert.equal(latest.temperature_c, 29.4);
});

test('Database: Alert Creation and Resolution Workflow', () => {
  const testDevId = 'SensorSphere-ESP32-01';

  const alertId = db.createAlert({
    device_id: testDevId,
    sensor: 'TEMPERATURE',
    severity: 'WARNING',
    observed_value: '37.5 °C',
    threshold_value: '35.0 °C',
    message: 'Test alert: Temperature above 35.0 °C',
    recommended_action: 'Check cooling fan',
    status: 'ACTIVE',
  });

  assert.ok(alertId > 0);

  // Acknowledge alert
  const ackSuccess = db.updateAlertStatus(alertId, 'ACKNOWLEDGED', 'Operator verified fan');
  assert.ok(ackSuccess);

  // Resolve alert
  const resolveSuccess = db.updateAlertStatus(alertId, 'RESOLVED', 'Fan filter cleaned');
  assert.ok(resolveSuccess);

  const allAlerts = db.getAllAlerts({ deviceId: testDevId, limit: 10 });
  const found = allAlerts.find((a) => a.id === alertId);
  assert.ok(found);
  assert.equal(found.status, 'RESOLVED');
  assert.equal(found.resolution_notes, 'Fan filter cleaned');
});
