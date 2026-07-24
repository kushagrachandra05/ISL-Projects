// faults.js
//
// Implements the assignment's 4-digit fault code EXACTLY as specified:
//
//   Digit 1 - Descent Rate      0 = within 8-10 m/s      1 = outside range
//   Digit 2 - GPS Availability  0 = GPS available        1 = GPS unavailable
//   Digit 3 - Payload Separation 0 = successful          1 = separation failure
//   Digit 4 - Emergency Parachute 0 = inactive            1 = activated
//
// This is a pure function: (packet, flags) -> fault result. It has no side
// effects and touches no DOM, which makes it trivial to unit-test by hand in
// the browser console (see README "How to run" section) and easy to reason
// about independently of everything else in the app.
//
// A subtlety worth flagging for your report: digit 1 only makes sense once
// the vehicle is actually descending. We only evaluate the descent-rate
// fault once the mission has left PRELAUNCH/ASCENT, otherwise a stationary
// CanSat on the pad (descent rate = 0) would permanently show a fault. This
// isn't in the brief explicitly, but it's the only reading that produces
// sensible behaviour, and we call it out here rather than silently deciding it.

export function computeFaultCode(packet, flags) {
  if (!packet) {
    return {
      code: '----',
      digits: [0, 0, 0, 0],
      descriptions: ['NO TELEMETRY'],
    };
  }

  const inDescentPhase =
    packet.missionState === 'DESCENT' ||
    packet.missionState === 'PARACHUTE' ||
    packet.missionState === 'LANDED';

  // Digit 1: descent rate
  const descentRate = packet.container.descentRate;
  const descentRateFault =
    flags.descentForcedFault ||
    (inDescentPhase && (descentRate < 8 || descentRate > 10));
  const digit1 = descentRateFault ? 1 : 0;

  // Digit 2: GPS availability
  const gpsUnavailable = flags.gpsForcedDown || packet.container.gpsSats < 4;
  const digit2 = gpsUnavailable ? 1 : 0;

  // Digit 3: payload separation
  // Only meaningful once separation has actually been commanded; before
  // that there's nothing to have failed, so we report success (0) by
  // convention until a command has been issued.
  const separationFailed =
    flags.separationForcedFail ||
    (flags.separationCommanded && !flags.separationOk);
  const digit3 = separationFailed ? 1 : 0;

  // Digit 4: emergency parachute
  const digit4 = flags.parachuteActive ? 1 : 0;

  const digits = [digit1, digit2, digit3, digit4];
  const code = digits.join('');

  const descriptions = [];
  if (digit1) descriptions.push('DESCENT RATE OUT OF RANGE');
  if (digit2) descriptions.push('GPS UNAVAILABLE');
  if (digit3) descriptions.push('SEPARATION FAILURE');
  if (digit4) descriptions.push('EMERGENCY PARACHUTE ACTIVE');
  if (descriptions.length === 0) descriptions.push('ALL SYSTEMS NOMINAL');

  return { code, digits, descriptions };
}
