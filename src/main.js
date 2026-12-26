// Smaller Than Snow: a walk through an engine that runs on snow. The visitor is 8 millimetres tall.
import * as THREE from 'three';
import { VRButton } from 'three/examples/jsm/webxr/VRButton.js';
import { makeAir } from './air.js';
import { buildEngine, E, pinHeight } from './engine.js';
import { makeMaterials, random, roomLight } from './materials.js';
import { buildRoom, buildSnow, bump, inArm, LAMP } from './room.js';
import { flakeOutline, merge, polar, rad, slab, spin } from './shapes.js';
import { makeLake } from './water.js';
import { makeSigns } from './vr.js';
import { buildCone, buildFrost } from './growth.js';

const K = 0.22; // one millimetre of the engine is 22 cm for the visitor
const params = new URLSearchParams(location.search);
const still = params.has('still'); // a frozen world, for pictures and tests
const slider = document.getElementById('warmth');
const reading = document.getElementById('reading');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
const pixel = Math.min(window.devicePixelRatio || 1, 1.75);
renderer.setPixelRatio(pixel);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true;
document.body.append(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#120c09');
scene.fog = new THREE.FogExp2('#1a110c', 0.0009);
scene.environment = roomLight(renderer);

const M = makeMaterials();
const world = new THREE.Group();
world.scale.setScalar(K);
scene.add(world);
const { room, step: stepRoom } = buildRoom(M);
const machine = buildEngine(M);
const snow = buildSnow(M);
snow.hall.add(buildFrost());
const cone = buildCone(); // it fell from the tree, and gives the size
cone.rotation.set(1.32, 0.95, 0.2, 'YXZ');
cone.position.set(-165, 0, 178);
cone.position.y = -4.6 - new THREE.Box3().setFromObject(cone, true).min.y; // it lies on the table
const lake = makeLake(machine.holes, machine.legs);
const air = makeAir(params.has('few') ? 1500 : 5600);
world.add(cone, room, machine.root, snow.block, snow.hall, lake.group);
machine.engine.add(air.points);

// A small brass deck beside the crankshaft, and a floe of ice on the lake
const deck = new THREE.Mesh(merge([slab([[-21.5, -8], [-10.5, -8], [-10.5, 8], [-21.5, 8]], E.axisH + 10.2, E.axisH + 11, 0.15)]), M.brass);
deck.castShadow = deck.receiveShadow = true;
machine.engine.add(deck);
const floeShape = Array.from({ length: 11 }, (_, i) => { const r = random(i + 3)() * 1.6 + 5.2; return [r * Math.cos((i / 11) * 2 * Math.PI), r * Math.sin((i / 11) * 2 * Math.PI)]; });
const floe = new THREE.Mesh(slab(floeShape, -1.4, 0.35, 0.25), new THREE.MeshPhysicalMaterial({ color: '#dff4ff', roughness: 0.16, transparent: true, opacity: 0.88, envMapIntensity: 1.6, emissive: '#2a7fb5', emissiveIntensity: 0.25 }));
const floeAt = polar(40, 292);
floe.position.set(floeAt.x, 0, floeAt.z);
lake.group.add(floe);

// ---------- Light ----------
const lamp = new THREE.SpotLight('#ffb977', 5200000, 0, 0.62, 0.5, 2);
lamp.position.copy(LAMP).multiplyScalar(K);
lamp.target.position.set(0, 90 * K, 0);
lamp.castShadow = true;
lamp.shadow.mapSize.set(2048, 2048);
lamp.shadow.camera.near = 60;
lamp.shadow.camera.far = 320;
lamp.shadow.bias = -0.0006;
lamp.shadow.normalBias = 0.12;
lamp.intensity = 15000;
scene.add(lamp, lamp.target);
const moon = new THREE.DirectionalLight('#6fa4ff', 1.1);
moon.position.set(60, 130, -200);
scene.add(moon);
const local = new THREE.PointLight('#7fd0ff', 0, 60, 1.6); // follows the visitor in the dark places
const local2 = new THREE.PointLight('#ff8a45', 0, 60, 1.6);
scene.add(local, local2);

// ---------- Places ----------
const arms = Array.from({ length: 6 }, (_, i) => spin(flakeOutline({ from: 9, to: 71, stem: 11.4, twig: 9.4, twigs: [[28, 18.2], [44, 23.2], [60, 15.2]] }), 30 + 60 * i));
const base = () => machine.state.snowTop;
const near = (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 < r * r;
// x and y are those of the plan (y goes away from the visitor's first view, as in the drawing)
const PLACES = [
  {
    id: 'table', name: 'The table', at: [316, 292], look: [-52, 118, 0], env: 0.9, floor: () => -4,
    free: (x, y) => { const r = Math.hypot(x, y); return r > 128 && r < 620; },
    text: 'You are eight millimetres tall. In front of you stands an engine that burns nothing. It runs on a bowl of snow.',
  },
  {
    id: 'copper', name: 'Copper streets', at: [315, 69], look: [0, 78, 0], env: 0.8, floor: () => base() + E.warmTop,
    free: (x, y) => {
      const r = Math.hypot(x, y);
      if (r > 78 || near(x, y, E.pistonX, 0, 14.5) || near(x, y, 0, 0, 9.5)) return false;
      if (r > 43) { const a = (((Math.atan2(y, x) * 180) / Math.PI) % 10 + 10) % 10; const d = Math.min(a, 10 - a); if (rad(d) * r < 1.9) return false; }
      for (const [x0, x1] of [[14.5, 23.5], [-13.5, -4.5]]) if (x > x0 - 1.4 && x < x1 + 1.4 && Math.abs(y) > 13.6 && Math.abs(y) < 28.4) return false;
      return true;
    },
    text: 'The room is warm. These copper walls take its heat: {in} watts, no more than a small night light. Overhead, the snowflake turns.',
  },
  {
    id: 'wind', name: 'The wind', at: [73, 63.5], look: null, facing: [50, 19], env: 0.35, floor: () => base() + E.plateH,
    free: (x, y) => { const r = Math.hypot(x, y); return r > 62.1 && r < 64.9; },
    text: 'Inside the engine. The white wall is a disc of foam. Each time it moves, all the air rushes past you: up to the warm side, then down to the cold one.',
  },
  {
    id: 'ice', name: 'The ice hall', at: [60, 63], look: [0, -5.5, 0], env: 0.42, floor: (x, y) => base() - E.hallH + bump(x, -y),
    free: (x, y) => Math.hypot(x, y) < 71 && Math.hypot(x, y) > 17 && !inArm(arms, x, y),
    text: 'Under the cold plate. The blue walls are the arms of a snowflake. They carry the engine, and they melt their way into the snow.',
  },
  {
    id: 'lake', name: 'The lake', at: [292, 40], look: [0, 40, 0], env: 0.22, floor: () => lake.level + 0.35,
    free: (x, y) => near(x, y, 40 * Math.cos(rad(292)), 40 * Math.sin(rad(292)), 3.6),
    text: 'The exhaust. Snow comes in, water goes out: {water} of a glass so far. It will rise until the bowl is empty.',
  },
  {
    id: 'deck', name: 'The crank deck', at: [180, 18], look: [44, 121, 0], env: 0.9, floor: () => base() + E.axisH + 11,
    free: (x, y) => x > -20.4 && x < -11.6 && Math.abs(y) < 7,
    text: 'All that heat, and this is what is left as movement: a snowflake that turns. The rest went to melt the snow.',
  },
];
let place = 0;
const setWarmth = (v) => {
  warmth = THREE.MathUtils.clamp(v, 8, 30);
  slider.value = String(warmth);
  reading.textContent = `${warmth} °C`;
};

// ---------- The visitor ----------
const camera = new THREE.PerspectiveCamera(68, 1, 0.04, 1400);
const rig = new THREE.Group();
rig.add(camera);
scene.add(rig);
const me = { x: 0, y: 0, yaw: 0, pitch: 0, tx: null, ty: null };
// In a headset: signs to point at, and jumps on the floor
const signs = makeSigns(renderer, rig, PLACES.map((p) => p.name), {
  go: (i) => go(i),
  warmer: () => setWarmth(warmth + 4),
  colder: () => setWarmth(warmth - 4),
  refill: () => { left = 1; },
  jump: (point) => {
    const x = point.x / K;
    const y = -point.z / K;
    if (PLACES[place].free(x, y)) { me.x = x; me.y = y; }
  },
  turn: (a) => { me.yaw += a; rig.rotation.y = me.yaw; },
});
const EYE = 1.6;
const lookAt = (p) => {
  const eye = new THREE.Vector3(me.x, PLACES[place].floor(me.x, me.y) + EYE / K, -me.y);
  const d = new THREE.Vector3(...p).sub(eye);
  me.yaw = Math.atan2(-d.x, -d.z);
  me.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
};
export function go(i) {
  place = i;
  if (i) { shrink = 1; shrinking = false; size(); document.body.classList.add('inside'); }
  const p = PLACES[i];
  me.x = p.at[1] * Math.cos(rad(p.at[0]));
  me.y = p.at[1] * Math.sin(rad(p.at[0]));
  me.tx = me.ty = null;
  lake.step(0, now, left, 1);
  if (p.look) lookAt([p.look[0], p.id === 'table' ? p.look[1] : p.id === 'lake' ? p.look[1] : base() + p.look[1], p.look[2]]);
  else [me.yaw, me.pitch] = p.facing.map(rad);
  snow.hall.visible = p.id === 'ice'; // nobody sees it from anywhere else
  M.foam.bumpScale = p.id === 'wind' ? 0.9 : 0; // from afar the cells would only shimmer
  document.body.dataset.place = p.id;
  document.querySelectorAll('nav button').forEach((b, k) => b.setAttribute('aria-current', k === i ? 'true' : 'false'));
  if (renderer.xr.isPresenting) rig.rotation.y = me.yaw;
  signs.here(i);
  words(true);
}

// ---------- Shrinking ----------
// The visit starts at the size of a person, sitting at the table. `shrink` goes from 0 (a person) to 1 (eight millimetres).
let shrink = still ? 1 : 0;
let shrinking = false;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const eyeNow = new THREE.Vector3();
const aimNow = new THREE.Vector3();
function person() {
  const tall = innerWidth < innerHeight;
  const e = shrink * shrink * shrink * (shrink * (6 * shrink - 15) + 10);
  const small = PLACES[0];
  const x1 = small.at[1] * Math.cos(rad(small.at[0]));
  const z1 = -small.at[1] * Math.sin(rad(small.at[0]));
  const y1 = small.floor() + EYE / K;
  const [x0, y0, z0] = tall ? [330, 470, 830] : [430, 380, 640];
  const h = Math.exp(Math.log(y0) + (Math.log(y1 + 4) - Math.log(y0)) * e) - 4 * e; // each second divides the height by the same number
  const far = (h - y1) / (y0 - y1);
  const side = 0.72 * far + 0.28 * (1 - e);
  eyeNow.set(x1 + (x0 - x1) * side, h, z1 + (z0 - z1) * side);
  const a = tall ? [0, 235, 0] : [-150, 128, 0];
  aimNow.set(a[0] + (small.look[0] - a[0]) * e, a[1] + (small.look[1] - a[1]) * e, 0);
  rig.position.set(0, 0, 0);
  camera.position.copy(eyeNow).multiplyScalar(K);
  camera.lookAt(aimNow.multiplyScalar(K));
  const wide = tall ? 84 : 68;
  camera.fov = (tall ? 44 : 34) + (wide - (tall ? 44 : 34)) * e;
  camera.updateProjectionMatrix();
}

// ---------- Time ----------
let now = 0;
let angle = rad(40);
let speed = 0.9;
let left = 1;
let warmth = 20;
const difference = () => 0.75 * warmth; // between the two plates, in degrees
const wanted = () => (left <= 0 ? 0 : Math.max(0, (difference() - 9.5) * 0.165));

const caption = document.getElementById('caption');
let said = '';
function words(force) {
  const p = PLACES[place];
  const watts = (5.6 * difference()) / 15;
  const glass = E.water(left) / E.water(0);
  const t = p.text.replace('{in}', watts.toFixed(1)).replace('{water}', glass < 0.12 ? 'a tenth' : glass < 0.3 ? 'a quarter' : glass < 0.6 ? 'half' : 'three quarters');
  if (force || t !== said) { said = t; caption.textContent = t; signs.say(p.name, t); }
}

const keys = new Set();
const forward = new THREE.Vector3();
function walk(dt) {
  if (renderer.xr.isPresenting) return;
  let dx = 0;
  let dy = 0;
  const f = (keys.has('ArrowUp') || keys.has('KeyW') || keys.has('KeyZ') ? 1 : 0) - (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0);
  const s = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') || keys.has('KeyQ') ? 1 : 0);
  const pace = (PLACES[place].id === 'table' ? 26 : 9) * dt;
  if (f || s) {
    me.tx = null;
    dx = (-Math.sin(me.yaw) * f + Math.cos(me.yaw) * s) * pace;
    dy = (Math.cos(me.yaw) * f + Math.sin(me.yaw) * s) * pace;
  } else if (me.tx !== null) {
    const ex = me.tx - me.x;
    const ey = me.ty - me.y;
    const l = Math.hypot(ex, ey);
    if (l < 0.3) me.tx = null;
    else { dx = (ex / l) * Math.min(l, pace); dy = (ey / l) * Math.min(l, pace); }
  }
  if (!dx && !dy) return;
  const { free } = PLACES[place];
  if (free(me.x + dx, me.y + dy)) { me.x += dx; me.y += dy; } else if (free(me.x + dx, me.y)) me.x += dx; else if (free(me.x, me.y + dy)) me.y += dy; else me.tx = null;
}

const canvasEl = renderer.domElement;
let drag = null;
canvasEl.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, far: 0 }; canvasEl.setPointerCapture(e.pointerId); });
canvasEl.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  drag.x = e.clientX;
  drag.y = e.clientY;
  drag.far += Math.abs(dx) + Math.abs(dy);
  const k = (camera.fov * Math.PI) / 180 / innerHeight;
  me.yaw += dx * k * 1.15;
  me.pitch = THREE.MathUtils.clamp(me.pitch + dy * k * 1.15, -1.45, 1.45);
});
canvasEl.addEventListener('pointerup', (e) => {
  if (drag && drag.far < 8) { // a tap on the floor: walk there
    const ndc = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    const h = PLACES[place].floor(me.x, me.y) * K;
    const t = (h - ray.ray.origin.y) / ray.ray.direction.y;
    if (t > 0 && t < 200) { const p = ray.ray.at(t, new THREE.Vector3()).divideScalar(K); me.tx = p.x; me.ty = -p.z; }
  }
  drag = null;
});
addEventListener('keydown', (e) => { keys.add(e.code); const n = Number(e.key); if (n >= 1 && n <= PLACES.length) go(n - 1); });
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

