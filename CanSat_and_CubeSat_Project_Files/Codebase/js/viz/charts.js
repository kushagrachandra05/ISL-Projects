// charts.js
//
// Five Chart.js line charts, one per required telemetry field. Each chart
// keeps a rolling window of the most recent points (ROLLING_WINDOW) rather
// than accumulating forever - a multi-minute demo would otherwise slowly
// grind the browser to a halt redrawing thousands of points every tick.
// Full-resolution history is still kept separately in telemetryState for
// CSV export; only the on-screen chart is windowed.
//
// `Chart` below is the global exposed by the Chart.js UMD build loaded via
// <script> tag in index.html (not an ES import) - see that file's comment.

import { bus } from '../telemetry/bus.js';

const ROLLING_WINDOW = 150; // ~37 seconds of sim-time at 4 Hz / 4x scale

const CHART_DEFS = [
  { canvasId: 'chartAltitude', label: 'Altitude (m)', key: 'altitude', color: '#3fb6e0' },
  { canvasId: 'chartPressure', label: 'Pressure (hPa)', key: 'pressure', color: '#34d3a0' },
  { canvasId: 'chartTemperature', label: 'Temperature (C)', key: 'temperature', color: '#f2a63d' },
  { canvasId: 'chartDescent', label: 'Descent Rate (m/s)', key: 'descentRate', color: '#ff5468' },
  { canvasId: 'chartBattery', label: 'Battery (V)', key: 'batteryVoltage', color: '#b18bff' },
];

const commonOptions = (color) => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  parsing: false,
  scales: {
    x: {
      type: 'linear',
      ticks: { color: '#4c586b', font: { family: 'JetBrains Mono', size: 9 }, maxTicksLimit: 6 },
      grid: { color: '#1c2733' },
      title: { display: true, text: 'Mission Time (s)', color: '#4c586b', font: { size: 9 } },
    },
    y: {
      ticks: { color: '#4c586b', font: { family: 'JetBrains Mono', size: 9 } },
      grid: { color: '#1c2733' },
    },
  },
  plugins: {
    legend: { display: false },
    title: {
      display: true,
      text: '',
      color: color,
      font: { family: 'Space Grotesk', size: 12, weight: '600' },
      padding: { bottom: 6 },
    },
  },
  elements: {
    point: { radius: 0 },
    line: { borderWidth: 1.75, tension: 0.25 },
  },
});

let chartInstances = [];

export function initCharts() {
  chartInstances = CHART_DEFS.map((def) => {
    const ctx = document.getElementById(def.canvasId).getContext('2d');
    const options = commonOptions(def.color);
    options.plugins.title.text = def.label;

    const chart = new Chart(ctx, {
      type: 'line',
      data: {
        datasets: [{
          label: def.label,
          data: [],
          borderColor: def.color,
          backgroundColor: def.color + '22',
          fill: false,
        }],
      },
      options,
    });
    return { ...def, chart };
  });

  bus.on('packet', (packet) => {
    chartInstances.forEach(({ key, chart }) => {
      const dataset = chart.data.datasets[0];
      dataset.data.push({ x: packet.missionTime, y: packet.container[key] });
      if (dataset.data.length > ROLLING_WINDOW) dataset.data.shift();
      chart.update('none'); // 'none' = skip animation, just redraw
    });
  });

  bus.on('reset', () => {
    chartInstances.forEach(({ chart }) => {
      chart.data.datasets[0].data = [];
      chart.update('none');
    });
  });
}

// Exposed so export/graphExport.js can pull PNGs out of the live canvases.
export function getChartInstances() {
  return chartInstances;
}
