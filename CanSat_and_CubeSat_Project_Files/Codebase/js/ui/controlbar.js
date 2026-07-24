// controlbar.js
//
// Wires the top control bar and the header status readouts. This module
// owns: connection status pill, mission-state badge, packet counter,
// elapsed-time clock, the phase-progress strip, and the Start/Stop/Export/
// Sync/Reset buttons.

import { bus } from '../telemetry/bus.js';
import { telemetryState } from '../telemetry/state.js';
import { simulator } from '../telemetry/simulator.js';
import { serialManager } from '../telemetry/serial.js';
import { exportCsv } from '../export/csv.js';
import { exportAllGraphs } from '../export/graphExport.js';

const PHASE_ORDER = ['PRELAUNCH', 'ASCENT', 'APOGEE', 'DESCENT', 'PARACHUTE', 'LANDED'];

export function initControlBar() {
  const btnStart = document.getElementById('btnStart');
  const btnStop = document.getElementById('btnStop');
  const btnExportCsv = document.getElementById('btnExportCsv');
  const btnExportGraph = document.getElementById('btnExportGraph');
  const btnSyncTime = document.getElementById('btnSyncTime');
  const btnResetPacket = document.getElementById('btnResetPacket');
  const sourceSim = document.getElementById('sourceSim');
  const sourceSerial = document.getElementById('sourceSerial');

  const connStatus = document.getElementById('connStatus');
  const missionStateBadge = document.getElementById('missionStateBadge');
  const packetCountEl = document.getElementById('packetCount');
  const elapsedTimeEl = document.getElementById('elapsedTime');
  const syncTimeLabel = document.getElementById('syncTimeLabel');
  const phaseNodes = Array.from(document.querySelectorAll('.phase-node'));

  function setConnStatus(text, cls) {
    connStatus.textContent = text;
    connStatus.className = `status-pill ${cls}`;
  }

  function setMissionBadge(text, cls) {
    missionStateBadge.textContent = text;
    missionStateBadge.className = `status-pill ${cls}`;
  }

  async function handleStart() {
    const useSerial = sourceSerial.checked;
    try {
      if (useSerial) {
        if (!serialManager.isSupported()) {
          alert('Web Serial API is not supported in this browser. Please use Chrome or Edge, served over HTTPS or localhost, or switch to Simulation mode.');
          return;
        }
        await serialManager.connect();
      } else {
        simulator.start();
      }
      btnStart.disabled = true;
      btnStop.disabled = false;
      sourceSim.disabled = true;
      sourceSerial.disabled = true;
      setConnStatus(useSerial ? 'SERIAL LINK UP' : 'SIMULATED', 'status-nominal');
    } catch (err) {
      console.error('[controlbar] failed to start telemetry:', err);
      bus.emit('event', { type: 'FAULT DETECTED', detail: `Start failed: ${err.message}` });
      setConnStatus('CONNECTION FAILED', 'status-fault');
    }
  }

  async function handleStop() {
    if (telemetryState.activeSource === 'serial') {
      await serialManager.disconnect();
    } else {
      simulator.stop();
    }
    btnStart.disabled = false;
    btnStop.disabled = true;
    sourceSim.disabled = false;
    sourceSerial.disabled = false;
    setConnStatus('IDLE', 'status-idle');
  }

  btnStart.addEventListener('click', handleStart);
  btnStop.addEventListener('click', handleStop);

  btnExportCsv.addEventListener('click', () => {
    if (telemetryState.history.length === 0) {
      alert('No telemetry recorded yet - start telemetry first.');
      return;
    }
    exportCsv(telemetryState.history);
    bus.emit('event', { type: 'COMMAND SENT', detail: 'CSV export generated' });
  });

  btnExportGraph.addEventListener('click', () => {
    exportAllGraphs();
    bus.emit('event', { type: 'COMMAND SENT', detail: 'Graph export generated' });
  });

  btnSyncTime.addEventListener('click', () => {
    telemetryState.pcTimeSyncedAt = new Date();
    syncTimeLabel.textContent = `PC time synced ${telemetryState.pcTimeSyncedAt.toLocaleTimeString()}`;
    bus.emit('event', { type: 'COMMAND SENT', detail: 'PC time synced' });
  });

  btnResetPacket.addEventListener('click', () => {
    if (!confirm('Reset packet counter and clear telemetry history? This cannot be undone.')) return;
    const wasRunning = telemetryState.telemetryRunning;
    if (wasRunning) {
      if (telemetryState.activeSource === 'serial') serialManager.disconnect();
      else simulator.stop();
    }
    telemetryState.reset();
    bus.emit('reset');
    bus.emit('event', { type: 'COMMAND SENT', detail: 'Packet counter reset' });
    packetCountEl.textContent = '0';
    elapsedTimeEl.textContent = 'T+00:00.0';
    setMissionBadge('STANDBY', 'status-idle');
    updatePhaseStrip(null);
    btnStart.disabled = false;
    btnStop.disabled = true;
    sourceSim.disabled = false;
    sourceSerial.disabled = false;
    setConnStatus('IDLE', 'status-idle');
  });

  function updatePhaseStrip(currentPhase) {
    const currentIndex = currentPhase ? PHASE_ORDER.indexOf(currentPhase) : -1;
    phaseNodes.forEach((node) => {
      const phase = node.dataset.phase;
      const idx = PHASE_ORDER.indexOf(phase);
      node.classList.remove('is-past', 'is-active');
      if (currentIndex === -1) return;
      if (idx < currentIndex) node.classList.add('is-past');
      if (idx === currentIndex) node.classList.add('is-active');
    });
  }

  function formatMissionTime(seconds) {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toFixed(1).padStart(4, '0');
    return `T+${m}:${s}`;
  }

  bus.on('packet', (packet) => {
    packetCountEl.textContent = telemetryState.packetCount.toString();
    elapsedTimeEl.textContent = formatMissionTime(packet.missionTime);
    setMissionBadge(packet.missionState, 'status-nominal');
    updatePhaseStrip(packet.missionState);
  });

  bus.on('faultUpdated', (result) => {
    const hasFault = result.digits.some((d) => d === 1);
    if (hasFault && telemetryState.current) {
      setMissionBadge(telemetryState.current.missionState, 'status-fault');
    }
  });
}