const nav = document.querySelector('nav');
PLACES.forEach((p, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = p.name;
  b.addEventListener('click', () => go(i));
  nav.append(b);
});
slider.addEventListener('input', () => setWarmth(Number(slider.value)));
document.getElementById('refill').addEventListener('click', () => { left = 1; });

function size() {
  const w = innerWidth;
  const h = innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = w < h ? 84 : 68;
  camera.updateProjectionMatrix();
  air.fit(w / h);
}
addEventListener('resize', size);

let envNow = 0.9;
function frame(dt) {
  now += dt;
  const before = pinHeight(angle);
  speed += (wanted() - speed) * Math.min(1, dt * 0.35);
  if (speed < 0.02 && wanted() === 0) speed = 0;
  angle = (angle + speed * dt) % (2 * Math.PI);
  if (left > 0) left = Math.max(0, left - (dt * difference()) / 15 / 540); // a bowl lasts nine minutes here, five hours in the kitchen
  machine.place(angle, left);
  snow.place(left);
  const v = dt > 0 ? (pinHeight(angle) - before) / dt : 0;
  if (place === 2 || place === 0) air.step(Math.min(dt, 0.05), machine.state.displacerY, v, now, place === 2 ? Math.atan2(me.y, me.x) : null);
  lake.step(dt, now, left, 0.4 + speed * 0.7, dripSound);
  floe.position.y = lake.level + Math.sin(now * 0.8) * 0.12;
  floe.rotation.set(Math.sin(now * 0.6) * 0.012, 0, Math.cos(now * 0.7) * 0.012);
  stepRoom(dt, now);
  walk(dt);

  const p = PLACES[place];
  const ground = p.floor(me.x, me.y);
  rig.position.set(me.x * K, ground * K, -me.y * K);
  if (!renderer.xr.isPresenting) rig.rotation.y = 0;
  if (!renderer.xr.isPresenting) {
    camera.position.set(0, EYE, 0);
    camera.rotation.set(me.pitch, me.yaw, 0, 'YXZ');
  }
  if (shrinking) {
    shrink = Math.min(1, shrink + dt / 4.2);
    if (shrink === 1) { shrinking = false; size(); document.body.classList.add('inside'); }
  }
  if (place === 0 && shrink < 1 && !renderer.xr.isPresenting) person();
  // Light of the place
  envNow += (p.env - envNow) * (still ? 1 : Math.min(1, dt * 4));
  scene.environmentIntensity = envNow;
  camera.getWorldDirection(forward);
  const inside = { ice: ['#d6ecff', 60, 5.5], lake: ['#68c8ff', 46, 9], wind: ['#9fd4ff', 9, 1.2], deck: ['#9cc8ff', 210, 0] }[p.id];
  local.intensity = inside ? inside[1] : 0;
  if (inside) {
    local.color.set(inside[0]);
    if (p.id === 'wind') { local.position.set(rig.position.x, (base() + E.plateH + 1) * K, rig.position.z); local2.position.set(rig.position.x, (base() + E.warmBottom - 1.4) * K, rig.position.z); local2.intensity = 26; }
    else if (p.id === 'ice') { local.position.set(polar(70, 60).x * K, (base() - 3) * K, polar(70, 60).z * K); local2.position.set(polar(30, 60).x * K, (base() - 6) * K, polar(30, 60).z * K); local2.color.set('#9fd0ff'); local2.intensity = 26; }
    else if (p.id === 'deck') { local.position.set(2 * K, (base() + E.axisH + 46) * K, -34 * K); local2.position.set(8 * K, (base() + E.axisH - 20) * K, 40 * K); local2.color.set('#8fb8ff'); local2.intensity = 90; }
    else { local.position.set(0, (E.strainerTop - 6) * K, 0); local2.intensity = 0; }
  } else local2.intensity = 0;
  if (p.id === 'wind') local2.color.set('#ff8a45');
  signs.step();
  words(false);
}

