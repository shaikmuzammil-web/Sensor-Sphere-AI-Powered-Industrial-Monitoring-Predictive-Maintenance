import { Router, Request, Response } from 'express';
import { db, ReadingRecord } from '../database/index.js';
import { config } from '../config/index.js';
import { HealthEngine } from '../services/healthEngine.js';
import { AlertService } from '../services/alertService.js';
import { MaintenanceEngine } from '../services/maintenanceEngine.js';
import { DeviceService } from '../services/deviceService.js';
import { WSManager } from '../websocket/index.js';

export const apiRouter = Router();

// Middleware: API Key Authentication for ingestion & settings mutation
function authenticateApiKey(req: Request, res: Response, next: Function) {
  const headerKey = req.headers['x-api-key'];
  const queryKey = req.query.apiKey;
  const bodyKey = req.body?.api_key;

  const providedKey = headerKey || queryKey || bodyKey;

  // Allow in development if matching or not configured
  if (config.apiKey && providedKey !== config.apiKey) {
    // If not matching, return 401
    return res.status(401).json({
      error: 'Unauthorized: Invalid or missing API key',
      hint: 'Include X-API-Key header with your request',
    });
  }
  next();
}

// -------------------------------------------------------------
// 1. Ingestion: POST /api/readings
// -------------------------------------------------------------
apiRouter.post('/readings', authenticateApiKey, (req: Request, res: Response) => {
  try {
    const body = req.body;

    if (!body || typeof body !== 'object') {
      return res.status(400).json({ error: 'Malformed payload: JSON object expected' });
    }

    const deviceId = body.device_id || config.defaultDeviceId;
    const sequenceNum = Number(body.sequence ?? body.sequence_num ?? 0);
    const source = (body.source === 'simulation') ? 'simulation' : 'hardware';

    // Parse timestamp or fallback to server time
    let timestamp = body.timestamp;
    if (!timestamp || isNaN(Date.parse(timestamp))) {
      timestamp = new Date().toISOString();
    }

    // Availability flags
    const dhtAvailable = body.dht_available !== false && body.temperature_c !== null && body.temperature_c !== undefined;
    const mpuAvailable = body.mpu_available !== false && body.vibration_mg !== null && body.vibration_mg !== undefined;
    const gasAvailable = body.gas_available !== false && body.gas_adc !== null && body.gas_adc !== undefined;

    // Numerical values - protect against converting null/undefined to 0
    const tempC = dhtAvailable ? Number(body.temperature_c) : null;
    const humidityPct = dhtAvailable ? Number(body.humidity_percent) : null;
    const gasADC = gasAvailable ? parseInt(body.gas_adc, 10) : null;
    
    // Gas PPM rough calibration estimate: for demonstration, normalized curve
    const gasPPM = (gasADC !== null) ? Math.max(0, Math.round(((gasADC - 300) / 3.5) * 10) / 10) : null;

    const accelX = mpuAvailable ? parseInt(body.accel_x, 10) : null;
    const accelY = mpuAvailable ? parseInt(body.accel_y, 10) : null;
    const accelZ = mpuAvailable ? parseInt(body.accel_z, 10) : null;
    const vibrationMg = mpuAvailable ? Number(body.vibration_mg) : null;

    // Load configured thresholds for this device
    const thresholds = db.getThresholdConfig(deviceId);

    // Assess machinery health using Rule Engine
    const draftReading = {
      device_id: deviceId,
      temperature_c: tempC,
      humidity_percent: humidityPct,
      dht_available: dhtAvailable,
      gas_adc: gasADC,
      gas_ppm: gasPPM,
      gas_available: gasAvailable,
      accel_x: accelX,
      accel_y: accelY,
      accel_z: accelZ,
      vibration_mg: vibrationMg,
      mpu_available: mpuAvailable,
    };

    const assessment = HealthEngine.assessReading(draftReading, thresholds);

    // Assemble database reading record
    const readingRecord: ReadingRecord = {
      device_id: deviceId,
      sequence_num: sequenceNum,
      timestamp,
      received_at: new Date().toISOString(),
      source,
      temperature_c: tempC,
      humidity_percent: humidityPct,
      dht_available: dhtAvailable,
      gas_adc: gasADC,
      gas_ppm: gasPPM,
      gas_available: gasAvailable,
      accel_x: accelX,
      accel_y: accelY,
      accel_z: accelZ,
      vibration_mg: vibrationMg,
      mpu_available: mpuAvailable,
      machine_status: assessment.machine_status,
      health_score: assessment.health_score,
      rssi: body.rssi ? parseInt(body.rssi, 10) : null,
      ip_address: req.ip || null,
    };

    // Store persistently in Database
    const readingId = db.insertReading(readingRecord);
    readingRecord.id = readingId;

    // Run Alert Engine (with cooldown & anti-flapping)
    const newAlerts = AlertService.processAssessment(
      deviceId,
      readingId,
      readingRecord,
      assessment,
      thresholds
    );

    // Run Predictive Maintenance Trend Engine
    const activeRecommendations = MaintenanceEngine.evaluateTrends(deviceId, thresholds);

    // Broadcast live telemetry & state to all connected WebSocket clients
    const summary = DeviceService.getDeviceSummary(deviceId);
    WSManager.broadcast('NEW_READING', {
      reading: readingRecord,
      assessment,
      new_alerts: newAlerts,
      summary,
    });

    return res.status(201).json({
      success: true,
      reading_id: readingId,
      machine_status: assessment.machine_status,
      health_score: assessment.health_score,
      alerts_created: newAlerts.length,
    });
  } catch (err: any) {
    console.error('[API] Ingestion Error:', err);
    return res.status(500).json({ error: 'Internal ingestion error', details: err.message });
  }
});

