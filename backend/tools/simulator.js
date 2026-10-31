/**
 * SensorSphere — Industrial Machine Simulator
 * 
 * Simulates realistic physical telemetry from an ESP32 monitoring an industrial motor.
 * Tagged explicitly with `source: "simulation"` so simulated data is NEVER confused
 * with physical hardware readings.
 * 
 * Scenarios:
 *   normal                  - Motor running within optimal limits
 *   overheat                - Cooling failure, temperature ramps past 35°C then 45°C
 *   bearing_failure         - Severe mechanical vibration shocks > 500mg / 1200mg
 *   gas_leak                - Chemical/fume concentration spike > 800 / 1600 ADC
 *   sensor_fault            - DHT11 or MPU-6500 drops out (simulates broken wiring)
 * 
 * Usage:
 *   node tools/simulator.js [scenario] [interval_ms]
 *   Example: node tools/simulator.js normal 2000
 */

import http from 'http';

const scenario = process.argv[2] || 'normal';
const intervalMs = parseInt(process.argv[3] || '2000', 10);
const targetUrl = process.env.BACKEND_URL || 'http://localhost:3001/api/readings';
const apiKey = process.env.API_KEY || 'sensorsphere_secret_key_dev';
const deviceId = process.env.DEVICE_ID || 'SensorSphere-ESP32-01';

console.log(`
=============================================================
  SensorSphere — Industrial Telemetry Simulator
  Target:   ${targetUrl}
  Device:   ${deviceId}
  Scenario: ${scenario.toUpperCase()}
  Interval: ${intervalMs}ms
=============================================================
`);

let seq = 0;
let baseTemp = 28.5;
let baseGas = 420;
let baseVib = 85.0;

function generateFrame() {
  seq++;
  const now = new Date().toISOString();

  let temp = baseTemp + Math.sin(seq * 0.15) * 1.5;
  let hum = 52.0 + Math.cos(seq * 0.1) * 3.0;
  let gas = baseGas + Math.floor(Math.random() * 40 - 20);
  let vib = baseVib + Math.random() * 30.0;
  let dhtAvailable = true;
  let mpuAvailable = true;

  switch (scenario) {
    case 'overheat':
      // Gradual thermal runaway
      temp = 32.0 + (seq * 0.7);
      if (temp > 58.0) temp = 58.0;
      break;

    case 'bearing_failure':
      // Severe mechanical vibration and rotational imbalance
      vib = 450.0 + (seq * 40.0) + (Math.random() * 350.0);
      if (vib > 1800.0) vib = 1800.0;
      break;

    case 'gas_leak':
      // Chemical/gas accumulation
      gas = 500 + (seq * 65);
      if (gas > 2400) gas = 2400;
      break;

    case 'sensor_fault':
      // Alternating wiring disconnections
      if (seq % 4 === 0) dhtAvailable = false;
      if (seq % 3 === 0) mpuAvailable = false;
      break;

    case 'normal':
    default:
      // Nominal stable state with realistic sensor noise
      break;
  }

  // Calculate synthetic 3-axis accelerometer data (approx 1g total on Z when stable)
  const accelX = mpuAvailable ? Math.floor(100 + Math.sin(seq) * 40) : null;
  const accelY = mpuAvailable ? Math.floor(-60 + Math.cos(seq) * 30) : null;
  const accelZ = mpuAvailable ? Math.floor(16384 + (vib * 16.384)) : null;

  return {
    device_id: deviceId,
    sequence: seq,
    timestamp: now,
    source: 'simulation', // Clearly tagged as simulation
    dht_available: dhtAvailable,
    temperature_c: dhtAvailable ? Math.round(temp * 10) / 10 : null,
    humidity_percent: dhtAvailable ? Math.round(hum * 10) / 10 : null,
    gas_available: true,
    gas_adc: gas,
    mpu_available: mpuAvailable,
    accel_x: accelX,
    accel_y: accelY,
    accel_z: accelZ,
    vibration_mg: mpuAvailable ? Math.round(vib * 10) / 10 : null,
  };
}

function sendReading(payload) {
  const data = JSON.stringify(payload);
  const url = new URL(targetUrl);

  const options = {
    hostname: url.hostname,
    port: url.port || 3001,
    path: url.pathname,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(data),
      'X-API-Key': apiKey,
    },
  };

  const req = http.request(options, (res) => {
    let resData = '';
    res.on('data', (c) => (resData += c));
    res.on('end', () => {
      console.log(
        `[SIM #${payload.sequence}] T:${payload.temperature_c ?? 'N/A'}°C | H:${payload.humidity_percent ?? 'N/A'}% | Gas:${payload.gas_adc} | Vib:${payload.vibration_mg ?? 'N/A'}mg -> Server HTTP ${res.statusCode}`
      );
    });
  });

  req.on('error', (err) => {
    console.error(`[SIM ERROR] Failed to connect to ${targetUrl}: ${err.message}`);
  });

  req.write(data);
  req.end();
}

console.log('[SIM] Starting transmission loop (Press Ctrl+C to stop)...');
setInterval(() => {
  const payload = generateFrame();
  sendReading(payload);
}, intervalMs);
