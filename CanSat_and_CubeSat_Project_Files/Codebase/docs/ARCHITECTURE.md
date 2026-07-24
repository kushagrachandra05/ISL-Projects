# Architecture Notes

This document explains the *why* behind the structure of the codebase, at
the level of "you haven't built a web app like this before but you're a
competent engineering student." Read `README.md` first for the *what*.

## Why vanilla HTML/CSS/JS instead of React/Vue/etc.

Three reasons, in order of importance for a training project like this:

1. **The assignment explicitly asks you to avoid unnecessary
   infrastructure.** A framework like React requires a build tool (Vite,
   webpack) to turn your source files into something a browser can run.
   That's an extra layer between what you write and what actually executes
   - fine for a large team product, unhelpful for a project whose whole
   point is that you understand and can explain every part of it.
2. **You need to be able to open any file and read it.** Plain JavaScript
   with ES modules (the `import`/`export` you see at the top of every file
   in `js/`) gives you the same *organizational* benefit as a framework -
   separate files, clear boundaries - without any tooling. You can open
   `js/telemetry/faults.js` in any text editor and it is exactly what runs
   in the browser, unmodified.
3. **Zero install step.** Anyone with a folder and a browser can run this.
   That matters a lot for a demo on an unfamiliar lab PC.

## The central idea: one pipeline, two sources

Look at `js/telemetry/bus.js`. It's about 30 lines. That file is the most
important architectural decision in this project, so it's worth
understanding exactly what it buys you.

Without an event bus, you might be tempted to write code like: "when the
simulator produces a new value, directly call `updateChart(value)`,
`updateMap(value)`, `updateTelemetryPanel(value)`..." - i.e., the simulator
itself would need to know about every single UI module that cares about
telemetry, and you'd have to duplicate all those calls again inside
`serial.js` for the hardware path. Every time you added a new panel, you'd
have to remember to wire it into *both* `simulator.js` and `serial.js`.

Instead, `simulator.js` and `serial.js` know about exactly one thing:
`bus.emit('packet', packet)`. Neither has ever heard of Chart.js, Leaflet,
or Three.js. Every consumer module (`telemetryPanels.js`, `charts.js`,
`map.js`, `orientation.js`) calls `bus.on('packet', callback)` once, during
startup, and from then on just reacts. This is called the **publish/
subscribe** (pub/sub) pattern, and it's one of the most common ways to
decouple a data source from the many things that display that data.

The practical benefit for this project specifically: adding a sixth chart,
or a completely new panel, requires editing exactly one new file plus one
line in `main.js` - never touching the simulator or the serial code.

## Why a single shared packet schema matters

`js/telemetry/state.js` documents one exact shape that every packet must
have, regardless of where it came from. This is what makes the "two
sources, one pipeline" idea actually work in practice - if the simulator's
packets had different field names than the serial parser's packets, every
consumer module would need `if (source === 'sim') ... else ...` branches
scattered everywhere, and you'd have effectively two separate apps sharing
one UI. Standardizing the shape at the boundary (inside `simulator.js` and
inside `serial.js`'s `parseLine()`) means everything downstream can be
written once and never needs to know or care which source is active.

## Why the fault code logic is a separate, pure function

`js/telemetry/faults.js` exports one function, `computeFaultCode(packet,
flags)`, that takes data in and returns data out - it never touches the
DOM, never has side effects, and doesn't depend on anything except its two
arguments. This is called a **pure function**.

Why this matters for a fault-detection system specifically: fault logic is
exactly the kind of thing you want to be able to check independently of
whether the UI is drawing it correctly. If your report needs to demonstrate
"packet with descent rate 14 m/s during DESCENT phase produces code 1000,"
you can verify that in isolation (e.g. in the browser dev console) without
needing telemetry to actually be running, a chart to be visible, or
anything else in the app to be working. Keeping it pure also means the
same function safely drives both the on-screen fault annunciator and the
CSV export flags without those two paths ever disagreeing with each other.

## Why Three.js over an artificial horizon for orientation

The assignment allows either. We chose the 3D model because:

- **Yaw is otherwise invisible.** An artificial horizon (the instrument you
  see in aircraft cockpits) is built to show roll and pitch beautifully,
  but yaw - rotation around the vertical axis, i.e. which way the nose is
  pointing - doesn't have a natural representation on a 2D horizon line at
  all. A rotating 3D model shows all three axes at once, which matters
  because the CanSat *will* spin during descent before the parachute
  stabilizes it, and that's a genuinely interesting thing to show live.
- **The implementation cost turned out to be small.** The model in
  `orientation.js` is one cylinder, one cone, and one flat stripe mesh - no
  textures, no complex geometry, under 100 lines including comments. If it
  had required a detailed textured model, camera controls, or physics, the
  artificial-horizon fallback would have been the better call, and that
  trade-off is exactly why the code comment in `orientation.js` says so
  explicitly, so a reader doesn't have to guess whether this was
  considered.

## Why the Web Serial code is architecturally complete but functionally unverified

You do not yet have firmware for the WeGyanik microcontroller, so
`serial.js` cannot have been tested against the real device - that would
require pretending it works when it hasn't been checked, which this project
deliberately avoids claiming anywhere (see README's "What's simulated vs.
hardware-ready" section).

What *is* true: the Web Serial connection logic (opening a port, reading a
byte stream, buffering partial lines, closing the port cleanly) is written
against the real browser API and follows the pattern shown in MDN's Web
Serial documentation. The one part that's a placeholder is the actual
column layout of a telemetry line, because that depends entirely on
firmware that doesn't exist yet. That's why `parseLine()` is written as a
single, isolated, heavily-commented function - it's the one thing in the
entire codebase that's *expected* to need rewriting once real hardware is
available, and it's been kept small on purpose so that rewrite is quick.

## Why fault-injection toggles exist even though the assignment doesn't ask for them

The fault code system is worth 20%+ of the combined grading weight
(Telemetry Handling + Real-Time Visualization categories touch on it
directly), but a normal simulated flight might only naturally pass through
a couple of fault states briefly. The debug toggles in Mission Control
let you force each fault condition on demand, which makes it possible to
demonstrate - and screenshot, for your report - all five example codes from
the assignment brief (`0000`, `1000`, `0100`, `0010`, `0001`) within
seconds, rather than hoping the simulated flight happens to produce them
at the right moment during a live demo.
