// main.js
//
// Entry point. Initialization order matters a little: telemetry-consuming
// UI modules (panels, charts, map, orientation) should be listening on the
// bus BEFORE the control bar can possibly start emitting packets, so we set
// those up first and wire the control bar (which owns Start/Stop) last.

import { initTelemetryPanels } from './ui/telemetryPanels.js';
import { initCharts } from './viz/charts.js';
import { initMap } from './viz/map.js';
import { initOrientation } from './viz/orientation.js';
import { initVideo } from './viz/video.js';
import { initEventLog } from './ui/eventLog.js';
import { initMissionControls } from './ui/missionControls.js';
import { initControlBar } from './ui/controlbar.js';

function boot() {
  initEventLog();
  initTelemetryPanels();
  initCharts();
  initMap();
  initOrientation();
  initVideo();
  initMissionControls();
  initControlBar();

  console.log('[cansat-gcs] Ground Control Software initialized.');
}

document.addEventListener('DOMContentLoaded', boot);
