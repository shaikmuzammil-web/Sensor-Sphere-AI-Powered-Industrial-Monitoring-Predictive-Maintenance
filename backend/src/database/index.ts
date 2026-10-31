import { DatabaseSync } from 'node:sqlite';
import { config, ThresholdConfig } from '../config/index.js';
import path from 'path';
import fs from 'fs';

export interface ReadingRecord {
  id?: number;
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
  machine_status: string;
  health_score: number;
  rssi?: number | null;
  ip_address?: string | null;
}

export interface AlertRecord {
  id?: number;
  device_id: string;
  reading_id?: number | null;
  timestamp?: string;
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
  id?: number;
  device_id: string;
  created_at?: string;
  category: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  title: string;
  explanation: string;
  recommended_action: string;
  evidence_json: string;
  is_active: boolean;
  resolved_at?: string | null;
}

class DatabaseManager {
  private db!: DatabaseSync;

  constructor() {
    this.init();
  }

  private init() {
    const dbDir = path.dirname(config.dbPath);
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }

    this.db = new DatabaseSync(config.dbPath);

    // Pragmas for reliability and performance
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA foreign_keys = ON;
    `);

    // Create Tables
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS devices (
        device_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        location TEXT DEFAULT 'Shop Floor Bay 1',
        description TEXT,
        firmware_version TEXT DEFAULT '1.0.0',
        is_active INTEGER DEFAULT 1,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS threshold_configs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        device_id TEXT NOT NULL UNIQUE,
        temp_warning REAL DEFAULT 35.0,
        temp_critical REAL DEFAULT 45.0,
        humidity_warning_min REAL DEFAULT 20.0,
        humidity_warning_max REAL DEFAULT 80.0,
        gas_adc_warning INTEGER DEFAULT 800,
        gas_adc_critical INTEGER DEFAULT 1600,
        vibration_warning REAL DEFAULT 500.0,
        vibration_critical REAL DEFAULT 1200.0,
        stale_timeout_sec INTEGER DEFAULT 10,
        alert_cooldown_sec INTEGER DEFAULT 30,
        consecutive_samples_required INTEGER DEFAULT 2,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (device_id) REFERENCES devices(device_id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS readings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        device_id TEXT NOT NULL,
        sequence_num INTEGER DEFAULT 0,
        timestamp TEXT NOT NULL,
        received_at TEXT DEFAULT CURRENT_TIMESTAMP,
        source TEXT DEFAULT 'hardware',
        temperature_c REAL,
        humidity_percent REAL,
        dht_available INTEGER DEFAULT 0,
        gas_adc INTEGER,
        gas_ppm REAL,
        gas_available INTEGER DEFAULT 1,
        accel_x INTEGER,
        accel_y INTEGER,
        accel_z INTEGER,
        vibration_mg REAL,
        mpu_available INTEGER DEFAULT 0,
        machine_status TEXT DEFAULT 'NORMAL',
        health_score REAL DEFAULT 100.0,
        rssi INTEGER,
        ip_address TEXT,
        FOREIGN KEY (device_id) REFERENCES devices(device_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_readings_device_timestamp ON readings(device_id, timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_readings_timestamp ON readings(timestamp DESC);

      CREATE TABLE IF NOT EXISTS alerts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        device_id TEXT NOT NULL,
        reading_id INTEGER,
        timestamp TEXT DEFAULT CURRENT_TIMESTAMP,
        sensor TEXT NOT NULL,
        severity TEXT NOT NULL,
        observed_value TEXT,
        threshold_value TEXT,
        message TEXT NOT NULL,
        recommended_action TEXT NOT NULL,
        status TEXT DEFAULT 'ACTIVE',
        acknowledged_at TEXT,
        resolved_at TEXT,
        resolution_notes TEXT,
        FOREIGN KEY (device_id) REFERENCES devices(device_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_alerts_device_status ON alerts(device_id, status);

      CREATE TABLE IF NOT EXISTS maintenance_recommendations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        device_id TEXT NOT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        category TEXT NOT NULL,
        severity TEXT NOT NULL,
        title TEXT NOT NULL,
        explanation TEXT NOT NULL,
        recommended_action TEXT NOT NULL,
        evidence_json TEXT,
        is_active INTEGER DEFAULT 1,
        resolved_at TEXT,
        FOREIGN KEY (device_id) REFERENCES devices(device_id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS device_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        device_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        timestamp TEXT DEFAULT CURRENT_TIMESTAMP,
        details TEXT,
        FOREIGN KEY (device_id) REFERENCES devices(device_id) ON DELETE CASCADE
      );
    `);

    // Ensure default device and threshold configs exist
    this.ensureDefaultDevice();
  }

  private ensureDefaultDevice() {
    const devId = config.defaultDeviceId;
    const stmt = this.db.prepare('SELECT device_id FROM devices WHERE device_id = ?');
    const existing = stmt.get(devId);

    if (!existing) {
      const insertDev = this.db.prepare(`
        INSERT INTO devices (device_id, name, location, description, firmware_version)
        VALUES (?, ?, ?, ?, ?)
      `);
      insertDev.run(
        devId,
        'SensorSphere Unit 01',
        'Shop Floor Bay 4 - Extruder Motor',
        'ESP32 Industrial Machine Condition & Predictive Maintenance Monitor',
        '1.0.0'
      );

      const insertThresh = this.db.prepare(`
        INSERT INTO threshold_configs (
          device_id, temp_warning, temp_critical, gas_adc_warning, gas_adc_critical,
          vibration_warning, vibration_critical, stale_timeout_sec, alert_cooldown_sec
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      insertThresh.run(
        devId,
        config.defaultThresholds.temp_warning,
        config.defaultThresholds.temp_critical,
        config.defaultThresholds.gas_adc_warning,
        config.defaultThresholds.gas_adc_critical,
        config.defaultThresholds.vibration_warning,
        config.defaultThresholds.vibration_critical,
        config.defaultThresholds.stale_timeout_sec,
        config.defaultThresholds.alert_cooldown_sec
      );
    }
  }

  // --- Readings Methods ---
  public insertReading(r: ReadingRecord): number {
    const stmt = this.db.prepare(`
      INSERT INTO readings (
        device_id, sequence_num, timestamp, received_at, source,
        temperature_c, humidity_percent, dht_available,
        gas_adc, gas_ppm, gas_available,
        accel_x, accel_y, accel_z, vibration_mg, mpu_available,
        machine_status, health_score, rssi, ip_address
      ) VALUES (
        ?, ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?
      )
    `);

    const now = new Date().toISOString();
    const result = stmt.run(
      r.device_id,
      r.sequence_num || 0,
      r.timestamp || now,
      r.received_at || now,
      r.source || 'hardware',
      r.temperature_c,
      r.humidity_percent,
      r.dht_available ? 1 : 0,
      r.gas_adc,
      r.gas_ppm,
      r.gas_available ? 1 : 0,
      r.accel_x,
      r.accel_y,
      r.accel_z,
      r.vibration_mg,
      r.mpu_available ? 1 : 0,
      r.machine_status,
      r.health_score,
      r.rssi || null,
      r.ip_address || null
    );

    return Number(result.lastInsertRowid);
  }

  public getLatestReading(deviceId: string): ReadingRecord | null {
    const stmt = this.db.prepare(`
      SELECT * FROM readings
      WHERE device_id = ?
      ORDER BY id DESC
      LIMIT 1
    `);
    const row = stmt.get(deviceId) as any;
    if (!row) return null;
    return this.mapReadingRow(row);
  }

  public getPreviousReading(deviceId: string): ReadingRecord | null {
    const stmt = this.db.prepare(`
      SELECT * FROM readings
      WHERE device_id = ?
      ORDER BY id DESC
      LIMIT 1 OFFSET 1
    `);
    const row = stmt.get(deviceId) as any;
    if (!row) return null;
    return this.mapReadingRow(row);
  }

  public getReadingHistory(options: {
    deviceId: string;
    limit?: number;
    since?: string;
    until?: string;
    source?: string;
  }): ReadingRecord[] {
    let query = `SELECT * FROM readings WHERE device_id = ?`;
    const params: any[] = [options.deviceId];

    if (options.since) {
      query += ` AND timestamp >= ?`;
      params.push(options.since);
    }
    if (options.until) {
      query += ` AND timestamp <= ?`;
      params.push(options.until);
    }
    if (options.source && options.source !== 'all') {
      query += ` AND source = ?`;
      params.push(options.source);
    }

    query += ` ORDER BY timestamp ASC`;

    if (options.limit && options.limit > 0) {
      query += ` LIMIT ?`;
      params.push(options.limit);
    } else {
      query += ` LIMIT 1000`;
    }

    const stmt = this.db.prepare(query);
    const rows = stmt.all(...params) as any[];
    return rows.map((r) => this.mapReadingRow(r));
  }

  public getRecentReadings(deviceId: string, count: number): ReadingRecord[] {
    const stmt = this.db.prepare(`
      SELECT * FROM (
        SELECT * FROM readings
        WHERE device_id = ?
        ORDER BY id DESC
        LIMIT ?
      ) ORDER BY id ASC
    `);
    const rows = stmt.all(deviceId, count) as any[];
    return rows.map((r) => this.mapReadingRow(r));
  }

  public getTotalReadingsCount(deviceId?: string): number {
    let stmt;
    if (deviceId) {
      stmt = this.db.prepare(`SELECT COUNT(*) as count FROM readings WHERE device_id = ?`);
      const row = stmt.get(deviceId) as any;
      return row ? Number(row.count) : 0;
    } else {
      stmt = this.db.prepare(`SELECT COUNT(*) as count FROM readings`);
      const row = stmt.get() as any;
      return row ? Number(row.count) : 0;
    }
  }

  public getCommunicationFailureCount(deviceId: string): number {
    const stmt = this.db.prepare(`
      SELECT COUNT(*) as count FROM readings
      WHERE device_id = ? AND (dht_available = 0 OR mpu_available = 0)
    `);
    const row = stmt.get(deviceId) as any;
    return row ? Number(row.count) : 0;
  }

  // --- Alerts Methods ---
  public createAlert(a: AlertRecord): number {
    const stmt = this.db.prepare(`
      INSERT INTO alerts (
        device_id, reading_id, timestamp, sensor, severity,
        observed_value, threshold_value, message, recommended_action, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const now = a.timestamp || new Date().toISOString();
    const result = stmt.run(
      a.device_id,
      a.reading_id || null,
      now,
      a.sensor,
      a.severity,
      a.observed_value,
      a.threshold_value,
      a.message,
      a.recommended_action,
      a.status || 'ACTIVE'
    );
    return Number(result.lastInsertRowid);
  }

  public getActiveAlerts(deviceId: string): AlertRecord[] {
    const stmt = this.db.prepare(`
      SELECT * FROM alerts
      WHERE device_id = ? AND status = 'ACTIVE'
      ORDER BY id DESC
    `);
    return (stmt.all(deviceId) as any[]).map((r) => this.mapAlertRow(r));
  }

  public getAllAlerts(options: {
    deviceId?: string;
    status?: string;
    severity?: string;
    limit?: number;
  }): AlertRecord[] {
    let query = `SELECT * FROM alerts WHERE 1=1`;
    const params: any[] = [];

    if (options.deviceId) {
      query += ` AND device_id = ?`;
      params.push(options.deviceId);
    }
    if (options.status && options.status !== 'ALL') {
      query += ` AND status = ?`;
      params.push(options.status);
    }
    if (options.severity && options.severity !== 'ALL') {
      query += ` AND severity = ?`;
      params.push(options.severity);
    }

    query += ` ORDER BY id DESC LIMIT ?`;
    params.push(options.limit || 100);

    const stmt = this.db.prepare(query);
    return (stmt.all(...params) as any[]).map((r) => this.mapAlertRow(r));
  }

  public getLatestActiveAlertForSensor(deviceId: string, sensor: string): AlertRecord | null {
    const stmt = this.db.prepare(`
      SELECT * FROM alerts
      WHERE device_id = ? AND sensor = ? AND status = 'ACTIVE'
      ORDER BY id DESC
      LIMIT 1
    `);
    const row = stmt.get(deviceId, sensor) as any;
    if (!row) return null;
    return this.mapAlertRow(row);
  }

  public updateAlertStatus(id: number, status: 'ACKNOWLEDGED' | 'RESOLVED', notes?: string): boolean {
    const now = new Date().toISOString();
    let query = `UPDATE alerts SET status = ?`;
    const params: any[] = [status];

    if (status === 'ACKNOWLEDGED') {
      query += `, acknowledged_at = ?`;
      params.push(now);
    } else if (status === 'RESOLVED') {
      query += `, resolved_at = ?`;
      params.push(now);
    }

    if (notes) {
      query += `, resolution_notes = ?`;
      params.push(notes);
    }

    query += ` WHERE id = ?`;
    params.push(id);

    const stmt = this.db.prepare(query);
    const result = stmt.run(...params);
    return result.changes > 0;
  }

  // --- Maintenance Recommendations ---
  public createRecommendation(m: MaintenanceRecord): number {
    const stmt = this.db.prepare(`
      INSERT INTO maintenance_recommendations (
        device_id, created_at, category, severity,
        title, explanation, recommended_action, evidence_json, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    const now = m.created_at || new Date().toISOString();
    const result = stmt.run(
      m.device_id,
      now,
      m.category,
      m.severity,
      m.title,
      m.explanation,
      m.recommended_action,
      m.evidence_json
    );
    return Number(result.lastInsertRowid);
  }

  public getActiveRecommendations(deviceId: string): MaintenanceRecord[] {
    const stmt = this.db.prepare(`
      SELECT * FROM maintenance_recommendations
      WHERE device_id = ? AND is_active = 1
      ORDER BY id DESC
    `);
    return (stmt.all(deviceId) as any[]).map((r) => this.mapRecommendationRow(r));
  }

  public resolveRecommendation(id: number): boolean {
    const now = new Date().toISOString();
    const stmt = this.db.prepare(`
      UPDATE maintenance_recommendations
      SET is_active = 0, resolved_at = ?
      WHERE id = ?
    `);
    const result = stmt.run(now, id);
    return result.changes > 0;
  }

  // --- Thresholds & Configs ---
  public getThresholdConfig(deviceId: string): ThresholdConfig {
    const stmt = this.db.prepare(`
      SELECT * FROM threshold_configs WHERE device_id = ?
    `);
    const row = stmt.get(deviceId) as any;
    if (!row) {
      return { ...config.defaultThresholds };
    }
    return {
      temp_warning: row.temp_warning,
      temp_critical: row.temp_critical,
      humidity_warning_min: row.humidity_warning_min,
      humidity_warning_max: row.humidity_warning_max,
      gas_adc_warning: row.gas_adc_warning,
      gas_adc_critical: row.gas_adc_critical,
      vibration_warning: row.vibration_warning,
      vibration_critical: row.vibration_critical,
      stale_timeout_sec: row.stale_timeout_sec,
      alert_cooldown_sec: row.alert_cooldown_sec,
      consecutive_samples_required: row.consecutive_samples_required,
    };
  }

  public updateThresholdConfig(deviceId: string, cfg: Partial<ThresholdConfig>): boolean {
    const existing = this.getThresholdConfig(deviceId);
    const merged = { ...existing, ...cfg };

    const stmt = this.db.prepare(`
      INSERT INTO threshold_configs (
        device_id, temp_warning, temp_critical, humidity_warning_min, humidity_warning_max,
        gas_adc_warning, gas_adc_critical, vibration_warning, vibration_critical,
        stale_timeout_sec, alert_cooldown_sec, consecutive_samples_required, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(device_id) DO UPDATE SET
        temp_warning = excluded.temp_warning,
        temp_critical = excluded.temp_critical,
        humidity_warning_min = excluded.humidity_warning_min,
        humidity_warning_max = excluded.humidity_warning_max,
        gas_adc_warning = excluded.gas_adc_warning,
        gas_adc_critical = excluded.gas_adc_critical,
        vibration_warning = excluded.vibration_warning,
        vibration_critical = excluded.vibration_critical,
        stale_timeout_sec = excluded.stale_timeout_sec,
        alert_cooldown_sec = excluded.alert_cooldown_sec,
        consecutive_samples_required = excluded.consecutive_samples_required,
        updated_at = CURRENT_TIMESTAMP
    `);

    const result = stmt.run(
      deviceId,
      merged.temp_warning,
      merged.temp_critical,
      merged.humidity_warning_min,
      merged.humidity_warning_max,
      merged.gas_adc_warning,
      merged.gas_adc_critical,
      merged.vibration_warning,
      merged.vibration_critical,
      merged.stale_timeout_sec,
      merged.alert_cooldown_sec,
      merged.consecutive_samples_required
    );

    return result.changes > 0;
  }

  // --- Devices ---
  public getDevices(): any[] {
    const stmt = this.db.prepare(`SELECT * FROM devices ORDER BY device_id`);
    return stmt.all() as any[];
  }

  public logDeviceEvent(deviceId: string, eventType: string, details?: string): void {
    const stmt = this.db.prepare(`
      INSERT INTO device_events (device_id, event_type, details)
      VALUES (?, ?, ?)
    `);
    stmt.run(deviceId, eventType, details || null);
  }

  // --- Row Mappers ---
  private mapReadingRow(r: any): ReadingRecord {
    return {
      id: r.id,
      device_id: r.device_id,
      sequence_num: r.sequence_num,
      timestamp: r.timestamp,
      received_at: r.received_at,
      source: r.source,
      temperature_c: r.temperature_c !== null ? Number(r.temperature_c) : null,
      humidity_percent: r.humidity_percent !== null ? Number(r.humidity_percent) : null,
      dht_available: Boolean(r.dht_available),
      gas_adc: r.gas_adc !== null ? Number(r.gas_adc) : null,
      gas_ppm: r.gas_ppm !== null ? Number(r.gas_ppm) : null,
      gas_available: Boolean(r.gas_available),
      accel_x: r.accel_x !== null ? Number(r.accel_x) : null,
      accel_y: r.accel_y !== null ? Number(r.accel_y) : null,
      accel_z: r.accel_z !== null ? Number(r.accel_z) : null,
      vibration_mg: r.vibration_mg !== null ? Number(r.vibration_mg) : null,
      mpu_available: Boolean(r.mpu_available),
      machine_status: r.machine_status,
      health_score: Number(r.health_score),
      rssi: r.rssi !== null ? Number(r.rssi) : null,
      ip_address: r.ip_address,
    };
  }

  private mapAlertRow(r: any): AlertRecord {
    return {
      id: r.id,
      device_id: r.device_id,
      reading_id: r.reading_id,
      timestamp: r.timestamp,
      sensor: r.sensor,
      severity: r.severity,
      observed_value: r.observed_value,
      threshold_value: r.threshold_value,
      message: r.message,
      recommended_action: r.recommended_action,
      status: r.status,
      acknowledged_at: r.acknowledged_at,
      resolved_at: r.resolved_at,
      resolution_notes: r.resolution_notes,
    };
  }

  private mapRecommendationRow(r: any): MaintenanceRecord {
    return {
      id: r.id,
      device_id: r.device_id,
      created_at: r.created_at,
      category: r.category,
      severity: r.severity,
      title: r.title,
      explanation: r.explanation,
      recommended_action: r.recommended_action,
      evidence_json: r.evidence_json,
      is_active: Boolean(r.is_active),
      resolved_at: r.resolved_at,
    };
  }
}

export const db = new DatabaseManager();
