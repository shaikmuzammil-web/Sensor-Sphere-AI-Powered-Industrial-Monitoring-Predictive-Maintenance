/*
 ==============================================================================
  SensorSphere — Industrial IoT Edge Monitoring Firmware
  Hardware: ESP32 DevKit V1
  Sensors: DHT11 (GPIO 4), MQ Gas (GPIO 34), MPU-6500 (I2C: GPIO 21 SDA, 22 SCL)
  Actuators: Blue LED (18), Red LED (19), Green LED (23), Yellow LED (26), Buzzer (25)
 ==============================================================================
*/

#include <Arduino.h>
#include <Wire.h>
#include <DHT.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <time.h>
#include <math.h>

// =============================================
// NETWORK & BACKEND CONFIGURATION
// Configure these for your local network
// =============================================
const char* WIFI_SSID     = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

// Backend endpoint (e.g. your PC's local IP running the backend)
const char* BACKEND_URL   = "http://192.168.1.100:3001/api/readings";
const char* API_KEY       = "sensorsphere_secret_key_dev";
const char* DEVICE_ID     = "SensorSphere-ESP32-01";

// Set to true to attempt WiFi connection; false for USB Serial-only operation
bool enableWiFi = false;

// =============================================
// HARDWARE PIN ASSIGNMENTS (PRESERVED EXACTLY)
// =============================================
#define DHT_PIN       4
#define DHT_TYPE      DHT11

#define MQ_PIN        34

#define LED_BLUE      18
#define LED_RED       19
#define LED_GREEN     23
#define LED_YELLOW    26
#define BUZZER_PIN    25

#define MPU_SDA       21
#define MPU_SCL       22
#define MPU_ADDR      0x68
#define PWR_MGMT_1    0x6B
#define ACCEL_XOUT_H  0x3B
#define WHO_AM_I      0x75

// =============================================
// LOCAL ALARM THRESHOLDS
// (Can also be adjusted via server config)
// =============================================
#define GAS_THRESHOLD       800
#define TEMP_THRESHOLD      35.0
#define VIBRATION_THRESHOLD 500.0

DHT dht(DHT_PIN, DHT_TYPE);

bool mpuAvailable = false;
int16_t accelX = 0, accelY = 0, accelZ = 0;
float vibrationMg = 0.0;

unsigned long lastRead = 0;
const unsigned long READ_INTERVAL = 2000; // 2 seconds sample rate
unsigned long sequenceNumber = 0;

// NTP Time Configuration
const char* ntpServer = "pool.ntp.org";
const long  gmtOffset_sec = 0;
const int   daylightOffset_sec = 0;
bool timeSynchronized = false;

// ---------------------------------------------
// MPU6500 Register Functions
// ---------------------------------------------
bool readMPURegister(uint8_t reg, uint8_t &value) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(reg);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom((uint8_t)MPU_ADDR, (uint8_t)1) != 1) return false;
  value = Wire.read();
  return true;
}

bool writeMPURegister(uint8_t reg, uint8_t value) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(reg);
  Wire.write(value);
  return Wire.endTransmission() == 0;
}

bool initMPU() {
  uint8_t id = 0;
  if (!readMPURegister(WHO_AM_I, id)) {
    Serial.println(F("[MPU] I2C communication failed"));
    return false;
  }

  Serial.print(F("[MPU] WHO_AM_I = 0x"));
  Serial.println(id, HEX);

  // MPU6500 normally reports 0x70. MPU6050 reports 0x68. MPU9250 reports 0x71.
  if (id != 0x70 && id != 0x68 && id != 0x71 && id != 0x73) {
    Serial.println(F("[MPU] Warning: unexpected MPU WHO_AM_I register"));
  }

  // Wake up sensor from sleep
  if (!writeMPURegister(PWR_MGMT_1, 0x00)) {
    Serial.println(F("[MPU] Wake-up command failed"));
    return false;
  }

  delay(100);
  return true;
}

