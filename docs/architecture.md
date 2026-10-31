# SensorSphere — System Architecture & Data Pipeline

SensorSphere is a full-stack, edge-to-cloud industrial condition monitoring and predictive maintenance platform designed for continuous physical asset tracking.

---

## 1. High-Level Architecture Diagram

```
+-------------------------------------------------------------+
|                     ESP32 Hardware Edge                     |
|  - DHT11 (GPIO 4)        - MQ Gas (GPIO 34)                 |
|  - MPU6500 (GPIO 21/22)  - LEDs (18, 19, 23, 26) Buzzer (25)|
+-------------------------------------------------------------+
                  |                               |
       (Mode A: WiFi HTTP POST)       (Mode B: USB Serial Stream)
                  |                               |
                  |                [tools/serial_ingest.js]
                  |                               |
                  +--------------->+<-------------+
                                   |
                                   v
+-------------------------------------------------------------+
|                      Node.js Express API                    |
|  - POST /api/readings (Schema Validation & API Key Check)    |
|  - HealthEngine: Multi-Sensor Severity Assessment           |
|  - AlertService: Cooldown, State Transitions & De-dupe     |
|  - MaintenanceEngine: Statistical Trend & Drift Detection   |
+-------------------------------------------------------------+
         |                                           |
         v                                           v
+-----------------------+                 +---------------------+
| Persistent Database   |                 | WebSocket Server    |
| - SQLite / PostgreSQL |                 | ws://.../ws         |
| - Full History & Recs |                 +---------------------+
+-----------------------+                            |
                                                     v
                                  +-----------------------------+
                                  | React + Vite Web Dashboard  |
                                  | - Overview & Health Gauges  |
                                  | - Live Telemetry Stream     |
                                  | - Recharts Interactive Anal.|
                                  | - Maintenance Diagnostics   |
                                  | - CSV Export & Config       |
                                  +-----------------------------+
```

---

## 2. Telemetry Processing Pipeline

1. **Edge Sampling**:
   - The ESP32 evaluates sensors every 2000 ms.
   - Evaluates local hardware thresholds and updates local status LEDs / buzzer in real-time.
   - Packages readings into a strict JSON frame containing `sequence_num`, `source`, `timestamp`, `temperature_c`, `humidity_percent`, `gas_adc`, `vibration_mg`, `dht_available`, and `mpu_available`.

2. **Ingestion Layer (`POST /api/readings`)**:
   - Authenticates requests using `X-API-Key`.
   - Validates numerical ranges; prevents zero conversion for missing readings (records `null` and marks sensor availability flag).
   - Generates server reception timestamp.

3. **Rule-Based Health Engine**:
   - Evaluates active parameters against warning and critical thresholds.
   - Identifies sensor disconnects (DHT11 bus drop or MPU6500 I²C NACK) as **SENSOR_FAULT** / **INSTRUMENTATION_FAULT** rather than claiming normal machine health.
   - Determines highest severity condition and synthesizes contributing causes and engineering recommendations.

4. **Alert Service & Anti-Flapping**:
   - Implements a state tracker with configurable cooldown (default 30 seconds).
   - Prevents duplicate alerts from firing every 2 seconds during an ongoing condition.
   - **Escalation Preservation**: If severity escalates from `WARNING` to `CRITICAL`, a new alert is generated immediately regardless of active cooldown.
   - Automatically marks alerts `RESOLVED` when nominal conditions persist for consecutive samples.

5. **Predictive Maintenance Engine**:
   - Evaluates rolling historical windows (30 readings) for non-linear degradation trends:
     - **Thermal Drift**: Sustained upward slope (+2.0°C over window without cooling equilibrium).
     - **Mechanical Shock Density**: Recurring vibration peaks exceeding warning limit in >30% of recent cycles (bearing wear).
     - **Gas Baseline Creep**: Gradual ADC drift indicating slow solvent/combustible accumulation.
     - **Intermittent Bus Dropout**: Hardware packet loss density indicating vibration-induced loose Dupont connections or power dips.

6. **Real-Time Client Broadcast**:
   - The database transaction commits first.
   - The WebSocket server broadcasts `NEW_READING` to all connected browser clients with the full device summary.
