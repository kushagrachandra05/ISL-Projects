// csv.js
//
// Builds a CSV file from the full (non-windowed) telemetry history kept in
// telemetryState.history and triggers a browser download via a Blob + a
// temporary <a download> link - no server, no extra dependency.

const COLUMNS = [
  { header: 'PacketNumber', get: (p) => p.packetNumber },
  { header: 'MissionTime_s', get: (p) => p.missionTime },
  { header: 'MissionState', get: (p) => p.missionState },
  { header: 'Source', get: (p) => p.source },
  { header: 'Container_Altitude_m', get: (p) => p.container.altitude },
  { header: 'Container_Pressure_hPa', get: (p) => p.container.pressure },
  { header: 'Container_Temperature_C', get: (p) => p.container.temperature },
  { header: 'Container_BatteryVoltage_V', get: (p) => p.container.batteryVoltage },
  { header: 'Container_DescentRate_mps', get: (p) => p.container.descentRate },
  { header: 'Container_GpsLat', get: (p) => p.container.gpsLat },
  { header: 'Container_GpsLon', get: (p) => p.container.gpsLon },
  { header: 'Container_GpsAlt_m', get: (p) => p.container.gpsAlt },
  { header: 'Container_GpsSats', get: (p) => p.container.gpsSats },
  { header: 'Container_Roll_deg', get: (p) => p.container.roll },
  { header: 'Container_Pitch_deg', get: (p) => p.container.pitch },
  { header: 'Container_Yaw_deg', get: (p) => p.container.yaw },
  { header: 'Payload_Altitude_m', get: (p) => p.payload.altitude },
  { header: 'Payload_Temperature_C', get: (p) => p.payload.temperature },
  { header: 'Payload_BatteryVoltage_V', get: (p) => p.payload.batteryVoltage },
  { header: 'Flag_SeparationCommanded', get: (p) => p.flags.separationCommanded },
  { header: 'Flag_SeparationOk', get: (p) => p.flags.separationOk },
  { header: 'Flag_ParachuteCommanded', get: (p) => p.flags.parachuteCommanded },
  { header: 'Flag_ParachuteActive', get: (p) => p.flags.parachuteActive },
];

export function exportCsv(history) {
  const headerRow = COLUMNS.map((c) => c.header).join(',');
  const rows = history.map((packet) =>
    COLUMNS.map((c) => c.get(packet)).join(',')
  );
  const csvContent = [headerRow, ...rows].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  a.href = url;
  a.download = `cansat_telemetry_${stamp}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