bool readMPU() {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(ACCEL_XOUT_H);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom((uint8_t)MPU_ADDR, (uint8_t)6) != 6) return false;

  accelX = (int16_t)((Wire.read() << 8) | Wire.read());
  accelY = (int16_t)((Wire.read() << 8) | Wire.read());
  accelZ = (int16_t)((Wire.read() << 8) | Wire.read());

  // Default +/-2g accelerometer scale: 16384 LSB/g
  float ax = accelX / 16384.0f;
  float ay = accelY / 16384.0f;
  float az = accelZ / 16384.0f;

  float magnitude = sqrt(ax * ax + ay * ay + az * az);
  // Approximate deviation from 1g baseline in milli-g (mg)
  vibrationMg = fabs(magnitude - 1.0f) * 1000.0f;

  return true;
}

// ---------------------------------------------
// LED & Alarm Control
// ---------------------------------------------
void setLEDs(bool blue, bool red, bool green, bool yellow) {
  digitalWrite(LED_BLUE, blue ? HIGH : LOW);
  digitalWrite(LED_RED, red ? HIGH : LOW);
  digitalWrite(LED_GREEN, green ? HIGH : LOW);
  digitalWrite(LED_YELLOW, yellow ? HIGH : LOW);
}

// ---------------------------------------------
// WiFi Management
// ---------------------------------------------
void setupWiFi() {
  if (!enableWiFi) {
    Serial.println(F("[WIFI] Running in USB Serial Ingestion mode (WiFi disabled)."));
    return;
  }

  Serial.print(F("[WIFI] Connecting to: "));
  Serial.println(WIFI_SSID);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 15) {
    delay(500);
    Serial.print(F("."));
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println(F("\n[WIFI] Connected successfully!"));
    Serial.print(F("[WIFI] IP Address: "));
    Serial.println(WiFi.localIP());

    // Configure NTP
    configTime(gmtOffset_sec, daylightOffset_sec, ntpServer);
    struct tm timeinfo;
    if (getLocalTime(&timeinfo, 2000)) {
      timeSynchronized = true;
      Serial.println(F("[NTP] Time synchronized successfully"));
    }
  } else {
    Serial.println(F("\n[WIFI] Connection failed. Falling back to local USB Serial mode."));
  }
}

// ---------------------------------------------
// HTTP POST Telemetry Sender
// ---------------------------------------------
void sendTelemetryHTTP(const String &jsonPayload) {
  if (WiFi.status() != WL_CONNECTED) return;

  HTTPClient http;
  http.begin(BACKEND_URL);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-API-Key", API_KEY);
  http.setTimeout(2000); // 2 second timeout to prevent blocking loop

  int httpResponseCode = http.POST(jsonPayload);
  if (httpResponseCode > 0) {
    if (httpResponseCode >= 200 && httpResponseCode < 300) {
      // Success
    } else {
      Serial.printf("[HTTP] Server responded with code: %d\n", httpResponseCode);
    }
  } else {
    Serial.printf("[HTTP] Failed to POST: %s\n", http.errorToString(httpResponseCode).c_str());
  }
  http.end();
}

// =============================================
// SETUP
// =============================================
void setup() {
  Serial.begin(115200);
  delay(100);

  pinMode(MQ_PIN, INPUT);

  pinMode(LED_BLUE, OUTPUT);
  pinMode(LED_RED, OUTPUT);
  pinMode(LED_GREEN, OUTPUT);
  pinMode(LED_YELLOW, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);

  digitalWrite(BUZZER_PIN, LOW);
  setLEDs(false, false, false, false);

  dht.begin();

  Wire.begin(MPU_SDA, MPU_SCL);
  Wire.setClock(100000);

  Serial.println();
  Serial.println(F("============================================="));
  Serial.println(F("   SensorSphere — ESP32 Industrial Monitor   "));
  Serial.println(F("============================================="));

  mpuAvailable = initMPU();
  if (mpuAvailable) {
    Serial.println(F("[SYS] MPU6500 sensor initialized OK"));
  } else {
    Serial.println(F("[SYS] MPU6500 failed! Check wiring (SDA=21, SCL=22)"));
  }

  // Turn on Blue LED to indicate system power
  digitalWrite(LED_BLUE, HIGH);

  // Connect to WiFi if enabled
  setupWiFi();
}

