// simulator.js
//
// SIMULATION MODE
// ---------------
// Generates a full plausible CanSat flight so the entire GCS can be
// demonstrated and tested with no hardware attached:
//
//   PRELAUNCH -> ASCENT -> APOGEE -> DESCENT -> (separation/parachute) ->
//   PARACHUTE -> LANDED
//
// Design principle from the assignment: "Do NOT generate telemetry using
// completely independent random values." So instead of picking a random
// number for every field every tick, every field is derived from a small
// amount of continuous internal state (mostly `missionTime` and the current
// `phase`) using simple, deliberately-approximate physical formulas, plus a
// little bit of sensor jitter layered on top. The result evolves smoothly,
// the way real telemetry would, rather than jumping around.
//
// DEMO TIME SCALE
// ----------------
// A real CanSat flight can last several minutes just for ascent. To keep a
// live classroom demo watchable, the simulator's mission clock runs faster
// than the wall clock (TIME_SCALE below). This is a demonstration
// convenience, not a claim about real flight dynamics - it's called out
// here and in the README so it's honest in your report.
//
// The simulator does NOT decide fault codes - that's faults.js's job. It
// only produces telemetry values and mission-state transitions. Manual
// Payload Separation / Emergency Parachute / Redundant Activation
// (missionControls.js) set flags on telemetryState that this simulator
// reads each tick to decide how descent rate should behave.

import { bus } from './bus.js';
import { telemetryState } from './state.js';

const TICK_MS = 250; // 4 Hz, a realistic ground-station telemetry rate
const TIME_SCALE = 4; // simulated mission-seconds per wall-clock second

// Phase boundaries, in simulated mission-time seconds.
const T_LAUNCH = 8; // liftoff after this many seconds on the pad
const T_APOGEE = 62; // apogee reached at this mission time
const APOGEE_ALTITUDE = 850; // metres
const AUTO_SEPARATION_DELAY = 3; // auto-separate this long after apogee
// if the operator hasn't already commanded it manually

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function jitter(magnitude) {
  return (Math.random() - 0.5) * 2 * magnitude;
}

// Simple barometric approximation: pressure falls off with altitude.
// (Not aiming for aerospace-grade accuracy - just a believable curve.)
function pressureForAltitude(altitudeM) {
  const seaLevelHpa = 1013.25;
  return seaLevelHpa * Math.pow(1 - (2.25577e-5 * altitudeM), 5.25588);
}

// Simple lapse-rate approximation for outside air temperature.
function temperatureForAltitude(altitudeM, groundTempC) {
  return groundTempC - (6.5 * (altitudeM / 1000));
}

export class Simulator {
  constructor() {
    this.timer = null;
    this.missionTime = 0;
    this.phase = 'PRELAUNCH';
    this.altitude = 0;
    this.verticalVelocity = 0; // +up, -down
    this.groundTempC = 24 + jitter(2);
    this.batteryVoltage = 8.2;
    this.gpsLat = 26.4499 + jitter(0.0005); // arbitrary launch-site coords
    this.gpsLon = 80.3319 + jitter(0.0005);
    this.gpsSats = 0;
    this.roll = 0;
    this.pitch = 0;
    this.yaw = jitter(10);
    this.apogeeReachedAt = null;
    this.packetNumber = 0;
  }

  start() {
    if (this.timer) return;
    telemetryState.reset();
    this.resetFlightState();
    telemetryState.activeSource = 'sim';
    telemetryState.telemetryRunning = true;
    telemetryState.missionStartWallClock = Date.now();
    bus.emit('event', { type: 'TELEMETRY STARTED', detail: 'Simulation mode' });
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    telemetryState.telemetryRunning = false;
    bus.emit('event', { type: 'TELEMETRY STOPPED', detail: 'Simulation mode' });
  }

  resetFlightState() {
    this.missionTime = 0;
    this.phase = 'PRELAUNCH';
    this.altitude = 0;
    this.verticalVelocity = 0;
    this.batteryVoltage = 8.2;
    this.gpsSats = 0;
    this.apogeeReachedAt = null;
    this.packetNumber = 0;
  }

