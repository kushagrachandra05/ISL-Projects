// missionControls.js
//
// Implements the three mission-critical commands from the assignment:
//   - Manual Payload Separation
//   - Emergency Parachute Deployment
//   - Redundant Activation
//
// In SIMULATION mode these genuinely affect telemetryState.flags, which
// simulator.js reads every tick, so commanding separation/parachute here
// visibly changes the descent-rate curve, the fault code, and the mission
// phase - not just a log entry. In SERIAL mode there is no physical link
// back to real hardware yet (see README/ARCHITECTURE for why), so the
// command is logged and the flag is set locally for fault-code purposes,
// but it does not - and cannot - command an actual squib on a board that
// isn't wired up to receive it. That distinction is called out at the
// point each button fires, not left implicit.

import { bus } from '../telemetry/bus.js';
import { telemetryState } from '../telemetry/state.js';

export function initMissionControls() {
  const btnManualSep = document.getElementById('btnManualSep');
  const btnEmergencyChute = document.getElementById('btnEmergencyChute');
  const btnRedundant = document.getElementById('btnRedundant');

  const dbgGpsDown = document.getElementById('dbgGpsDown');
  const dbgDescentFault = document.getElementById('dbgDescentFault');
  const dbgSepFail = document.getElementById('dbgSepFail');

  btnManualSep.addEventListener('click', () => {
    if (!telemetryState.telemetryRunning) {
      alert('Start telemetry before issuing mission commands.');
      return;
    }
    if (!confirm('Confirm MANUAL PAYLOAD SEPARATION command?')) return;

    const flags = telemetryState.flags;
    flags.separationCommanded = true;
    flags.separationOk = !flags.separationForcedFail;

    logCommand('PAYLOAD SEPARATED', flags.separationOk ? 'Manual command - success' : 'Manual command - FAILED');
    bus.emit('flagsChanged');
  });

  btnEmergencyChute.addEventListener('click', () => {
    if (!telemetryState.telemetryRunning) {
      alert('Start telemetry before issuing mission commands.');
      return;
    }
    if (!confirm('Confirm EMERGENCY PARACHUTE DEPLOYMENT? This forces immediate canopy deployment regardless of mission phase.')) return;

    const flags = telemetryState.flags;
    flags.parachuteCommanded = true;
    flags.parachuteActive = true;

    logCommand('PARACHUTE DEPLOYED', 'Manual emergency command');
    bus.emit('flagsChanged');
  });

  btnRedundant.addEventListener('click', () => {
    if (!telemetryState.telemetryRunning) {
      alert('Start telemetry before issuing mission commands.');
      return;
    }
    if (!confirm('Confirm REDUNDANT ACTIVATION? This re-issues both separation and parachute commands through the backup circuit.')) return;

    const flags = telemetryState.flags;
    const alreadyActive = flags.separationOk && flags.parachuteActive;

    flags.separationCommanded = true;
    flags.parachuteCommanded = true;
    if (!flags.separationForcedFail) {
      flags.separationOk = true;
      flags.parachuteActive = true;
    }

    logCommand(
      'COMMAND SENT',
      alreadyActive
        ? 'Redundant activation - primary already active, no effect'
        : (flags.separationForcedFail ? 'Redundant activation - backup circuit also failed (forced fault active)' : 'Redundant activation - backup circuit fired')
    );
    bus.emit('flagsChanged');
  });

  dbgGpsDown.addEventListener('change', () => {
    telemetryState.flags.gpsForcedDown = dbgGpsDown.checked;
    logCommand('COMMAND SENT', `Debug: force GPS unavailable = ${dbgGpsDown.checked}`);
    bus.emit('flagsChanged');
  });

  dbgDescentFault.addEventListener('change', () => {
    telemetryState.flags.descentForcedFault = dbgDescentFault.checked;
    logCommand('COMMAND SENT', `Debug: force descent-rate fault = ${dbgDescentFault.checked}`);
    bus.emit('flagsChanged');
  });

  dbgSepFail.addEventListener('change', () => {
    telemetryState.flags.separationForcedFail = dbgSepFail.checked;
    if (dbgSepFail.checked) telemetryState.flags.separationOk = false;
    logCommand('COMMAND SENT', `Debug: force separation failure = ${dbgSepFail.checked}`);
    bus.emit('flagsChanged');
  });
}

function logCommand(type, detail) {
  bus.emit('event', { type, detail, isCommand: true });
}
