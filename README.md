# SensorSphere — Industrial IoT & Predictive Maintenance Dashboard

SensorSphere is a full-stack, edge-to-cloud industrial condition monitoring and predictive maintenance platform built specifically for your **ESP32 DevKit V1** hardware setup.

It continuously ingests multi-channel telemetry (temperature, humidity, combustible gas/fumes, 3-axis acceleration, and vibration indicator), evaluates machinery conditions using deterministic rule-based algorithms, flags instrumentation faults, tracks predictive maintenance degradation patterns, and streams live updates to a modern industrial web dashboard.

---

## Key Capabilities

1. **Physical Hardware Compatibility**:
   - Matches your exact ESP32 pin configuration:
     - **DHT11**: GPIO 4 (Temperature & Humidity)
     - **MQ Analog**: GPIO 34 (Gas Fumes ADC)
     - **MPU-6500**: GPIO 21 (SDA) / GPIO 22 (SCL) (Vibration & 3-Axis Acceleration)
     - **LEDs**: Blue (18), Red (19), Green (23), Yellow (26)
     - **Active Buzzer**: GPIO 25
   - Retains local on-board alarms and LED state transitions.
   - Dual telemetry options: **WiFi HTTP POST** or **Direct USB Serial Ingestion**.

2. **Machinery Health & Rules Engine**:
   - Assesses multi-sensor telemetry against configurable warning and critical limits.
   - Severity prioritization: Critical emergencies override warnings; sensor dropouts are classified as `SENSOR_FAULT` rather than assuming normal machine health.
   - Anti-flapping alert state transitions with cooldown periods to prevent alert fatigue.
   - Immediate alert escalation to `CRITICAL` regardless of active cooldown.

3. **Predictive Maintenance Diagnostics**:
   - Detects thermal slope acceleration (insufficient cooling/overload).
   - Identifies mechanical shock impulse density (bearing race pitting, rotor imbalance).
   - Monitors gas baseline drift (slow solvent or vapor leaks).
   - Tracks intermittent sensor communication dropouts (vibration-induced loose wiring).
   - Interactive evidence drawer displaying statistical metrics and sample rationale.

4. **Modern Dark Industrial Dashboard**:
   - Built with React, TypeScript, Tailwind CSS, Recharts, and Lucide icons.
   - Responsive layout designed for control rooms, tablets, and mobile field inspection.
   - Real-time WebSocket streaming with pause/resume visual controls.
   - Interactive charts with 15m, 1h, 24h, and 7d filters.
   - Historical records with pagination and one-click CSV export.
   - Built-in simulation feeder for offline testing and demonstrations.

---

## Directory Layout

```
SensorSphere/
  backend/                  # Node.js + Express + TypeScript API & WebSocket Server
    src/
      api/                  # REST route controllers
      config/               # Environment & threshold defaults
      database/             # SQLite & PostgreSQL persistence layer
      services/             # Health, Alert, Maintenance & Device engines
      websocket/            # Real-time WebSocket telemetry broadcaster
      index.ts              # Server bootstrap
    tests/                  # Automated unit & integration test suites
    tools/
      serial_ingest.js      # USB Serial ingestion daemon for physical ESP32
      simulator.js          # Multi-scenario industrial machinery simulator
  database/
    schema.sql              # PostgreSQL DDL schema with indexing
    migrations/             # Versioned SQL migration files
  firmware/
    SensorSphere_ESP32/     # Enhanced Arduino firmware matching existing hardware pins
      SensorSphere_ESP32.ino
  frontend/                 # React + Vite + TypeScript + Tailwind CSS UI
    src/
      components/           # Navbar, SensorCard, Sparklines
      pages/                # Overview, Live, Charts, Health, Alerts, Maintenance, History, Settings
      services/             # REST & WebSocket telemetry client
      types/                # Shared TypeScript models
  docs/
    architecture.md         # End-to-end system design & state machine
    wiring.md               # ESP32 pinout schematic & power specs
    setup.md                # Step-by-step physical hardware & local setup
    api.md                  # REST & WebSocket protocol reference
  .env.example              # Sample environment configurations
  README.md
```

---

## Quickstart Guide

### 1. Run the Backend & Test Suite
```bash
cd backend
npm install
npm test
npm run dev
```
- REST API: `http://localhost:3001/api`
- WebSocket: `ws://localhost:3001/ws`
- Healthcheck: `http://localhost:3001/healthcheck`

### 2. Run the Frontend Dashboard
```bash
cd frontend
npm install
npm run dev
```
- Open `http://localhost:5173` in your browser.

### 3. Connect the ESP32 Hardware

#### Option A: Over Local WiFi
1. Open `firmware/SensorSphere_ESP32/SensorSphere_ESP32.ino`.
2. Configure your WiFi credentials and set your PC's local IP:
   ```cpp
   const char* WIFI_SSID     = "YOUR_WIFI_NAME";
   const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
   const char* BACKEND_URL   = "http://192.168.1.X:3001/api/readings";
   bool enableWiFi           = true;
   ```
3. Flash the sketch to your ESP32.

#### Option B: Over USB Serial (No WiFi Required)
1. Keep `enableWiFi = false;` in the firmware and flash the ESP32.
2. In your terminal on your computer:
   ```bash
   node backend/tools/serial_ingest.js COM3 115200
   ```
3. The daemon reads serial output frames and forwards them to the backend API.

---

## Acceptance Criteria Verification

| Requirement | Implementation | Status |
|---|---|---|
| **1. Real ESP32 Compatibility** | Matches DHT11 (4), MQ (34), MPU6500 (21/22), LEDs (18/19/23/26), Buzzer (25) | Verified |
| **2. Persistent Storage** | Zero-loss time-series tables in SQLite/PostgreSQL with timestamps & sequence numbers | Verified |
| **3. Historical Graphs** | Interactive Recharts with 15m/1h/24h/7d ranges, threshold lines, and gaps handled | Verified |
| **4. Rule-Based Machinery Assessment** | Prioritizes Critical > Fault > Warning; outputs operating state & health score | Verified |
| **5. Explainable Maintenance Recs** | Detects thermal drift, vibration shock density, gas creep with evidence logs | Verified |
| **6. Sensor Disconnection Detection** | Detects missing DHT11 / MPU6500 data and displays explicit `SENSOR FAULT` | Verified |
| **7. Filter & CSV Export** | Full history page with multi-filter search and instant CSV download | Verified |
| **8. Local-First Operation** | Runs completely on your local network without external cloud lock-in | Verified |
| **9. Hardware & Wiring Docs** | Complete documentation in `docs/wiring.md`, `docs/setup.md`, and `docs/api.md` | Verified |
| **10. Authentic Data Integrity** | Telemetry source explicitly tagged (`hardware` vs `simulation`) in DB & UI | Verified |