// ---------- Sound: wind, drops, no music ----------
let sound = null;
function startSound() {
  const ctx = new AudioContext();
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = buffer.getChannelData(0);
  let b = 0;
  for (let i = 0; i < d.length; i++) { b = 0.985 * b + 0.015 * (Math.random() * 2 - 1); d[i] = b * 7; }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 420;
  band.Q.value = 0.6;
  const wind = ctx.createGain();
  wind.gain.value = 0;
  src.connect(band).connect(wind).connect(ctx.destination);
  src.start();
  sound = { ctx, wind, band };
}
function dripSound(x, z) {
  if (!sound || place !== 4) return;
  const { ctx } = sound;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const t = ctx.currentTime;
  const dist = Math.hypot(x - floe.position.x, z - floe.position.z);
  o.frequency.setValueAtTime(500 + Math.random() * 500, t);
  o.frequency.exponentialRampToValueAtTime(1200 + Math.random() * 900, t + 0.07);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.09 / (1 + dist * 0.05), t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + 0.26);
}
const soundButton = document.getElementById('sound');
soundButton.addEventListener('click', () => {
  if (!sound) startSound();
  else if (sound.ctx.state === 'running') sound.ctx.suspend();
  else sound.ctx.resume();
  const on = !(soundButton.getAttribute('aria-pressed') === 'true');
  soundButton.setAttribute('aria-pressed', String(on));
  soundButton.textContent = on ? 'Sound on' : 'Sound off';
});