// -------------------------------------------------------------
// 2. Latest Telemetry: GET /api/readings/latest
// -------------------------------------------------------------
apiRouter.get('/readings/latest', (req: Request, res: Response) => {
  const deviceId = (req.query.deviceId as string) || config.defaultDeviceId;
  const summary = DeviceService.getDeviceSummary(deviceId);
  return res.json(summary);
});

// -------------------------------------------------------------
// 3. Historical Telemetry: GET /api/readings/history
// -------------------------------------------------------------
apiRouter.get('/readings/history', (req: Request, res: Response) => {
  const deviceId = (req.query.deviceId as string) || config.defaultDeviceId;
  const range = (req.query.range as string) || '1h';
  const source = (req.query.source as string) || 'all';
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 1000;

  let since: string | undefined;
  const now = Date.now();

  if (range === '15m') {
    since = new Date(now - 15 * 60 * 1000).toISOString();
  } else if (range === '1h') {
    since = new Date(now - 60 * 60 * 1000).toISOString();
  } else if (range === '24h') {
    since = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  } else if (range === '7d') {
    since = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
  } else if (req.query.since) {
    since = req.query.since as string;
  }

  const until = req.query.until as string | undefined;

  const history = db.getReadingHistory({
    deviceId,
    since,
    until,
    source,
    limit,
  });

  return res.json({
    device_id: deviceId,
    range,
    count: history.length,
    readings: history,
  });
});

// -------------------------------------------------------------
// 4. Machinery Health Assessment: GET /api/health
// -------------------------------------------------------------
apiRouter.get('/health', (req: Request, res: Response) => {
  const deviceId = (req.query.deviceId as string) || config.defaultDeviceId;
  const thresholds = db.getThresholdConfig(deviceId);
  const latest = db.getLatestReading(deviceId);

  if (!latest) {
    return res.json({
      device_id: deviceId,
      status: 'NO_DATA',
      message: 'No sensor telemetry received yet. Power on ESP32 or start simulation.',
    });
  }

  const assessment = HealthEngine.assessReading(latest, thresholds);
  return res.json({
    device_id: deviceId,
    assessment,
    thresholds,
    evaluated_at: new Date().toISOString(),
  });
});

// -------------------------------------------------------------
// 5. Alerts: GET /api/alerts & PATCH /api/alerts/:id
// -------------------------------------------------------------
apiRouter.get('/alerts', (req: Request, res: Response) => {
  const deviceId = req.query.deviceId as string | undefined;
  const status = (req.query.status as string) || 'ALL';
  const severity = (req.query.severity as string) || 'ALL';
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 100;

  const alerts = db.getAllAlerts({ deviceId, status, severity, limit });
  return res.json({ count: alerts.length, alerts });
});

