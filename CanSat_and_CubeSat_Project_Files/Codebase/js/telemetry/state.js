// state.js
//
// This module owns the single "source of truth" for the mission:
//   - the full telemetry packet history (used for CSV export & charts)
//   - the current packet
//   - the mission flags that the operator's commands set (separation,
//     parachute, debug fault-injection toggles)
//   - the packet/telemetry counters shown in the header bar
//
// TELEMETRY PACKET SCHEMA
// -----------------------
// Every packet, whether it comes from the simulator or from the serial
// parser, is normalized to exactly this shape before it is ever emitted on
// the bus. This is the contract the rest of the app is written against.
//
// {
//   packetNumber: number,          // monotonically increasing counter
//   missionTime:  number,          // seconds since telemetry start
//   missionState: string,          // 'PRELAUNCH'|'ASCENT'|'APOGEE'|'DESCENT'
//                                  // |'PARACHUTE'|'LANDED'
//   source: 'sim' | 'serial',
//   container: {
//     altitude:        number,     // metres above ground level
//     pressure:        number,     // hPa
//     temperature:     number,     // degrees C
//     batteryVoltage:  number,     // volts
//     descentRate:     number,     // m/s, positive = descending
//     gpsLat:          number,     // decimal degrees
//     gpsLon:          number,     // decimal degrees
//     gpsAlt:          number,     // metres
//     gpsSats:         number,     // satellite count
//     roll:            number,     // degrees
//     pitch:           number,     // degrees
//     yaw:             number      // degrees
//   },
//   payload: {
//     altitude:        number,
//     temperature:     number,
//     batteryVoltage:  number
//   },
//   flags: {
//     separationCommanded:  boolean,  // operator has sent the command
//     separationOk:         boolean,  // separation actually succeeded
//     parachuteCommanded:   boolean,
//     parachuteActive:      boolean,
//     gpsForcedDown:        boolean,  // debug: force GPS fault
//     descentForcedFault:   boolean,  // debug: force descent-rate fault
//     separationForcedFail: boolean   // debug: force separation fault
//   }
// }
//
// Everything downstream (charts, map, orientation, fault code, CSV export)
// reads from this shape only. If you ever change the packet format (e.g. to
// match real firmware), this is the one comment block to update, plus
// serial.js's parser.

const MAX_HISTORY = 20000; // bounds memory for very long demo sessions

export const telemetryState = {
  history: [],
  current: null,
  packetCount: 0,
  telemetryRunning: false,
  activeSource: null, // 'sim' | 'serial'
  missionStartWallClock: null, // Date.now() when telemetry was last started
  pcTimeSyncedAt: null,

  flags: {
    separationCommanded: false,
    separationOk: false,
    parachuteCommanded: false,
    parachuteActive: false,
    gpsForcedDown: false,
    descentForcedFault: false,
    separationForcedFail: false,
  },

  reset() {
    this.history = [];
    this.current = null;
    this.packetCount = 0;
    this.flags = {
      separationCommanded: false,
      separationOk: false,
      parachuteCommanded: false,
      parachuteActive: false,
      gpsForcedDown: false,
      descentForcedFault: false,
      separationForcedFail: false,
    };
  },

  addPacket(packet) {
    this.current = packet;
    this.packetCount += 1;
    this.history.push(packet);
    if (this.history.length > MAX_HISTORY) {
      this.history.shift();
    }
  },
};