// ---------- Start ----------
size();
go(Number(params.get('place') || 0));
if (params.has('left')) left = Number(params.get('left'));
if (params.has('shrink')) shrink = Number(params.get('shrink'));
if (params.has('turn')) angle = rad(Number(params.get('turn')));
if (params.has('spot')) { const [a, d] = params.get('spot').split(',').map(Number); me.x = d * Math.cos(rad(a)); me.y = d * Math.sin(rad(a)); }
if (params.has('yaw')) me.yaw = rad(Number(params.get('yaw')));
if (params.has('pitch')) me.pitch = rad(Number(params.get('pitch')));
document.getElementById('enter').addEventListener('click', () => {
  document.body.classList.add('going');
  if (calm) { shrink = 1; size(); document.body.classList.add('inside'); } else shrinking = true;
});
renderer.xr.addEventListener('sessionstart', () => { rig.rotation.y = me.yaw; renderer.xr.setFoveation(1); });
navigator.xr?.isSessionSupported('immersive-vr').then((yes) => { if (yes) document.body.append(VRButton.createButton(renderer)); }).catch(() => {});

window.world = {
  shoot(t = 2) { // advance the frozen world by t seconds and draw one picture
    for (let i = 0; i < t * 20; i++) frame(0.05);
    renderer.render(scene, camera);
    return [renderer.info.render.triangles, renderer.info.render.calls];
  },
  tick(dt, parts = 2) { // one picture of a film
    for (let i = 0; i < parts; i++) frame(dt / parts);
    renderer.render(scene, camera);
  },
  lines: () => ({ back: new THREE.Color('#0d2747'), material: new THREE.MeshBasicMaterial({ color: '#8fc4ff', wireframe: true, transparent: true, opacity: 0.17, depthWrite: false, fog: false }) }), // the drawing under the picture
  frame, go, setWarmth, me, PLACES, renderer, rig, scene, camera, signs, set(o) { if ('left' in o) left = o.left; if ('warmth' in o) warmth = o.warmth; if ('angle' in o) angle = o.angle; if ('shrink' in o) shrink = o.shrink; },
};
// Smooth on any machine: the picture gets a little softer when the machine cannot follow, and sharper when it can
const best = Math.min(window.devicePixelRatio || 1, 1.75);
let sharp = pixel;
let slow = 0;
let count = 0;
let pace = 16;
let meter = false;
addEventListener('keydown', (e) => { if (e.code === 'KeyP') meter = !meter; });
function keepUp(ms) {
  if (renderer.xr.isPresenting || document.hidden || ms > 200) return;
  pace += (ms - pace) * 0.06;
  if (meter && count % 20 === 0) caption.textContent = `${(1000 / pace).toFixed(0)} pictures a second, ${sharp.toFixed(2)} dots a pixel`;
  if (++count < 50) return;
  if (pace > 25 && sharp > 0.7) { sharp = Math.max(0.7, sharp * 0.84); slow = 1; } else if (pace < 13 && sharp < best && !slow) sharp = Math.min(best, sharp * 1.15);
  else return;
  count = 0;
  renderer.setPixelRatio(sharp);
}

if (!still) {
  renderer.shadowMap.autoUpdate = false;
  let turnOf = 0;
  let last = 0;
  renderer.setAnimationLoop((t) => {
    const dt = Math.min(0.06, (t - last) / 1000 || 0.016);
    keepUp(t - last);
    last = t;
    const buried = PLACES[place].id === 'ice' || PLACES[place].id === 'lake'; // the lamp does not reach there
    renderer.shadowMap.needsUpdate = turnOf++ % (buried ? 60 : renderer.xr.isPresenting ? 8 : 3) === 0; // the shadows move slowly
    frame(dt);
    if (sound) sound.wind.gain.setTargetAtTime(place === 2 ? 0.05 + Math.abs(Math.sin(angle)) * 0.35 * Math.min(1, speed) : 0.03, sound.ctx.currentTime, 0.1);
    renderer.render(scene, camera);
  });
}
