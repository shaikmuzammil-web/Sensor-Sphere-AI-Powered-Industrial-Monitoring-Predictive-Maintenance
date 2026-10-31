-- SensorSphere Industrial IoT Database Schema
-- Compatible with PostgreSQL (and mapped to SQLite for local development)

-- 1. Devices Table
CREATE TABLE IF NOT EXISTS devices (
    device_id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(128) NOT NULL,
    location VARCHAR(128) DEFAULT 'Shop Floor Bay 1',
    description TEXT,
    api_key_hash VARCHAR(128),
    firmware_version VARCHAR(32) DEFAULT '1.0.0',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Threshold Configurations Table
CREATE TABLE IF NOT EXISTS threshold_configs (
    id SERIAL PRIMARY KEY,
    device_id VARCHAR(64) NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
    temp_warning NUMERIC(5, 2) DEFAULT 35.0,
    temp_critical NUMERIC(5, 2) DEFAULT 45.0,
    humidity_warning_min NUMERIC(5, 2) DEFAULT 20.0,
    humidity_warning_max NUMERIC(5, 2) DEFAULT 80.0,
    gas_adc_warning INTEGER DEFAULT 800,
    gas_adc_critical INTEGER DEFAULT 1600,
    vibration_warning NUMERIC(7, 2) DEFAULT 500.0,
    vibration_critical NUMERIC(7, 2) DEFAULT 1200.0,
    stale_timeout_sec INTEGER DEFAULT 10,
    alert_cooldown_sec INTEGER DEFAULT 30,
    consecutive_samples_required INTEGER DEFAULT 2,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Sensor Readings Table (Time-Series Data)
CREATE TABLE IF NOT EXISTS readings (
    id BIGSERIAL PRIMARY KEY,
    device_id VARCHAR(64) NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
    sequence_num BIGINT DEFAULT 0,
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
    received_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    source VARCHAR(20) DEFAULT 'hardware', -- 'hardware' or 'simulation'
    
    -- Temperature & Humidity (DHT11)
    temperature_c NUMERIC(5, 2),
    humidity_percent NUMERIC(5, 2),
    dht_available BOOLEAN DEFAULT FALSE,
    
    -- Gas Sensor (MQ Series)
    gas_adc INTEGER,
    gas_ppm NUMERIC(8, 2), -- Calibrated estimation if available
    gas_available BOOLEAN DEFAULT TRUE,
    
    -- Vibration & Acceleration (MPU6500)
    accel_x INTEGER,
    accel_y INTEGER,
    accel_z INTEGER,
    vibration_mg NUMERIC(8, 2),
    mpu_available BOOLEAN DEFAULT FALSE,
    
    -- Computed Machine State at Reading Time
    machine_status VARCHAR(32) DEFAULT 'NORMAL', -- 'NORMAL', 'WARNING', 'CRITICAL', 'SENSOR_FAULT'
    health_score NUMERIC(5, 2) DEFAULT 100.0,
    
    -- Raw payload metadata
    rssi INTEGER,
    ip_address VARCHAR(45)
);

-- Indexes for high performance time-series queries
CREATE INDEX IF NOT EXISTS idx_readings_device_timestamp ON readings(device_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_readings_timestamp ON readings(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_readings_machine_status ON readings(machine_status);

-- 4. Alerts Table
CREATE TABLE IF NOT EXISTS alerts (
    id SERIAL PRIMARY KEY,
    device_id VARCHAR(64) NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
    reading_id BIGINT REFERENCES readings(id) ON DELETE SET NULL,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    sensor VARCHAR(32) NOT NULL, -- 'TEMPERATURE', 'GAS', 'VIBRATION', 'DHT11_FAULT', 'MPU_FAULT', etc.
    severity VARCHAR(16) NOT NULL, -- 'WARNING', 'CRITICAL', 'FAULT'
    observed_value VARCHAR(64),
    threshold_value VARCHAR(64),
    message TEXT NOT NULL,
    recommended_action TEXT NOT NULL,
    status VARCHAR(16) DEFAULT 'ACTIVE', -- 'ACTIVE', 'ACKNOWLEDGED', 'RESOLVED'
    acknowledged_at TIMESTAMP WITH TIME ZONE,
    resolved_at TIMESTAMP WITH TIME ZONE,
    resolution_notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_alerts_device_status ON alerts(device_id, status);
CREATE INDEX IF NOT EXISTS idx_alerts_timestamp ON alerts(timestamp DESC);

-- 5. Maintenance Recommendations Table
CREATE TABLE IF NOT EXISTS maintenance_recommendations (
    id SERIAL PRIMARY KEY,
    device_id VARCHAR(64) NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    category VARCHAR(64) NOT NULL, -- 'THERMAL', 'VIBRATION_BEARING', 'ENVIRONMENTAL', 'SENSOR_INTEGRITY'
    severity VARCHAR(16) NOT NULL, -- 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'
    title VARCHAR(255) NOT NULL,
    explanation TEXT NOT NULL,
    recommended_action TEXT NOT NULL,
    evidence_json JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    resolved_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_maintenance_device_active ON maintenance_recommendations(device_id, is_active);

-- 6. Device Connection Events
CREATE TABLE IF NOT EXISTS device_events (
    id SERIAL PRIMARY KEY,
    device_id VARCHAR(64) NOT NULL REFERENCES devices(device_id) ON DELETE CASCADE,
    event_type VARCHAR(32) NOT NULL, -- 'CONNECTED', 'DISCONNECTED', 'STALE_DATA', 'REBOOT', 'CONFIG_CHANGED'
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    details TEXT
);

CREATE INDEX IF NOT EXISTS idx_device_events_timestamp ON device_events(device_id, timestamp DESC);

-- Default Seed Data
INSERT INTO devices (device_id, name, location, description, firmware_version)
VALUES ('SensorSphere-ESP32-01', 'Industrial Motor Unit 01', 'Bay 4 - Primary Extruder Line', 'ESP32 Industrial Monitoring System monitoring vibration, ambient temp/humidity and gas fumes.', '1.0.0')
ON CONFLICT (device_id) DO NOTHING;

INSERT INTO threshold_configs (device_id, temp_warning, temp_critical, gas_adc_warning, gas_adc_critical, vibration_warning, vibration_critical, stale_timeout_sec, alert_cooldown_sec)
VALUES ('SensorSphere-ESP32-01', 35.0, 45.0, 800, 1600, 500.0, 1200.0, 10, 30)
ON CONFLICT DO NOTHING;