  tick() {
    const dtSimSeconds = (TICK_MS / 1000) * TIME_SCALE;
    this.missionTime += dtSimSeconds;

    this.updatePhase();
    this.updatePhysics(dtSimSeconds);
    this.updateAncillarySensors(dtSimSeconds);

    const packet = this.buildPacket();
    telemetryState.addPacket(packet);
    bus.emit('packet', packet);
  }

  updatePhase() {
    const flags = telemetryState.flags;

    if (this.phase === 'PRELAUNCH' && this.missionTime >= T_LAUNCH) {
      this.phase = 'ASCENT';
      bus.emit('event', { type: 'ASCENT DETECTED' });
    }

    if (this.phase === 'ASCENT' && this.altitude >= APOGEE_ALTITUDE * 0.995) {
      this.phase = 'APOGEE';
      this.apogeeReachedAt = this.missionTime;
      bus.emit('event', { type: 'APOGEE DETECTED', detail: `${this.altitude.toFixed(0)} m` });
    }

    if (this.phase === 'APOGEE' && this.verticalVelocity <= 0) {
      this.phase = 'DESCENT';
    }

    // Autonomous separation + parachute deployment, unless the operator
    // has already commanded it manually (manual action always wins and is
    // logged separately by missionControls.js).
    if (
      this.apogeeReachedAt !== null &&
      !flags.separationCommanded &&
      this.missionTime - this.apogeeReachedAt >= AUTO_SEPARATION_DELAY &&
      (this.phase === 'APOGEE' || this.phase === 'DESCENT')
    ) {
      flags.separationCommanded = true;
      flags.separationOk = !flags.separationForcedFail;
      flags.parachuteCommanded = true;
      flags.parachuteActive = !flags.separationForcedFail;
      bus.emit('event', {
        type: flags.separationOk ? 'PAYLOAD SEPARATED' : 'FAULT DETECTED',
        detail: flags.separationOk
          ? 'Autonomous sequence'
          : 'Autonomous separation failed',
      });
      if (flags.parachuteActive) {
        bus.emit('event', { type: 'PARACHUTE DEPLOYED', detail: 'Autonomous sequence' });
      }
    }

    if (
      (this.phase === 'DESCENT') &&
      flags.parachuteActive &&
      this.phase !== 'PARACHUTE'
    ) {
      this.phase = 'PARACHUTE';
    }

    if (this.altitude <= 0.5 && this.missionTime > T_LAUNCH && this.phase !== 'LANDED' && this.phase !== 'PRELAUNCH') {
      this.phase = 'LANDED';
      this.altitude = 0;
      this.verticalVelocity = 0;
      bus.emit('event', { type: 'LANDING DETECTED' });
    }
  }

  updatePhysics(dt) {
    const flags = telemetryState.flags;

    switch (this.phase) {
      case 'PRELAUNCH': {
        this.altitude = 0 + jitter(0.05);
        this.verticalVelocity = 0;
        break;
      }
      case 'ASCENT': {
        // Velocity ramps up quickly then eases off approaching apogee, so
        // the ascent looks like a rocket-assisted climb rather than a
        // straight line.
        const fractionToApogee = clamp(this.altitude / APOGEE_ALTITUDE, 0, 1);
        const targetVelocity = 22 * (1 - fractionToApogee); // m/s, decays to 0 near apogee
        this.verticalVelocity += (targetVelocity - this.verticalVelocity) * 0.15;
        this.altitude += this.verticalVelocity * dt;
        this.altitude = clamp(this.altitude, 0, APOGEE_ALTITUDE);
        break;
      }
      case 'APOGEE': {
        this.verticalVelocity -= 3 * dt; // gravity starts to win
        this.altitude += this.verticalVelocity * dt;
        break;
      }
      case 'DESCENT': {
        if (flags.parachuteActive && !flags.descentForcedFault) {
          // Under canopy: descent rate eases toward the safe 8-10 m/s band.
          const targetRate = 9;
          this.verticalVelocity += (-targetRate - this.verticalVelocity) * 0.2;
        } else {
          // Free fall before parachute deployment (or forced-fault demo
          // mode): rate keeps increasing, well outside the safe range -
          // this is what should light up fault digit 1.
          this.verticalVelocity -= 4.5 * dt;
          this.verticalVelocity = clamp(this.verticalVelocity, -28, 0);
        }
        this.altitude += this.verticalVelocity * dt;
        this.altitude = Math.max(this.altitude, 0);
        break;
      }
      case 'PARACHUTE': {
        const targetRate = flags.descentForcedFault ? 16 : 9;
        this.verticalVelocity += (-targetRate - this.verticalVelocity) * 0.2;
        this.altitude += this.verticalVelocity * dt;
        this.altitude = Math.max(this.altitude, 0);
        break;
      }
      case 'LANDED': {
        this.altitude = 0;
        this.verticalVelocity = 0;
        break;
      }
    }
  }

