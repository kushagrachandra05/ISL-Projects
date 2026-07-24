// serial.js
//
// SERIAL MODE
// -----------
// This is the "hardware-ready, not yet hardware-tested" half of the
// telemetry pipeline. It uses the Web Serial API to open a connection to a
// microcontroller (the WeGyanik kit board, once you've inspected its
// firmware) and feeds parsed packets into the exact same
// telemetryState.addPacket()/bus.emit('packet', ...) path that the
// simulator uses. Every other module in the app - charts, map, orientation,
// fault code, CSV export - cannot tell the difference between a packet that
// came from here and one that came from the simulator, by design.
//
// PLACEHOLDER WIRE FORMAT
// ------------------------
// We don't have the actual firmware yet, so this assumes a simple,
// human-readable CSV-over-serial line format, one packet per line,
// terminated with '\n':
//
//   packetNumber,missionTime,altitude,pressure,temperature,batteryVoltage,
//   descentRate,gpsLat,gpsLon,gpsAlt,gpsSats,roll,pitch,yaw
//
// e.g.  "42,18.50,120.3,995.10,21.4,7.98,1.2,26.44991,80.33195,121.0,7,0.4,-1.1,88.2\n"
//
// This is deliberately the SAME set of container fields the simulator
// produces, in a fixed column order, so switching between simulation and
// real hardware requires no changes anywhere except this file.
//
// THIS IS THE ONLY FILE YOU SHOULD NEED TO EDIT once you've inspected the
// real microcontroller's output. If the real format is different (extra
// fields, different order, binary framing, a different delimiter, JSON,
// etc.), rewrite parseLine() below - it is intentionally kept as one small,
// isolated function for exactly this reason.

import { bus } from './bus.js';
import { telemetryState } from './state.js';

function parseLine(line) {
  const parts = line.trim().split(',');
  if (parts.length < 14) {
    throw new Error(`Expected 14 comma-separated fields, got ${parts.length}`);
  }

  const [
    packetNumber, missionTime, altitude, pressure, temperature,
    batteryVoltage, descentRate, gpsLat, gpsLon, gpsAlt, gpsSats,
    roll, pitch, yaw,
  ] = parts.map(Number);

  if (Number.isNaN(packetNumber) || Number.isNaN(missionTime)) {
    throw new Error('Non-numeric packet number or mission time');
  }

  // Serial packets don't carry a mission-phase label from the board (the
  // firmware may not track this) - we derive a rough phase locally from
  // descent rate / altitude trend so downstream displays still have
  // something sensible to show. This is intentionally simple; replace with
  // a real phase field from firmware if/when the board reports one.
  const missionState = inferMissionState(altitude, descentRate);

  const flags = { ...telemetryState.flags };

  return {
    packetNumber,
    missionTime,
    missionState,
    source: 'serial',
    container: {
      altitude, pressure, temperature, batteryVoltage, descentRate,
      gpsLat, gpsLon, gpsAlt, gpsSats, roll, pitch, yaw,
    },
    payload: {
      // The placeholder wire format above carries container telemetry
      // only. Extend parseLine (and the column list) once the firmware
      // also reports payload-side sensors.
      altitude, temperature, batteryVoltage,
    },
    flags,
  };
}

let lastAltitude = 0;
function inferMissionState(altitude, descentRate) {
  let state = 'ASCENT';
  if (altitude < 1) state = 'PRELAUNCH';
  else if (descentRate > 1) state = altitude < 5 ? 'LANDED' : 'DESCENT';
  else if (altitude >= lastAltitude) state = 'ASCENT';
  else state = 'APOGEE';
  lastAltitude = altitude;
  return state;
}

export class SerialManager {
  constructor() {
    this.port = null;
    this.reader = null;
    this.keepReading = false;
    this.lineBuffer = '';
  }

  isSupported() {
    return 'serial' in navigator;
  }

  async connect(baudRate = 115200) {
    if (!this.isSupported()) {
      throw new Error('Web Serial API is not available in this browser. Use Chrome or Edge over HTTPS or localhost.');
    }

    this.port = await navigator.serial.requestPort();
    await this.port.open({ baudRate });

    telemetryState.reset();
    telemetryState.activeSource = 'serial';
    telemetryState.telemetryRunning = true;
    telemetryState.missionStartWallClock = Date.now();
    bus.emit('event', { type: 'SERIAL CONNECTED', detail: `Baud ${baudRate}` });
    bus.emit('event', { type: 'TELEMETRY STARTED', detail: 'Serial mode' });

    this.keepReading = true;
    this.readLoop(); // not awaited - runs in the background until disconnect()
  }

  async readLoop() {
    const textDecoder = new TextDecoderStream();
    const readableStreamClosed = this.port.readable.pipeTo(textDecoder.writable);
    this.reader = textDecoder.readable.getReader();

    try {
      while (this.keepReading) {
        const { value, done } = await this.reader.read();
        if (done) break;
        if (value) this.handleChunk(value);
      }
    } catch (err) {
      bus.emit('event', { type: 'FAULT DETECTED', detail: `Serial read error: ${err.message}` });
      console.error('[serial] read loop error:', err);
    } finally {
      this.reader.releaseLock();
      await readableStreamClosed.catch(() => {});
    }
  }

  handleChunk(chunk) {
    this.lineBuffer += chunk;
    const lines = this.lineBuffer.split('\n');
    this.lineBuffer = lines.pop(); // last element may be an incomplete line

    for (const rawLine of lines) {
      if (!rawLine.trim()) continue;
      try {
        const packet = parseLine(rawLine);
        telemetryState.addPacket(packet);
        bus.emit('packet', packet);
      } catch (err) {
        console.warn('[serial] failed to parse line:', rawLine, err.message);
        // A malformed line should not crash the session - skip it and
        // keep listening for the next one.
      }
    }
  }

  async disconnect() {
    this.keepReading = false;
    telemetryState.telemetryRunning = false;
    try {
      if (this.reader) await this.reader.cancel();
      if (this.port) await this.port.close();
    } catch (err) {
      console.warn('[serial] error while closing port:', err);
    }
    bus.emit('event', { type: 'TELEMETRY STOPPED', detail: 'Serial mode' });
  }
}

export const serialManager = new SerialManager();
