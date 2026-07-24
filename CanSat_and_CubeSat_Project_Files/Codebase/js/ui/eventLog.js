// eventLog.js
//
// Renders the mission event log. Every module in the app - simulator,
// serial manager, mission controls, control bar - reports interesting
// things by calling bus.emit('event', { type, detail, isCommand }). This
// module is the only place that turns those events into DOM. It also keeps
// a plain-array copy so the log itself could be exported/inspected later if
// needed (not required by the brief, but a natural extension).

import { bus } from '../telemetry/bus.js';

const MAX_VISIBLE_EVENTS = 300;
const FAULT_EVENT_TYPES = new Set(['FAULT DETECTED']);

export const eventLogEntries = [];

export function initEventLog() {
  const listEl = document.getElementById('eventLogList');

  logEvent(listEl, { type: 'SYSTEM INITIALIZED', detail: 'Ground Control Software ready' });

  bus.on('event', (evt) => logEvent(listEl, evt));

  bus.on('reset', () => {
    eventLogEntries.length = 0;
    listEl.innerHTML = '';
    logEvent(listEl, { type: 'SYSTEM INITIALIZED', detail: 'Telemetry history cleared' });
  });
}

function logEvent(listEl, evt) {
  const timestamp = new Date();
  const entry = { ...evt, timestamp };
  eventLogEntries.push(entry);

  const li = document.createElement('li');
  li.className = FAULT_EVENT_TYPES.has(evt.type)
    ? 'log-fault'
    : (evt.isCommand ? 'log-command' : '');

  li.innerHTML = `
    <span class="ts">${timestamp.toLocaleTimeString()}</span>
    <span class="type">${evt.type}</span>
    <span class="detail">${evt.detail || ''}</span>
  `;

  // Newest entries at the top - operators scanning a live log read
  // top-to-bottom for "what just happened."
  listEl.insertBefore(li, listEl.firstChild);

  while (listEl.children.length > MAX_VISIBLE_EVENTS) {
    listEl.removeChild(listEl.lastChild);
  }
}
