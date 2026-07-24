// graphExport.js
//
// Exports each of the five live charts as a PNG, using Chart.js's built-in
// canvas-to-base64 helper. Browsers don't allow bundling multiple files
// into one download without a zip library, and pulling in a zip dependency
// for five small PNGs isn't worth the added complexity for this project -
// so this triggers five separate downloads in quick succession, each
// clearly named for the metric it shows.

import { getChartInstances } from '../viz/charts.js';

export function exportAllGraphs() {
  const charts = getChartInstances();
  if (charts.length === 0 || charts.every(({ chart }) => chart.data.datasets[0].data.length === 0)) {
    alert('No graph data to export yet - start telemetry first.');
    return;
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');

  charts.forEach(({ label, chart }, i) => {
    // Stagger the downloads slightly; firing several a[download] clicks in
    // the same tick causes some browsers to silently drop all but the
    // first one.
    setTimeout(() => {
      const dataUrl = chart.toBase64Image('image/png', 1.0);
      const safeLabel = label.replace(/[^a-z0-9]+/gi, '_').toLowerCase();
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `cansat_graph_${safeLabel}_${stamp}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }, i * 250);
  });
}
