// map.js
//
// GPS tracking using Leaflet.js + the public OpenStreetMap tile server -
// no API key, no paid service, as required. `L` below is the global
// exposed by the Leaflet UMD build loaded via <script> tag in index.html.
//
// The dark map look is achieved with a CSS filter on the tile container
// (see components.css .map-container) rather than a paid dark-tile
// provider, keeping this entirely free to run.

import { bus } from '../telemetry/bus.js';

let map, marker, trail, trailLine;

export function initMap() {
  map = L.map('map', { zoomControl: true, attributionControl: true }).setView([26.4499, 80.3319], 16);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  }).addTo(map);

  const cansatIcon = L.divIcon({
    className: 'cansat-marker',
    html: '<div style="width:14px;height:14px;border-radius:50%;background:#34d3a0;border:2px solid #0d131c;box-shadow:0 0 8px 2px rgba(52,211,160,0.7);"></div>',
    iconSize: [14, 14],
  });

  marker = L.marker([26.4499, 80.3319], { icon: cansatIcon }).addTo(map);
  trail = [];
  trailLine = L.polyline([], { color: '#3fb6e0', weight: 2, opacity: 0.8 }).addTo(map);

  const gpsLatReadout = document.getElementById('gpsLatReadout');
  const gpsLonReadout = document.getElementById('gpsLonReadout');
  const gpsSatsReadout = document.getElementById('gpsSatsReadout');

  bus.on('packet', (packet) => {
    const { gpsLat, gpsLon, gpsSats } = packet.container;
    const latLng = [gpsLat, gpsLon];

    marker.setLatLng(latLng);
    trail.push(latLng);
    if (trail.length > 5000) trail.shift();
    trailLine.setLatLngs(trail);

    // Keep the CanSat roughly centered without fighting the operator if
    // they've manually panned/zoomed - only re-center if it has drifted
    // near the edge of the current view.
    if (!map.getBounds().pad(-0.2).contains(latLng)) {
      map.panTo(latLng, { animate: true });
    }

    gpsLatReadout.textContent = gpsLat.toFixed(6);
    gpsLonReadout.textContent = gpsLon.toFixed(6);
    gpsSatsReadout.textContent = gpsSats;
    gpsSatsReadout.parentElement.style.color = gpsSats < 4 ? 'var(--status-fault)' : '';
  });

  bus.on('reset', () => {
    trail = [];
    trailLine.setLatLngs([]);
  });
}
