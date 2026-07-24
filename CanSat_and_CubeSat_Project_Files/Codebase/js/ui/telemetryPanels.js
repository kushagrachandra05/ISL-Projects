// telemetryPanels.js
//
// Renders the Container Telemetry and Payload Telemetry panels, and the
// fault annunciator. Pure DOM rendering - all values come from packets
// received over the bus, nothing is computed here except display
// formatting and simple "is this value in a healthy range" checks used to
// tint numbers red.

import { bus } from '../telemetry/bus.js';
import { computeFaultCode } from '../telemetry/faults.js';
import { telemetryState } from '../telemetry/state.js';

const CONTAINER_FIELDS = [
  { key: 'altitude', label: 'Altitude (m)', decimals: 1 },
  { key: 'pressure', label: 'Pressure (hPa)', decimals: 2 },
  { key: 'temperature', label: 'Temp (C)', decimals: 1 },
  { key: 'batteryVoltage', label: 'Battery (V)', decimals: 2, warn: (v) => v < 7.0 },
  { key: 'descentRate', label: 'Descent Rate (m/s)', decimals: 2, warn: (v) => v > 0 && (v < 8 || v > 10) },
  { key: 'gpsLat', label: 'GPS Latitude', decimals: 6 },
  { key: 'gpsLon', label: 'GPS Longitude', decimals: 6 },
  { key: 'gpsAlt', label: 'GPS Altitude (m)', decimals: 1 },
  { key: 'gpsSats', label: 'GPS Satellites', decimals: 0, warn: (v) => v < 4 },
  { key: 'roll', label: 'Roll (deg)', decimals: 1 },
  { key: 'pitch', label: 'Pitch (deg)', decimals: 1 },
  { key: 'yaw', label: 'Yaw (deg)', decimals: 1 },
];

const PAYLOAD_FIELDS = [
  { key: 'altitude', label: 'Payload Altitude (m)', decimals: 1 },
  { key: 'temperature', label: 'Payload Temp (C)', decimals: 1 },
  { key: 'batteryVoltage', label: 'Payload Battery (V)', decimals: 2, warn: (v) => v < 6.8 },
];

function buildFieldElements(container, fields) {
  container.innerHTML = '';
  const valueEls = {};
  fields.forEach((f) => {
    const el = document.createElement('div');
    el.className = 'telemetry-field';
    el.innerHTML = `<label>${f.label}</label><span class="value mono-value">--</span>`;
    container.appendChild(el);
    valueEls[f.key] = el.querySelector('.value');
  });
  return valueEls;
}

export function initTelemetryPanels() {
  const containerEl = document.getElementById('containerTelemetry');
  const payloadEl = document.getElementById('payloadTelemetry');

  const containerValueEls = buildFieldElements(containerEl, CONTAINER_FIELDS);
  const payloadValueEls = buildFieldElements(payloadEl, PAYLOAD_FIELDS);

  const faultDigitEls = Array.from(document.querySelectorAll('.fault-digit'));
  const faultCodeEl = document.getElementById('faultCode');
  const faultDescList = document.getElementById('faultDescriptions');

  bus.on('packet', (packet) => {
    CONTAINER_FIELDS.forEach((f) => {
      const raw = packet.container[f.key];
      const el = containerValueEls[f.key];
      el.textContent = f.decimals === 0 ? raw : raw.toFixed(f.decimals);
      el.classList.toggle('out-of-range', !!(f.warn && f.warn(raw)));
    });

    PAYLOAD_FIELDS.forEach((f) => {
      const raw = packet.payload[f.key];
      const el = payloadValueEls[f.key];
      el.textContent = raw.toFixed(f.decimals);
      el.classList.toggle('out-of-range', !!(f.warn && f.warn(raw)));
    });

    updateFaultDisplay(packet, faultDigitEls, faultCodeEl, faultDescList);
  });

  // Also refresh the fault display when flags change without a new packet
  // (e.g. a debug toggle is flipped while telemetry is stopped).
  bus.on('flagsChanged', () => {
    if (telemetryState.current) {
      updateFaultDisplay(telemetryState.current, faultDigitEls, faultCodeEl, faultDescList);
    }
  });
}

function updateFaultDisplay(packet, faultDigitEls, faultCodeEl, faultDescList) {
  const result = computeFaultCode(packet, telemetryState.flags);

  faultDigitEls.forEach((el, i) => {
    const isFault = result.digits[i] === 1;
    el.classList.toggle('is-fault', isFault);
    el.querySelector('.fault-digit-value').textContent = result.digits[i];
  });

  faultCodeEl.textContent = result.code;

  faultDescList.innerHTML = '';
  result.descriptions.forEach((desc) => {
    const li = document.createElement('li');
    li.textContent = desc;
    li.className = desc === 'ALL SYSTEMS NOMINAL' ? 'item-nominal' : 'item-fault';
    faultDescList.appendChild(li);
  });

  // Also drive the header's mission-state fault pill via a bus event so
  // controlbar.js (which owns the header) can react without this module
  // reaching into header DOM directly.
  bus.emit('faultUpdated', result);
}
