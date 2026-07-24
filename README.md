# India Space Lab (ISL) Training Program — Project Portfolio

**Kushagra Chandra** · Mechanical Engineering, Indian Institute of Technology, Kanpur
Institute Roll No. 240585 · Enrollment No. ISL-697184
Program Duration: 17 June – 31 July 2026

[![Institute](https://img.shields.io/badge/IIT-Kanpur-b30000)](https://www.iitk.ac.in/) [![Program](https://img.shields.io/badge/India%20Space%20Lab-Training%20Program-0b5394)]() [![Domains](https://img.shields.io/badge/Domains-CFD%20%7C%20Controls%20%7C%20GCS%20Software-2e7d32)]()

This repository consolidates three independent engineering projects completed as part of the India Space Lab training program: a **CFD study of a rocket fin**, a set of **guidance-and-control simulations** for autonomous vehicles, and a **web-based CanSat Ground Control Station**. Each project spans a different discipline, from aerodynamics, control theory, and software/systems engineering, thus reflecting the interdisciplinary scope of the program.

Every project folder contains its full report (PDF), source files (notebooks / codebase / CAD), and generated results (plots, screenshots, simulation data).

---

## Table of Contents

- [Repository Structure](#repository-structure)
- [1. Rocketry Training Program — CFD of a Rocket Fin](#1-rocketry-training-program--cfd-of-a-rocket-fin)
- [2. Advanced Drone Technology — Guidance & Control](#2-advanced-drone-technology--guidance--control)
- [3. CanSat & CubeSat — Ground Control Station](#3-cansat--cubesat--ground-control-station)
- [Tools & Technologies Used](#tools--technologies-used)
- [Author](#author)

---

## Repository Structure

```
Kushagra_Chandra_ISL_Projects/
│
├── ISL__Rocketry_Project.pdf                  # Full CFD report (27 pages)
├── ISL__Drone_Project.pdf                     # Full guidance & control report (25 pages)
├── ISL__CanSat_and_CubeSat_Project.pdf         # Full GCS report (22 pages)
│
├── Rocketry_Project_Files/
│   ├── Rocket_Fin_Original.SLDPRT              # SolidWorks fin geometry
│   ├── CFD Results/                            # Velocity, pressure, mesh, residual plots
│   ├── Incompressible Flow Simulations/        # Full SimScale incompressible-flow run
│   └── Static Simulations/                     # Coarse / medium / fine mesh result sets
│
├── Drone_Project_Files/
│   ├── Drone_Assignment_code.ipynb             # PID + guidance-controller simulations
│   └── Graphs/                                 # PID, boat-guidance, figure-8 tracking plots + animation
│
└── CanSat_and_CubeSat_Project_Files/
    ├── index.html                              # Ground Control Station entry point
    ├── README.md                               # Module-level engineering README
    ├── Codebase/                                # css/ + js/ (telemetry, ui, viz, export)
    └── Output/                                  # Dashboard screenshots + telemetry graphs
```

---

## 1. Rocketry Training Program — CFD of a Rocket Fin

**Report:** [`ISL__Rocketry_Project.pdf`](./ISL__Rocketry_Project.pdf) · **Files:** [`Rocketry_Project_Files/`](./Rocketry_Project_Files)

A computational investigation of the external airflow around a 3D rocket fin, covering the complete CFD workflow — geometry preparation, fluid-domain extraction, meshing, solving, and post-processing.

**What was done**
- Modeled the fin in SolidWorks (`Rocket_Fin_Original.SLDPRT`) and extracted the surrounding external fluid volume for analysis.
- Set up an **incompressible, turbulent external-flow simulation** in SimScale with a 100 m/s velocity inlet, pressure outlet, no-slip fin wall, and symmetry boundaries.
- Generated an unstructured volumetric mesh (~5.11 × 10⁵ cells, ~2.83 × 10⁵ nodes) with local surface refinement and **5 boundary-layer inflation layers** (growth rate 1.2) to resolve near-wall gradients.
- Solved to convergence (~1000 iterations) and post-processed velocity, pressure, particle-trace, and residual-convergence fields.
- Exported result sets at **coarse / medium / fine mesh resolutions** (`Static Simulations/`) as a basis for a mesh-sensitivity comparison.

**Key results**

| Quantity | Value |
|---|---|
| Mesh size | ≈ 5.11 × 10⁵ cells / 2.83 × 10⁵ nodes |
| Inlet velocity | 100 m/s |
| Max. velocity (cutting plane) | ≈ 102.3 m/s |
| Avg. velocity (cutting plane) | ≈ 98.84 m/s |
| Pressure range (cutting plane) | −7124 Pa to 3296 Pa |
| Boundary-layer inflation | 5 layers, growth rate 1.2 |

The results reproduce the physically expected behaviour of external flow past an aerodynamic body: local acceleration and low pressure around the fin, high pressure at stagnation regions, a no-slip wall boundary layer, and a downstream wake. The report also outlines the natural next steps — a formal mesh-independence study, compressibility effects, lift/drag coefficient extraction, angle-of-attack sweeps, and extension to the full rocket geometry.

**Tech used:** SolidWorks (CAD), SimScale (meshing + incompressible CFD solver), post-processing via SimScale visualization tools.

<p float="left">
  <img src="Rocketry_Project_Files/CFD Results/cfd_velocity.png" width="45%" />
  <img src="Rocketry_Project_Files/CFD Results/cfd_pressure.png" width="45%" />
</p>
<p float="left">
  <img src="Rocketry_Project_Files/CFD Results/cfd_mesh.png" width="45%" />
  <img src="Rocketry_Project_Files/CFD Results/cfd_particle_trace.png" width="45%" />
</p>

---

## 2. Advanced Drone Technology — Guidance & Control

**Report:** [`ISL__Drone_Project.pdf`](./ISL__Drone_Project.pdf) · **Files:** [`Drone_Project_Files/`](./Drone_Project_Files)

Three progressively harder Python simulations exploring classical feedback control and trajectory-tracking, built around a shared theme: **regulation vs. tracking**, and how disturbance and controller lag affect each.

**2.1 — Drone altitude regulation (PID)**
A PID controller regulates a drone's altitude at a fixed 10 m setpoint under wind disturbance. Tuned gains: **Kₚ = 4.3, Kᵢ = 1.61, K_d = 4.7**. Demonstrates the individual effects of proportional, integral, and derivative action, and disturbance recovery.

**2.2 — Autonomous boat guidance**
A 2D guidance controller (**Kₚ = 1.9, K_d = 1.7**) drives a boat along a predefined sinusoidal reference trajectory, compared with and without an environmental current disturbance — illustrating feedback correction in a moving-reference (tracking) problem rather than a fixed-setpoint one.

**2.3 — Bonus: figure-eight drone trajectory tracking**
A creative extension combining both prior concepts: a 2D PD controller (**Kₚ = 3.0, K_d = 2.5**) tracks a continuous figure-eight path `x(t) = A sin(ωt)`, `y(t) = B sin(2ωt)` while an external disturbance is injected between t = 10–15 s. Tracking performance is quantified using RMSE:

```
RMSE ≈ 3.018 m
```

The error analysis shows the disturbance is *not* the dominant error source — most of the RMSE comes from the inherent lag of a PD position controller chasing a continuously moving reference, motivating future extensions (feed-forward terms, LQR, MPC).

**Tech used:** Python, NumPy, Matplotlib (+ Matplotlib Animation), IPython Widgets, run on Google Colab / Jupyter.

<p float="left">
  <img src="Drone_Project_Files/Graphs/pid_tuning_results.png" width="45%" />
  <img src="Drone_Project_Files/Graphs/drone_trajectory_tracking.png" width="45%" />
</p>
<p float="left">
  <img src="Drone_Project_Files/Graphs/boat_guidance.png" width="45%" />
  <img src="Drone_Project_Files/Graphs/drone_trajectory_error.png" width="45%" />
</p>

Full notebook: [`Drone_Assignment_code.ipynb`](./Drone_Project_Files/Drone_Assignment_code.ipynb) · Animated figure-eight flight: [`drone_trajectory_guidance.mp4`](./Drone_Project_Files/Graphs/drone_trajectory_guidance.mp4)

---

## 3. CanSat & CubeSat — Ground Control Station

**Report:** [`ISL__CanSat_and_CubeSat_Project.pdf`](./ISL__CanSat_and_CubeSat_Project.pdf) · **Files:** [`CanSat_and_CubeSat_Project_Files/`](./CanSat_and_CubeSat_Project_Files) · **Module README:** [`CanSat_and_CubeSat_Project_Files/README.md`](./CanSat_and_CubeSat_Project_Files/README.md)

A full **browser-based Ground Control Station (GCS)**, built from scratch, for monitoring a CanSat mission end-to-end — with a built-in flight simulator so the whole system is testable without physical hardware, and an architecture that's ready to accept real serial telemetry later.

**What it does**
- Live dashboard for altitude, pressure, temperature, descent rate, battery voltage, GPS, and orientation (roll/pitch/yaw).
- Models the full mission as a state machine: `PRELAUNCH → ASCENT → APOGEE → DESCENT → PARACHUTE → LANDED`.
- Real-time Chart.js plots (5 channels), a Leaflet/OpenStreetMap GPS trail, and a Three.js 3D model that rotates live with telemetry.
- A 4-digit **fault code system** (descent-rate range, GPS availability, payload separation, emergency parachute) plus a mission event log.
- Mission controls (Manual Separation, Emergency Parachute, Redundant Activation) that genuinely affect the simulated physics, not just the log.
- CSV telemetry export and PNG graph export for post-mission analysis.
- Source-agnostic pipeline: `Telemetry Source → Packet Processing → Mission-State Logic → Data Storage → Visualisation → Export` — the simulator and a Web-Serial hardware input both feed the exact same downstream pipeline, so connecting a real WeGyanik microcontroller later requires touching only one file (`serial.js`'s `parseLine()`).

**Simulated mission results**

| Quantity | Result |
|---|---|
| Telemetry packets generated | 346 |
| Max. altitude | ≈ 846 m |
| Parachute descent rate | ≈ 9 m/s (within the 8–10 m/s target band) |
| Battery voltage range | 8.14 V – 8.21 V |
| Temperature range | 17.7 °C → 22.2 °C (rising toward ground level, as expected) |
| Final state | `LANDED`, 0 m altitude |

Cross-checking the channels against each other (altitude ↓ ⇒ pressure ↑, temperature ↑, near-linear descent consistent with constant descent rate) served as the primary validation, since no physical sensors were available — the project is explicit that it validates the **GCS software and simulated-telemetry workflow**, not real flight hardware, sensors, or an RF link.

**Tech used:** HTML5 / CSS3, vanilla JavaScript (ES modules), Chart.js (real-time graphs), Leaflet.js + OpenStreetMap (GPS tracking), Three.js (3D orientation model), Web Serial API (hardware-ready telemetry input), `getUserMedia` (live camera feed). No build step or backend — runs entirely client-side.

<p float="left">
  <img src="CanSat_and_CubeSat_Project_Files/Output/Webpage Snaps/dashboard.png" width="45%" />
  <img src="CanSat_and_CubeSat_Project_Files/Output/Webpage Snaps/gps-map.png" width="45%" />
</p>
<p float="left">
  <img src="CanSat_and_CubeSat_Project_Files/Output/Webpage Snaps/orientation.png" width="45%" />
  <img src="CanSat_and_CubeSat_Project_Files/Output/Webpage Snaps/event-log.png" width="45%" />
</p>

---

## Tools & Technologies Used

| Category | Tools |
|---|---|
| CAD & Simulation | SolidWorks, SimScale (CFD) |
| Programming | Python (NumPy, Matplotlib), JavaScript (ES Modules) |
| Web / Front-End | HTML5, CSS3, Chart.js, Leaflet.js, Three.js, Web Serial API |
| Environments | Google Colab / Jupyter Notebook, browser (Chrome/Edge) |
| Engineering Domains | External aerodynamics & CFD, classical feedback control (PID/PD), guidance & trajectory tracking, ground-station software architecture |

## Author

**Kushagra Chandra**

Bachelor of Technology, Mechanical and Electrical Engineering, 
Indian Institute of Technology, Kanpur

*Completed as part of the India Space Lab training program, June–July 2026. Full write-ups, methodology, and discussion for each project are available in the linked PDF reports.*
