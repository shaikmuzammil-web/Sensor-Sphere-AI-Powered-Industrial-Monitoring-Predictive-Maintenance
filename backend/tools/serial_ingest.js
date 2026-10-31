/**
 * SensorSphere — USB Serial Ingestion Tool
 * 
 * Bridges physical ESP32 USB COM port directly to the SensorSphere Backend API.
 * When ESP32 is plugged into USB, this script listens to the serial stream,
 * filters for "DATA_JSON:{...}", and pushes validated telemetry to POST /api/readings.
 * 
 * Usage:
 *   node tools/serial_ingest.js [COM_PORT] [BAUD_RATE]
 *   Example: node tools/serial_ingest.js COM3 115200
 */

import http from 'http';
import readline from 'readline';

const targetUrl = process.env.BACKEND_URL || 'http://localhost:3001/api/readings';
const apiKey = process.env.API_KEY || 'sensorsphere_secret_key_dev';
const defaultBaud = 115200;

console.log(`
=============================================================
  SensorSphere — USB Serial Ingestion Daemon
  Target Endpoint: ${targetUrl}
=============================================================
`);

// Try importing 'serialport' dynamically if installed
let SerialPortPackage = null;
try {
  SerialPortPackage = await import('serialport');
} catch (e) {
  console.log('[INFO] Optional package "serialport" not installed in node_modules.');
  console.log('[INFO] Falling back to standard Stdin Pipe mode or install via: npm i serialport');
}

async function runWithSerialPort(portPath, baudRate) {
  const { SerialPort } = SerialPortPackage;
  const { ReadlineParser } = await import('@serialport/parser-readline');

  console.log(`[SERIAL] Connecting to ${portPath} @ ${baudRate} baud...`);
  const port = new SerialPort({ path: portPath, baudRate: parseInt(baudRate, 10) });
  const parser = port.pipe(new ReadlineParser({ delimiter: '\r\n' }));

  port.on('open', () => {
    console.log(`[SERIAL] Port ${portPath} OPENED. Listening for ESP32 telemetry frames...`);
  });

  parser.on('data', (line) => {
    handleSerialLine(line);
  });

  port.on('error', (err) => {
    console.error(`[SERIAL ERROR] ${err.message}`);
  });
}

function handleSerialLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return;

  // Print raw lines for operator monitoring
  console.log(`[RAW RX] ${trimmed}`);

  let jsonStr = '';
  if (trimmed.startsWith('DATA_JSON:')) {
    jsonStr = trimmed.substring('DATA_JSON:'.length).trim();
  } else if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    jsonStr = trimmed;
  }

  if (jsonStr) {
    try {
      const payload = JSON.parse(jsonStr);
      forwardToBackend(payload);
    } catch (err) {
      console.warn(`[SERIAL] Malformed JSON fragment: ${err.message}`);
    }
  }
}

function forwardToBackend(payload) {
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
    let body = '';
    res.on('data', (chunk) => (body += chunk));
    res.on('end', () => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        console.log(`[INGEST OK] Forwarded frame Seq:${payload.sequence || 'N/A'} -> HTTP ${res.statusCode}`);
      } else {
        console.warn(`[INGEST WARN] Server rejected payload: HTTP ${res.statusCode} - ${body}`);
      }
    });
  });

  req.on('error', (err) => {
    console.error(`[INGEST ERROR] Could not reach backend: ${err.message}`);
  });

  req.write(data);
  req.end();
}

// Fallback: Read line-by-line from STDIN so user can pipe serial from any tool:
// e.g. `type COM3 > node tools/serial_ingest.js` or PowerShell serial pipes
const args = process.argv.slice(2);
const portArg = args[0];
const baudArg = args[1] || defaultBaud;

if (portArg && SerialPortPackage) {
  runWithSerialPort(portArg, baudArg);
} else {
  if (SerialPortPackage) {
    // List available serial ports to assist user
    SerialPortPackage.SerialPort.list().then((ports) => {
      console.log('Available COM Ports detected on this system:');
      if (ports.length === 0) {
        console.log('  (No active USB COM ports detected. Plug in ESP32 via USB)');
      } else {
        ports.forEach((p) => {
          console.log(`  - ${p.path} [${p.manufacturer || 'Generic Serial'}]`);
        });
        console.log(`\nTo ingest, run: node tools/serial_ingest.js ${ports[0].path}`);
      }
    });
  }

  console.log('\n[STDIN MODE] Ready to receive lines via standard input pipe...');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: false });
  rl.on('line', (line) => handleSerialLine(line));
}
