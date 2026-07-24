// bus.js
//
// A minimal publish/subscribe event bus. This is the ONE thing every other
// module in the app depends on, and it's deliberately tiny so it's easy to
// reason about: three functions, one object holding arrays of listeners.
//
// Why this exists: the assignment requires that simulation telemetry and
// serial telemetry "feed the same telemetry-processing pipeline." The bus is
// how we do that. Simulator.js and serial.js both know nothing about charts,
// maps, or the DOM - they just call bus.emit('packet', packet). Every
// consumer (charts, map, orientation, telemetry panel, fault system, CSV
// logger) just calls bus.on('packet', callback) and reacts. Neither side
// needs to know the other exists. That's the whole point of the design.

class EventBus {
  constructor() {
    this.listeners = {};
  }

  on(eventName, callback) {
    if (!this.listeners[eventName]) {
      this.listeners[eventName] = [];
    }
    this.listeners[eventName].push(callback);
    // Return an unsubscribe function in case a module needs to detach later.
    return () => this.off(eventName, callback);
  }

  off(eventName, callback) {
    if (!this.listeners[eventName]) return;
    this.listeners[eventName] = this.listeners[eventName].filter(
      (cb) => cb !== callback
    );
  }

  emit(eventName, payload) {
    if (!this.listeners[eventName]) return;
    // Copy the array before iterating so a listener that unsubscribes
    // itself mid-emit doesn't corrupt the loop.
    [...this.listeners[eventName]].forEach((cb) => {
      try {
        cb(payload);
      } catch (err) {
        // A bug in one panel's render should not take down telemetry
        // processing for every other panel.
        console.error(`[bus] listener for "${eventName}" threw:`, err);
      }
    });
  }
}

// Single shared instance, imported everywhere as a module singleton.
export const bus = new EventBus();
