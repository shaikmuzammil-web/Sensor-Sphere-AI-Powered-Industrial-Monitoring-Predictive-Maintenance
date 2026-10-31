import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from backend directory or root directory
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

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

export const config = {
  port: parseInt(process.env.PORT || '3001', 10),
  host: process.env.HOST || '0.0.0.0',
  apiKey: process.env.API_KEY || 'sensorsphere_secret_key_dev',
  databaseUrl: process.env.DATABASE_URL || '',
  dbPath: process.env.DB_PATH || path.resolve(__dirname, '../../../sensorsphere.db'),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  defaultDeviceId: process.env.DEVICE_ID || 'SensorSphere-ESP32-01',
  defaultThresholds: {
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
  } as ThresholdConfig,
};