apiRouter.patch('/alerts/:id', (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  const { status, resolution_notes } = req.body;

  if (!['ACKNOWLEDGED', 'RESOLVED'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status. Expected ACKNOWLEDGED or RESOLVED' });
  }

  const success = db.updateAlertStatus(id, status, resolution_notes);
  if (!success) {
    return res.status(404).json({ error: 'Alert not found or status unchanged' });
  }

  WSManager.broadcast('ALERT_UPDATED', { id, status, resolution_notes });
  return res.json({ success: true, id, status });
});

// -------------------------------------------------------------
// 6. Maintenance Recommendations: GET /api/recommendations & PATCH /api/recommendations/:id
// -------------------------------------------------------------
apiRouter.get('/recommendations', (req: Request, res: Response) => {
  const deviceId = (req.query.deviceId as string) || config.defaultDeviceId;
  const recommendations = db.getActiveRecommendations(deviceId);
  return res.json({ count: recommendations.length, recommendations });
});

apiRouter.patch('/recommendations/:id/resolve', (req: Request, res: Response) => {
  const id = parseInt(req.params.id, 10);
  const success = db.resolveRecommendation(id);
  if (!success) {
    return res.status(404).json({ error: 'Recommendation not found' });
  }
  WSManager.broadcast('RECOMMENDATION_RESOLVED', { id });
  return res.json({ success: true, id });
});

// -------------------------------------------------------------
// 7. Device Registry: GET /api/devices
// -------------------------------------------------------------
apiRouter.get('/devices', (req: Request, res: Response) => {
  const devices = db.getDevices();
  return res.json({ devices });
});

// -------------------------------------------------------------
// 8. Settings & Thresholds: GET /api/settings & PUT /api/settings
// -------------------------------------------------------------
apiRouter.get('/settings', (req: Request, res: Response) => {
  const deviceId = (req.query.deviceId as string) || config.defaultDeviceId;
  const thresholds = db.getThresholdConfig(deviceId);
  return res.json({
    device_id: deviceId,
    thresholds,
    api_key_configured: Boolean(config.apiKey),
  });
});

apiRouter.put('/settings', authenticateApiKey, (req: Request, res: Response) => {
  const deviceId = req.body.device_id || config.defaultDeviceId;
  const updates = req.body.thresholds || req.body;

  const success = db.updateThresholdConfig(deviceId, updates);
  if (!success) {
    return res.status(400).json({ error: 'Failed to update configuration' });
  }

  const updated = db.getThresholdConfig(deviceId);
  db.logDeviceEvent(deviceId, 'CONFIG_CHANGED', `Thresholds updated: ${JSON.stringify(updates)}`);
  WSManager.broadcast('SETTINGS_UPDATED', { deviceId, thresholds: updated });

  return res.json({ success: true, deviceId, thresholds: updated });
});

// -------------------------------------------------------------
// 9. Export to CSV: GET /api/export/csv
// -------------------------------------------------------------
apiRouter.get('/export/csv', (req: Request, res: Response) => {
  const deviceId = (req.query.deviceId as string) || config.defaultDeviceId;
  const range = (req.query.range as string) || '24h';
  const history = db.getReadingHistory({ deviceId, limit: 10000 });

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="sensorsphere_${deviceId}_${Date.now()}.csv"`);

  const headers = [
    'id',
    'device_id',
    'timestamp',
    'source',
    'temperature_c',
    'humidity_percent',
    'dht_available',
    'gas_adc',
    'gas_ppm',
    'vibration_mg',
    'accel_x',
    'accel_y',
    'accel_z',
    'mpu_available',
    'machine_status',
    'health_score',
  ];

  let csvContent = headers.join(',') + '\n';
  for (const r of history) {
    const row = [
      r.id,
      r.device_id,
      r.timestamp,
      r.source,
      r.temperature_c ?? '',
      r.humidity_percent ?? '',
      r.dht_available ? '1' : '0',
      r.gas_adc ?? '',
      r.gas_ppm ?? '',
      r.vibration_mg ?? '',
      r.accel_x ?? '',
      r.accel_y ?? '',
      r.accel_z ?? '',
      r.mpu_available ? '1' : '0',
      r.machine_status,
      r.health_score,
    ];
    csvContent += row.join(',') + '\n';
  }

  return res.send(csvContent);
});

// -------------------------------------------------------------
// 10. Simulation Control: POST /api/simulation/toggle
// -------------------------------------------------------------
let simulationInterval: NodeJS.Timeout | null = null;
let currentScenario = 'normal';
let simSeq = 0;

apiRouter.post('/simulation/control', (req: Request, res: Response) => {
  const { action, scenario } = req.body;

  if (action === 'start') {
    if (simulationInterval) clearInterval(simulationInterval);
    currentScenario = scenario || 'normal';

    simulationInterval = setInterval(() => {
      simSeq++;
      const now = new Date().toISOString();
      let temp = 28.5 + (Math.sin(simSeq * 0.1) * 2.5);
      let hum = 55.0 + (Math.cos(simSeq * 0.1) * 3.0);
      let gas = 420 + Math.floor(Math.random() * 50);
      let vib = 80 + Math.floor(Math.random() * 40);
      let dhtAvail = true;
      let mpuAvail = true;

      if (currentScenario === 'overheating') {
        temp = 36.5 + (simSeq * 0.4); // Exceeds warning (35°C) then critical (45°C)
      } else if (currentScenario === 'vibration_bearing_failure') {
        vib = 620 + Math.floor(Math.random() * 700); // Exceeds warning (500mg) and critical (1200mg)
      } else if (currentScenario === 'gas_leak') {
        gas = 850 + (simSeq * 25); // Exceeds warning (800) and critical (1600)
      } else if (currentScenario === 'sensor_fault') {
        if (simSeq % 2 === 0) dhtAvail = false;
        if (simSeq % 3 === 0) mpuAvail = false;
      }

      const thresholds = db.getThresholdConfig(config.defaultDeviceId);
      const draft = {
        device_id: config.defaultDeviceId,
        temperature_c: dhtAvail ? Math.round(temp * 10) / 10 : null,
        humidity_percent: dhtAvail ? Math.round(hum * 10) / 10 : null,
        dht_available: dhtAvail,
        gas_adc: gas,
        gas_ppm: Math.round(((gas - 300) / 3.5) * 10) / 10,
        gas_available: true,
        accel_x: mpuAvail ? 120 : null,
        accel_y: mpuAvail ? -70 : null,
        accel_z: mpuAvail ? 16300 : null,
        vibration_mg: mpuAvail ? Math.round(vib * 10) / 10 : null,
        mpu_available: mpuAvail,
      };

      const assessment = HealthEngine.assessReading(draft, thresholds);

      const record: ReadingRecord = {
        device_id: config.defaultDeviceId,
        sequence_num: simSeq,
        timestamp: now,
        received_at: now,
        source: 'simulation',
        temperature_c: draft.temperature_c,
        humidity_percent: draft.humidity_percent,
        dht_available: dhtAvail,
        gas_adc: gas,
        gas_ppm: draft.gas_ppm,
        gas_available: true,
        accel_x: draft.accel_x,
        accel_y: draft.accel_y,
        accel_z: draft.accel_z,
        vibration_mg: draft.vibration_mg,
        mpu_available: mpuAvail,
        machine_status: assessment.machine_status,
        health_score: assessment.health_score,
      };

      const rid = db.insertReading(record);
      record.id = rid;

      const alerts = AlertService.processAssessment(
        config.defaultDeviceId,
        rid,
        record,
        assessment,
        thresholds
      );

      MaintenanceEngine.evaluateTrends(config.defaultDeviceId, thresholds);

      const summary = DeviceService.getDeviceSummary(config.defaultDeviceId);
      WSManager.broadcast('NEW_READING', {
        reading: record,
        assessment,
        new_alerts: alerts,
        summary,
      });
    }, 2000);

    return res.json({ success: true, running: true, scenario: currentScenario });
  } else if (action === 'stop') {
    if (simulationInterval) {
      clearInterval(simulationInterval);
      simulationInterval = null;
    }
    return res.json({ success: true, running: false });
  }

  return res.json({
    running: simulationInterval !== null,
    scenario: currentScenario,
  });
});
