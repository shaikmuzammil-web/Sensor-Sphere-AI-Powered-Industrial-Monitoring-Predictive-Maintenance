import { db, ReadingRecord, MaintenanceRecord } from '../database/index.js';
import { ThresholdConfig } from '../config/index.js';

export interface TrendAnalysisResult {
  recommendations: MaintenanceRecord[];
  metrics: {
    tempTrendSlope: number; // °C per minute
    vibrationSpikeFrequency: number; // % of recent readings violating warning
    gasBaselineDrift: number; // ADC delta over window
    sensorFaultRate: number; // % of readings with dropped sensor
  };
}

export class MaintenanceEngine {
  private static lastCheckTime = 0;
  private static CHECK_INTERVAL_MS = 10000; // Run trend analysis every 10s on incoming data

  public static evaluateTrends(deviceId: string, thresholds: ThresholdConfig): MaintenanceRecord[] {
    const now = Date.now();
    if (now - this.lastCheckTime < this.CHECK_INTERVAL_MS) {
      return db.getActiveRecommendations(deviceId);
    }
    this.lastCheckTime = now;

    // Fetch the last 30 readings (approx 60s at 2s interval)
    const recent = db.getRecentReadings(deviceId, 30);
    if (recent.length < 5) {
      return db.getActiveRecommendations(deviceId);
    }

    const createdRecommendations: MaintenanceRecord[] = [];
    const activeRecs = db.getActiveRecommendations(deviceId);
    const hasActiveCategory = (cat: string) => activeRecs.some((r) => r.category === cat);

    // 1. Analyze Thermal Drift / Continual Temperature Rise
    const validTemps = recent
      .filter((r) => r.dht_available && r.temperature_c !== null)
      .map((r) => ({ temp: r.temperature_c!, time: new Date(r.timestamp).getTime() }));

    if (validTemps.length >= 6) {
      const firstHalf = validTemps.slice(0, Math.floor(validTemps.length / 2));
      const secondHalf = validTemps.slice(Math.floor(validTemps.length / 2));

      const avgFirst = firstHalf.reduce((a, b) => a + b.temp, 0) / firstHalf.length;
      const avgSecond = secondHalf.reduce((a, b) => a + b.temp, 0) / secondHalf.length;
      const tempDelta = avgSecond - avgFirst;

      // If average temperature climbed more than 2.0°C over window without cooling
      if (tempDelta >= 2.0 && !hasActiveCategory('THERMAL_DRIFT')) {
        const evidence = {
          initial_avg_temp: Math.round(avgFirst * 10) / 10,
          current_avg_temp: Math.round(avgSecond * 10) / 10,
          delta_c: Math.round(tempDelta * 10) / 10,
          sample_count: validTemps.length,
          detection_method: 'Linear Window Thermal Gradient (Statistical Trend)',
        };

        const rec: MaintenanceRecord = {
          device_id: deviceId,
          created_at: new Date().toISOString(),
          category: 'THERMAL_DRIFT',
          severity: avgSecond >= thresholds.temp_warning ? 'HIGH' : 'MEDIUM',
          title: 'Persistent Thermal Acceleration Trend Detected',
          explanation: `Operating temperature is steadily rising at +${tempDelta.toFixed(1)}°C over recent operating cycles rather than stabilizing at thermal equilibrium.`,
          recommended_action: 'Inspect cooling fan airflow, heat exchange surfaces, air filters, and motor electrical winding loads before thermal shutdown occurs.',
          evidence_json: JSON.stringify(evidence),
          is_active: true,
        };

        const id = db.createRecommendation(rec);
        rec.id = id;
        createdRecommendations.push(rec);
      }
    }

    // 2. Analyze Repeated Vibration Threshold Violations (Bearing / Shaft Wear)
    const validVibrations = recent
      .filter((r) => r.mpu_available && r.vibration_mg !== null)
      .map((r) => r.vibration_mg!);

    if (validVibrations.length >= 8) {
      const violations = validVibrations.filter((v) => v >= thresholds.vibration_warning);
      const violationRate = violations.length / validVibrations.length;

      // If more than 30% of samples show high vibration
      if (violationRate >= 0.30 && !hasActiveCategory('VIBRATION_FATIGUE')) {
        const maxVib = Math.max(...validVibrations);
        const avgVib = validVibrations.reduce((a, b) => a + b, 0) / validVibrations.length;

        const evidence = {
          violation_rate_pct: Math.round(violationRate * 100),
          peak_vibration_mg: Math.round(maxVib * 10) / 10,
          average_vibration_mg: Math.round(avgVib * 10) / 10,
          warning_limit_mg: thresholds.vibration_warning,
          detection_method: 'Rolling Mechanical Shock Density (Time-Domain Trend)',
        };

        const rec: MaintenanceRecord = {
          device_id: deviceId,
          created_at: new Date().toISOString(),
          category: 'VIBRATION_FATIGUE',
          severity: violationRate >= 0.6 ? 'HIGH' : 'MEDIUM',
          title: 'Recurring Mechanical Vibration Impulses (Potential Bearing Wear)',
          explanation: `${Math.round(violationRate * 100)}% of recent vibration readings exceeded the baseline warning limit of ${thresholds.vibration_warning} mg. Repeated micro-shocks indicate mechanical looseness, bearing race pitting, or rotor imbalance.`,
          recommended_action: 'Schedule mechanical inspection: verify foundation bolts, grease bearing housing, check coupling concentricity, and perform vibration spectral FFT analysis if available.',
          evidence_json: JSON.stringify(evidence),
          is_active: true,
        };

        const id = db.createRecommendation(rec);
        rec.id = id;
        createdRecommendations.push(rec);
      }
    }

    // 3. Analyze Gas Sensor Drift / Fume Accumulation
    const validGas = recent
      .filter((r) => r.gas_available && r.gas_adc !== null)
      .map((r) => r.gas_adc!);

    if (validGas.length >= 8) {
      const firstGas = validGas.slice(0, 4).reduce((a, b) => a + b, 0) / 4;
      const lastGas = validGas.slice(-4).reduce((a, b) => a + b, 0) / 4;
      const gasDelta = lastGas - firstGas;

      if (gasDelta >= 150 && lastGas >= thresholds.gas_adc_warning * 0.75 && !hasActiveCategory('GAS_ACCUMULATION')) {
        const evidence = {
          initial_adc_baseline: Math.round(firstGas),
          latest_adc_baseline: Math.round(lastGas),
          adc_increase: Math.round(gasDelta),
          detection_method: 'Baseline Creep & Fume Concentration Derivative',
        };

        const rec: MaintenanceRecord = {
          device_id: deviceId,
          created_at: new Date().toISOString(),
          category: 'GAS_ACCUMULATION',
          severity: lastGas >= thresholds.gas_adc_warning ? 'HIGH' : 'MEDIUM',
          title: 'Combustible / Volatile Gas Baseline Creep Detected',
          explanation: `Gas sensor ADC level has climbed by +${Math.round(gasDelta)} ADC points, approaching warning limits. This trend suggests either an active slow vapor leak or localized ventilation stagnation.`,
          recommended_action: 'Verify sensor calibration, inspect pipework seals, test surrounding atmosphere with portable gas sniffer, and ensure ventilation duct is operating.',
          evidence_json: JSON.stringify(evidence),
          is_active: true,
        };

        const id = db.createRecommendation(rec);
        rec.id = id;
        createdRecommendations.push(rec);
      }
    }

    // 4. Analyze Intermittent Sensor Communication Failures (Wiring / Hardware Faults)
    const sensorDropouts = recent.filter((r) => !r.dht_available || !r.mpu_available);
    const dropoutRate = sensorDropouts.length / recent.length;

    if (dropoutRate >= 0.25 && !hasActiveCategory('INTERMITTENT_WIRING')) {
      const dhtFails = recent.filter((r) => !r.dht_available).length;
      const mpuFails = recent.filter((r) => !r.mpu_available).length;

      const evidence = {
        total_samples: recent.length,
        dropout_percentage: Math.round(dropoutRate * 100),
        dht11_failed_samples: dhtFails,
        mpu6500_failed_samples: mpuFails,
        detection_method: 'Hardware Packet Loss & I2C Bus NACK Counter',
      };

      const rec: MaintenanceRecord = {
        device_id: deviceId,
        created_at: new Date().toISOString(),
        category: 'INTERMITTENT_WIRING',
        severity: 'MEDIUM',
        title: 'Intermittent Sensor Bus Communication Dropouts',
        explanation: `${Math.round(dropoutRate * 100)}% of recent telemetry frames contain missing sensor data (DHT11 drops: ${dhtFails}, MPU-6500 drops: ${mpuFails}). This pattern strongly indicates vibration-induced loose wiring or power rail instability.`,
        recommended_action: 'Tighten screw terminals and Dupont headers. Inspect I2C SDA/SCL lines (GPIO 21/22), DHT11 data line (GPIO 4), and verify 3.3V power stability under ESP32 WiFi transmission bursts.',
        evidence_json: JSON.stringify(evidence),
        is_active: true,
      };

      const id = db.createRecommendation(rec);
      rec.id = id;
      createdRecommendations.push(rec);
    }

    return db.getActiveRecommendations(deviceId);
  }
}
