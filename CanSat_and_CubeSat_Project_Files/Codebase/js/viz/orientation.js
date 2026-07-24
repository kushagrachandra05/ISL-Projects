// orientation.js
//
// ENGINEERING DECISION (documented per the assignment's request to explain
// this choice): the brief allows either a Three.js 3D model OR an
// artificial-horizon display. We went with a lightweight Three.js model -
// a single low-poly cylinder-with-nose-cone "CanSat" mesh, one directional
// light, no orbit controls, no textures - because it is genuinely simple to
// implement (under 100 lines) while being much more intuitive than an
// artificial horizon for showing yaw (spin around the vertical axis),
// which a horizon indicator can't represent at all. If this were to become
// a maintenance burden, the fallback is straightforward: replace the
// contents of updateOrientation() with 2D canvas artificial-horizon drawing
// and keep the same roll/pitch/yaw inputs - nothing else in the app would
// need to change.

import * as THREE from 'three';
import { bus } from '../telemetry/bus.js';

let renderer, scene, camera, cansatMesh;

export function initOrientation() {
  const container = document.getElementById('orientation3d');
  const width = container.clientWidth || 300;
  const height = container.clientHeight || 320;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
  camera.position.set(0, 1.2, 4.5);
  camera.lookAt(0, 0, 0);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(window.devicePixelRatio || 1);
  container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0x445566, 1.4));
  const dirLight = new THREE.DirectionalLight(0x9fd8ff, 1.2);
  dirLight.position.set(3, 4, 5);
  scene.add(dirLight);

  // Simple grid "ground" for a sense of horizon/reference frame.
  const grid = new THREE.GridHelper(6, 12, 0x235772, 0x1c2733);
  grid.position.y = -1.4;
  scene.add(grid);

  cansatMesh = buildCanSatMesh();
  scene.add(cansatMesh);

  window.addEventListener('resize', onResize);

  const rollReadout = document.getElementById('rollReadout');
  const pitchReadout = document.getElementById('pitchReadout');
  const yawReadout = document.getElementById('yawReadout');

  bus.on('packet', (packet) => {
    const { roll, pitch, yaw } = packet.container;
    applyOrientation(roll, pitch, yaw);
    rollReadout.textContent = `${roll.toFixed(1)}\u00B0`;
    pitchReadout.textContent = `${pitch.toFixed(1)}\u00B0`;
    yawReadout.textContent = `${yaw.toFixed(1)}\u00B0`;
    renderer.render(scene, camera);
  });

  // Render one static frame immediately so the panel isn't blank before
  // telemetry starts.
  renderer.render(scene, camera);
}

function buildCanSatMesh() {
  const group = new THREE.Group();

  const bodyGeo = new THREE.CylinderGeometry(0.55, 0.55, 1.6, 24);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1c2733, metalness: 0.3, roughness: 0.6 });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  group.add(body);

  const noseGeo = new THREE.ConeGeometry(0.55, 0.7, 24);
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x3fb6e0, metalness: 0.2, roughness: 0.5 });
  const nose = new THREE.Mesh(noseGeo, noseMat);
  nose.position.y = 1.15;
  group.add(nose);

  // A stripe so rotation is visually obvious even for pure yaw spin.
  const stripeGeo = new THREE.BoxGeometry(0.15, 1.6, 0.05);
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x34d3a0 });
  const stripe = new THREE.Mesh(stripeGeo, stripeMat);
  stripe.position.set(0, 0, 0.56);
  group.add(stripe);

  return group;
}

function applyOrientation(rollDeg, pitchDeg, yawDeg) {
  // Roll = rotation about the body's forward (Z) axis, pitch = about X,
  // yaw = about the vertical (Y) axis. Order matters for how "natural" the
  // motion looks; this order (yaw, then pitch, then roll) reads well for a
  // nose-up cylindrical body like a CanSat.
  cansatMesh.rotation.set(0, 0, 0);
  cansatMesh.rotateY(THREE.MathUtils.degToRad(yawDeg));
  cansatMesh.rotateX(THREE.MathUtils.degToRad(pitchDeg));
  cansatMesh.rotateZ(THREE.MathUtils.degToRad(rollDeg));
}

function onResize() {
  const container = document.getElementById('orientation3d');
  const width = container.clientWidth || 300;
  const height = container.clientHeight || 320;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  renderer.render(scene, camera);
}
