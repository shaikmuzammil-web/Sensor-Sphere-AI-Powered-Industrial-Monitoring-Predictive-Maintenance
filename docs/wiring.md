# SensorSphere — Hardware Wiring & Pin Configuration

This document specifies the exact physical wiring between the **ESP32 DevKit V1** microcontroller, sensors, actuators, and power rails.

---

## 1. GPIO Pin Assignment Summary

All hardware assignments retain your existing firmware configuration:

| Component | Pin / Channel | ESP32 GPIO | Electrical Specs / Signal Type |
|---|---|---|---|
| **DHT11 Data** | Single-bus Data | **GPIO 4** | Digital bidirectional (requires 4.7kΩ–10kΩ pull-up to 3.3V) |
| **MQ Gas Sensor** | Analog Output (AO) | **GPIO 34** | Analog input (ADC1_CH6, 0–3.3V, 12-bit ADC: 0–4095) |
| **MPU-6500 SDA** | I²C Serial Data | **GPIO 21** | Digital I²C (3.3V, Address 0x68) |
| **MPU-6500 SCL** | I²C Serial Clock | **GPIO 22** | Digital I²C (100 kHz standard clock) |
| **Blue LED** | System / Power Active | **GPIO 18** | Digital Output (Active HIGH, 220Ω–330Ω current limiting resistor) |
| **Red LED** | Warning / Alarm State | **GPIO 19** | Digital Output (Active HIGH, 220Ω–330Ω current limiting resistor) |
| **Green LED** | Normal Operation | **GPIO 23** | Digital Output (Active HIGH, 220Ω–330Ω current limiting resistor) |
| **Yellow LED** | Sensor Fault Indicator | **GPIO 26** | Digital Output (Active HIGH, 220Ω–330Ω current limiting resistor) |
| **Active Buzzer** | Audible Alarm | **GPIO 25** | Digital Output (Active HIGH, 5V or 3.3V transistor driven) |

---

## 2. Sensor Connections & Power Architecture

### A. DHT11 (Temperature & Humidity)
- **VCC**: Connect to ESP32 **3.3V** (or 5V if using a 5V breakout board with onboard level shifter).
- **GND**: Connect to common **GND**.
- **DATA**: Connect to **GPIO 4**.
- **Pull-up Resistor**: Place a 4.7 kΩ to 10 kΩ resistor between **DATA (GPIO 4)** and **3.3V**. Many 3-pin modules already have this resistor mounted on the PCB.

### B. MQ Gas Sensor (e.g. MQ-2 / MQ-135 / MQ-7)
- **VCC**: Connect to **5V (VIN)** pin. MQ heater coils require a stable 5.0V power source drawing ~150–180 mA. Do not power the heater directly from the ESP32's 3.3V rail.
- **GND**: Connect to common **GND**.
- **AO (Analog Out)**: Connect to **GPIO 34**.
  > **Note**: GPIO 34 is on ESP32 ADC1. Since ADC1 is separate from the WiFi subsystem, readings do not conflict with active WiFi transmissions. Ensure the analog voltage into GPIO 34 does not exceed 3.3V (most modules output 0.1V–3.3V under standard load).

### C. MPU-6500 / MPU-6050 (Accelerometer / Gyroscope)
- **VCC**: Connect to **3.3V** pin.
- **GND**: Connect to common **GND**.
- **SDA**: Connect to **GPIO 21**.
- **SCL**: Connect to **GPIO 22**.
- **AD0**: Tie to **GND** for default I²C address `0x68` (or 3.3V for address `0x69`).

---

## 3. Actuator Connections & Output Protection

### Status LEDs
Connect each LED anode (+) through a 220Ω or 330Ω series resistor to the designated ESP32 GPIO pin. Connect the cathode (-) to **GND**:
- **Blue LED**: Anode -> 220Ω -> GPIO 18
- **Red LED**: Anode -> 220Ω -> GPIO 19
- **Green LED**: Anode -> 220Ω -> GPIO 23
- **Yellow LED**: Anode -> 220Ω -> GPIO 26

### Active Buzzer
- **Positive (+)**: Connect to **GPIO 25**.
- **Negative (-)**: Connect to **GND**.
*(For high-current buzzers, use an NPN transistor like 2N2222 with base resistor on GPIO 25).*

---

## 4. Hardware Verification Checklist

1. **Common Ground**: Ensure the ESP32 GND, sensor GNDs, and any external 5V power supply grounds are connected together.
2. **I²C Detection**: Run the I²C scanner sketch or check serial monitor output: MPU-6500 reports WHO_AM_I `0x70` or `0x68`.
3. **MQ Sensor Warm-up**: Allow the MQ sensor to preheat for at least 2–5 minutes before evaluating ambient baseline ADC values.