  updateAncillarySensors(dt) {
    const flags = telemetryState.flags;

    // GPS satellite acquisition: climbs from 0 to a healthy fix on the pad,
    // then stays locked, unless the operator forces it down for a fault
    // demo, or unless we're LANDED (radio horizon issues after landing are
    // common enough to be a believable flourish, but we keep it simple and
    // just hold the lock).
    if (!flags.gpsForcedDown) {
      this.gpsSats = clamp(this.gpsSats + (Math.random() < 0.3 ? 1 : 0), 0, 11);
    } else {
      this.gpsSats = clamp(this.gpsSats - 2, 0, 11);
    }

    // Horizontal GPS drift: small realistic wander that grows a bit once
    // airborne (wind drift) so the map trajectory visibly moves.
    const driftScale = this.phase === 'PRELAUNCH' ? 0.000006 : 0.00004;
    this.gpsLat += jitter(driftScale);
    this.gpsLon += jitter(driftScale) + 0.00002; // slight prevailing drift east

    // Battery drains slowly and steadily across the mission.
    this.batteryVoltage -= 0.0006 * dt;
    this.batteryVoltage = clamp(this.batteryVoltage + jitter(0.01), 6.5, 8.4);

    // Orientation: gentle tumbling jitter, larger during ascent
    // (aerodynamic buffeting) and during free-fall before the parachute
    // stabilizes things.
    const orientationTurbulence =
      this.phase === 'ASCENT' ? 6 :
      (this.phase === 'DESCENT' && !flags.parachuteActive) ? 10 :
      1.5;
    this.roll = clamp(this.roll + jitter(orientationTurbulence), -60, 60);
    this.pitch = clamp(this.pitch + jitter(orientationTurbulence * 0.7), -45, 45);
    this.yaw = (this.yaw + jitter(orientationTurbulence * 0.5) + 360) % 360;
  }

  buildPacket() {
    this.packetNumber += 1;
    const flags = telemetryState.flags;
    const altitude = this.altitude;
    const pressure = pressureForAltitude(altitude);
    const temperature = temperatureForAltitude(altitude, this.groundTempC);

    return {
      packetNumber: this.packetNumber,
      missionTime: Number(this.missionTime.toFixed(2)),
      missionState: this.phase,
      source: 'sim',
      container: {
        altitude: Number(altitude.toFixed(1)),
        pressure: Number(pressure.toFixed(2)),
        temperature: Number(temperature.toFixed(1)),
        batteryVoltage: Number(this.batteryVoltage.toFixed(2)),
        descentRate: Number((-this.verticalVelocity).toFixed(2)),
        gpsLat: Number(this.gpsLat.toFixed(6)),
        gpsLon: Number(this.gpsLon.toFixed(6)),
        gpsAlt: Number((altitude + jitter(1.5)).toFixed(1)),
        gpsSats: this.gpsSats,
        roll: Number(this.roll.toFixed(1)),
        pitch: Number(this.pitch.toFixed(1)),
        yaw: Number(this.yaw.toFixed(1)),
      },
      payload: {
        altitude: Number((altitude + jitter(0.8)).toFixed(1)),
        temperature: Number((temperature + jitter(0.6)).toFixed(1)),
        batteryVoltage: Number((this.batteryVoltage - 0.15 + jitter(0.02)).toFixed(2)),
      },
      flags: { ...flags },
    };
  }
}

export const simulator = new Simulator();
