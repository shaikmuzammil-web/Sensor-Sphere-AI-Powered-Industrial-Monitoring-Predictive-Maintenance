# SensorSphere — Setup & Installation Guide

This guide covers physical hardware wiring, firmware flashing, running the backend and frontend locally, and using the USB serial ingestion or simulation tools.

---

## Prerequisites

- **Node.js**: v18 or higher (Node v22 or v24 recommended)
- **Arduino IDE** or **VS Code with PlatformIO**
- **ESP32 DevKit Board** with DHT11, MQ sensor, MPU-6500, LEDs, and Buzzer
- **Micro-USB cable** capable of data transfer

---

## 1. Local Application Setup

### Step 1: Install Backend Dependencies
```bash
cd backend
npm install
npm test
```
*Expected output: All 6 automated unit and integration tests pass successfully.*

### Step 2: Install Frontend Dependencies
```bash
cd ../frontend
npm install
npm run build
```

---

## 2. Running the Application Locally

You can run both services concurrently:

### Terminal 1: Backend Server (Port 3001)
```bash
cd backend
npm run dev
```
*The backend starts the REST API on `http://localhost:3001/api` and WebSocket on `ws://localhost:3001/ws` with built-in SQLite persistence.*

### Terminal 2: Frontend Dashboard (Port 5173)
```bash
cd frontend
npm run dev
```
*Open your browser to `http://localhost:5173` to view the SensorSphere Dashboard.*

---

## 3. Connecting Your Physical ESP32

You can connect your ESP32 to the platform using either **Method A (WiFi HTTP)** or **Method B (USB Serial Ingestion)**.

### Method A: WiFi HTTP Transmission (Wireless)
1. Open `firmware/SensorSphere_ESP32/SensorSphere_ESP32.ino` in Arduino IDE.
2. In the configuration section:
   ```cpp
   const char* WIFI_SSID     = "YOUR_WIFI_NAME";
   const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
   const char* BACKEND_URL   = "http://192.168.1.X:3001/api/readings"; // Replace with your PC's IP on your LAN
   bool enableWiFi           = true;
   ```
3. Install required Arduino libraries via Library Manager:
   - `DHT sensor library` by Adafruit
   - `Adafruit Unified Sensor`
4. Select board **ESP32 Dev Module**, choose the correct COM port, and click **Upload**.
5. Once booted, the ESP32 will connect to WiFi and post telemetry every 2 seconds directly to the backend.

---

### Method B: USB Serial Ingestion (Direct USB Cable)
If your ESP32 is plugged directly into your computer via USB without WiFi:
1. In the firmware `SensorSphere_ESP32.ino`, leave `enableWiFi = false;`.
2. Upload the sketch to the ESP32.
3. In a new terminal on your computer:
   ```bash
   cd backend
   node tools/serial_ingest.js COM3 115200
   ```
   *(Replace `COM3` with your ESP32's assigned Windows COM port; the script will list all available ports if none is specified).*
4. The daemon reads serial packets formatted as `DATA_JSON:{...}` and automatically forwards them to `http://localhost:3001/api/readings`.

---

## 4. Development & Simulated Telemetry Feeder

If you want to test and demo the dashboard before powering on physical hardware:
1. Open the web dashboard at `http://localhost:5173`.
2. Look at the top navigation bar:
   - Use the **SIM FEEDER** dropdown to pick a scenario:
     - `Normal` — Optimal motor operation
     - `Overheat` — Cooling failure test (>35°C warning, >45°C critical)
     - `Bearing Failure` — Vibration shock test (>500mg warning, >1200mg critical)
     - `Gas Leak` — Fume accumulation (>800 ADC warning, >1600 ADC critical)
     - `Sensor Dropout` — Intermittent bus wiring fault
   - Click the **FEED** button to start streaming live telemetry.
3. Watch the sparklines, gauge indicators, alert triggers, and maintenance evidence update in real time.
4. Click **STOP** anytime. Simulated data is explicitly flagged with `source: "simulation"` in the database and UI so it is never confused with hardware measurements.

---

## 5. Troubleshooting

| Symptom | Cause | Solution |
|---|---|---|
| `MPU WHO_AM_I = 0x0` or `I2C communication failed` | Loose SDA/SCL wires or wrong address | Check SDA on GPIO 21 and SCL on GPIO 22. Ensure 3.3V is supplied. |
| `DHT11: No valid reading` | Missing pullup or loose pin | Check data wire on GPIO 4. Verify 4.7k–10k pullup resistor between GPIO 4 and 3.3V. |
| `Gas ADC stays at 0 or 4095` | Loose pin or wrong channel | Check analog output on GPIO 34. Allow 3 minutes for the internal heater to preheat. |
| `Browser shows HARDWARE OFFLINE` | Telemetry timeout (>60s) | Check if ESP32 is powered on and publishing. In serial mode, verify `serial_ingest.js` is running. |