// =============================================
// MAIN LOOP
// =============================================
void loop() {
  if (millis() - lastRead < READ_INTERVAL) {
    return;
  }
  lastRead = millis();
  sequenceNumber++;

  // 1. Read DHT11
  float temperature = dht.readTemperature();
  float humidity = dht.readHumidity();
  bool dhtOK = !isnan(temperature) && !isnan(humidity);

  // 2. Read MQ Gas Sensor
  int gasADC = analogRead(MQ_PIN);

  // 3. Read MPU6500
  bool mpuOK = mpuAvailable && readMPU();

  // 4. Threshold Assessment
  bool gasAlert = (gasADC >= GAS_THRESHOLD);
  bool tempAlert = (dhtOK && temperature >= TEMP_THRESHOLD);
  bool vibrationAlert = (mpuOK && vibrationMg >= VIBRATION_THRESHOLD);

  bool sensorFault = (!dhtOK || !mpuOK);
  bool warning = (gasAlert || tempAlert || vibrationAlert);

  // 5. Local Hardware Indicator Control
  if (sensorFault || warning) {
    setLEDs(true, warning, false, sensorFault);
    digitalWrite(BUZZER_PIN, HIGH);
  } else {
    setLEDs(true, false, true, false);
    digitalWrite(BUZZER_PIN, LOW);
  }

  // 6. Build ISO Timestamp (or empty if offline clock not synced)
  char timestampBuf[32] = "";
  if (timeSynchronized) {
    struct tm timeinfo;
    if (getLocalTime(&timeinfo, 100)) {
      strftime(timestampBuf, sizeof(timestampBuf), "%Y-%m-%dT%H:%M:%SZ", &timeinfo);
    }
  }

  // 7. Construct Validated JSON Payload
  // Distinguishes null vs zero properly for disconnected sensors
  String json = "{";
  json += "\"device_id\":\"" + String(DEVICE_ID) + "\",";
  json += "\"sequence\":" + String(sequenceNumber) + ",";
  json += "\"source\":\"hardware\",";
  
  if (strlen(timestampBuf) > 0) {
    json += "\"timestamp\":\"" + String(timestampBuf) + "\",";
  } else {
    json += "\"timestamp\":null,";
  }

  // DHT11 fields
  json += "\"dht_available\":" + String(dhtOK ? "true" : "false") + ",";
  if (dhtOK) {
    json += "\"temperature_c\":" + String(temperature, 1) + ",";
    json += "\"humidity_percent\":" + String(humidity, 1) + ",";
  } else {
    json += "\"temperature_c\":null,";
    json += "\"humidity_percent\":null,";
  }

  // Gas fields
  json += "\"gas_available\":true,";
  json += "\"gas_adc\":" + String(gasADC) + ",";

  // MPU6500 fields
  json += "\"mpu_available\":" + String(mpuOK ? "true" : "false") + ",";
  if (mpuOK) {
    json += "\"accel_x\":" + String(accelX) + ",";
    json += "\"accel_y\":" + String(accelY) + ",";
    json += "\"accel_z\":" + String(accelZ) + ",";
    json += "\"vibration_mg\":" + String(vibrationMg, 1) + ",";
  } else {
    json += "\"accel_x\":null,";
    json += "\"accel_y\":null,";
    json += "\"accel_z\":null,";
    json += "\"vibration_mg\":null,";
  }

  // Machine status summary from edge
  String edgeStatus = "NORMAL";
  if (sensorFault) edgeStatus = "SENSOR_FAULT";
  else if (warning) edgeStatus = "WARNING";
  json += "\"edge_status\":\"" + edgeStatus + "\"";

  json += "}";

  // 8. Output to Serial
  // Output a clear, parseable JSON tag line for the USB serial ingestion daemon
  Serial.print(F("DATA_JSON:"));
  Serial.println(json);

  // Also print clean operator diagnostic log
  Serial.printf("[EDGE] Seq:%lu | T:%s°C | H:%s%% | Gas:%d | Vib:%smg | State:%s\n",
    sequenceNumber,
    dhtOK ? String(temperature, 1).c_str() : "ERR",
    dhtOK ? String(humidity, 1).c_str() : "ERR",
    gasADC,
    mpuOK ? String(vibrationMg, 1).c_str() : "ERR",
    edgeStatus.c_str()
  );

  // 9. Send over WiFi HTTP if connected
  if (enableWiFi && WiFi.status() == WL_CONNECTED) {
    sendTelemetryHTTP(json);
  }
}
