// Smaller Than Snow: a walk through an engine that runs on snow. The visitor is 8 millimetres tall.
import * as THREE from 'three';
import { VRButton } from 'three/examples/jsm/webxr/VRButton.js';
import { makeAir } from './air.js';
import { buildEngine, E, pinHeight } from './engine.js';
import { makeMaterials, random, roomLight } from './materials.js';
import { buildRoom, buildSnow, bump, inArm, LAMP } from './room.js';
import { flakeOutline, merge, polar, rad, rod, slab, spin } from './shapes.js';
import { makeLake } from './water.js';
import { makeSigns } from './vr.js';
import { buildCone, buildFrost } from './growth.js';
import { makeJobs } from './jobs.js';
import { makeSound } from './sfx.js';

const K = 0.22; // one millimetre of the engine is 22 cm for the visitor
const params = new URLSearchParams(location.search);
const still = params.has('still'); // a frozen world, for pictures and tests
const story = !still || params.has('story'); // the engine is stopped, and the visitor repairs it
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

// A brass footbridge along the crankshaft, up to the wheel, and a floe of ice on the lake
const WALK = E.axisH - 8;
{
  const box = (x0, x1, y0, y1, h0, h1, bevel = 0.12) => slab([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], h0, h1, bevel);
  const parts = [slab([[-21, 13], [38, 13], [38, 34], [9.5, 34], [9.5, 20.5], [-21, 20.5]], WALK - 0.8, WALK, 0.12)];
  for (const x of [26, -16]) parts.push(box(x - 2.2, x + 2.2, 8.4, 20, WALK - 2.2, WALK - 0.8, 0.15));
  const post = (x, y) => parts.push(rod(new THREE.Vector3(x, 0, -y), 0.28, WALK, WALK + 5, 12));
  for (const x of [-20.4, -12.9, -5.4, 2.1]) post(x, 20);
  for (const [x, y] of [[10, 20], [10, 26.8], [10, 33.5], [18.8, 33.5], [27.6, 33.5], [36.4, 33.5]]) post(x, y);
  for (const h of [WALK + 2.6, WALK + 4.8]) parts.push(box(-20.6, 10.1, 19.85, 20.15, h, h + 0.3, 0.05), box(9.85, 10.15, 20, 33.6, h, h + 0.3, 0.05), box(10, 36.6, 33.35, 33.65, h, h + 0.3, 0.05));
  const bridge = new THREE.Mesh(merge(parts), M.brass);
  bridge.castShadow = bridge.receiveShadow = true;
  machine.engine.add(bridge);
}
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
    id: 'table', name: 'The table', to: 'To the table', at: [316, 292], look: [-52, 118, 0], env: 0.9, floor: () => -4,
    free: (x, y) => { const r = Math.hypot(x, y); return r > 128 && r < 620; },
    text: 'You are eight millimetres tall. In front of you stands an engine that burns nothing. It runs on a bowl of snow.',
    before: 'You are eight millimetres tall. The engine in front of you has stopped. Four things hold it back, and only someone your size can reach them.',
    task: 'Step into the draught. It will carry you up.',
  },
  {
    id: 'copper', name: 'Copper streets', to: 'To the copper', at: [315, 69], look: [0, 60, 0], env: 0.8, floor: () => base() + E.warmTop,
    free: (x, y) => {
      const r = Math.hypot(x, y);
      if (r > 78 || near(x, y, E.pistonX, 0, 14.5) || near(x, y, 0, 0, 9.5)) return false;
      if (r > 43) { const a = (((Math.atan2(y, x) * 180) / Math.PI) % 10 + 10) % 10; const d = Math.min(a, 10 - a); if (rad(d) * r < 1.9) return false; }
      for (const [x0, x1] of [[14.5, 23.5], [-13.5, -4.5]]) if (x > x0 - 1.4 && x < x1 + 1.4 && Math.abs(y) > 13.6 && Math.abs(y) < 28.4) return false;
      return true;
    },
    text: 'The room is warm. These copper walls take its heat: {in} watts, no more than a small night light. Overhead, the snowflake turns.',
    before: 'These copper walls should drink the heat of the room. Under this frost they cannot.',
    task: 'Press on the frost and rub it off, on both sides.',
    after: 'The copper is clean, and the heat comes in again: {in} watts, no more than a small night light.',
  },
  {
    id: 'wind', name: 'The wind', to: 'To the wind', at: [73, 63.5], look: null, facing: [66, 4], env: 0.35, floor: () => base() + E.plateH,
    free: (x, y) => { const r = Math.hypot(x, y); return r > 62.1 && r < 64.9 && !jobs.blocked((Math.atan2(y, x) * 180) / Math.PI); },
    text: 'Inside the engine. The white wall is a disc of foam. Each time it moves, all the air rushes past you: up to the warm side, then down to the cold one.',
    before: 'Inside the engine. The white wall is a disc of foam that should rise, fall and push the air around. Ice has jammed it.',
    task: 'Hit the ice until it breaks. Look on both sides.',
    after: 'The disc is free. Each time it moves, all the air rushes past you: up to the warm side, then down to the cold one.',
  },
  {
    id: 'ice', name: 'The ice hall', to: 'To the ice', at: [60, 63], look: [0, -5.5, 0], env: 0.42, floor: (x, y) => base() - E.hallH + bump(x, -y),
    free: (x, y) => Math.hypot(x, y) < 71 && Math.hypot(x, y) > 17 && !inArm(arms, x, y),
    text: 'Under the cold plate. The blue walls are the arms of a snowflake. They carry the engine, and they melt their way into the snow.',
    before: 'Under the cold plate. It has to touch snow to stay cold, and here the snow has melted away from it.',
    task: 'Throw snow at the warm spots.',
    after: 'The plate is cold again. The blue walls are the arms of a snowflake: they carry the engine, and they melt their way into the snow.',
  },
  {
    id: 'lake', name: 'The lake', to: 'To the lake', at: [292, 40], look: [0, 40, 0], env: 0.22, floor: () => lake.level + 0.35,
    free: (x, y) => Math.hypot(x, y) < 72 && machine.legs.every((p) => !near(x, y, p.x, -p.z, 9.6)),
    text: 'The exhaust. Snow comes in, water goes out: {water} of a glass so far. It will rise until the bowl is empty.',
    before: 'The exhaust. Snow comes in, water goes out. But the drains above you have frozen shut.',
    task: 'Knock the ice out of the holes. Your floe goes where you point.',
    after: 'The water runs again: {water} of a glass so far. The lake will rise until the bowl is empty.',
  },
  {
    id: 'deck', name: 'The wheel', to: 'To the wheel', at: [58, 31], look: [44, 120.5, -33], env: 0.9, floor: () => base() + WALK,
    free: (x, y) => (x > -20 && x < 36.6 && y > 13.8 && y < 19.4) || (x > 10.8 && x < 36.6 && y > 13.8 && y < 32.8),
    text: 'All that heat, and this is what is left as movement: a snowflake that turns. The rest went to melt the snow.',
    before: 'Warm copper, free air, a cold plate, open drains: everything is ready. But an engine like this never starts by itself.',
    task: 'Push the snowflake down, again and again.',
    after: 'It runs! The room pushes, the snow pulls, and between them a snowflake turns.',
  },
];
let place = 0;
let running = !story; // does the engine turn by itself?
let wandering = !story; // a free walk, with every place open
const sound = makeSound();
world.updateMatrixWorld(true);
const jobs = makeJobs({ world, machine, snow, lake, M, sound, base });
if (!story) PLACES.forEach((p) => jobs.finish(p.id));
const ORDER = [1, 2, 3, 4]; // the four repairs; the wheel comes last
const ready = () => ORDER.every((i) => jobs.done(PLACES[i].id));
const goesTo = () => ORDER.find((i) => i !== place && !jobs.done(PLACES[i].id)) ?? 5;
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
const me = { x: 0, y: 0, yaw: 0, pitch: 0, tx: null, ty: null, vx: 0, vy: 0 };
// In a headset: signs to point at, and jumps on the floor
const signs = makeSigns(renderer, rig, PLACES.map((p) => p.name), {
  go: (i) => fly(i),
  next: () => onward(),
  warmer: () => setWarmth(warmth + 4),
  colder: () => setWarmth(warmth - 4),
  refill: () => { left = 1; },
  aim: (ray) => jobs.aim(toMm(ray), PLACES[place].id),
  press: (ray, from) => press(toMm(ray), from.clone().divideScalar(K)),
  toss: (ray, from) => tap(toMm(ray), from.clone().divideScalar(K), false),
  jump: (point) => {
    const x = point.x / K;
    const y = -point.z / K;
    if (PLACES[place].id === 'lake') { me.tx = x; me.ty = y; } else if (PLACES[place].free(x, y)) { me.x = x; me.y = y; }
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
  me.vx = me.vy = 0;
  jobs.draught.hide();
  waited = 0;
  lake.step(0, now, left, 1);
  if (p.look) lookAt([p.look[0], p.id === 'table' ? p.look[1] : p.id === 'lake' ? p.look[1] : base() + p.look[1], p.look[2]]);
  else [me.yaw, me.pitch] = p.facing.map(rad);
  snow.hall.visible = p.id === 'ice'; // nobody sees it from anywhere else
  M.foam.bumpScale = p.id === 'wind' ? 0.9 : 0; // from afar the cells would only shimmer
  document.body.dataset.place = p.id;
  document.querySelectorAll('nav button').forEach((b, k) => b.setAttribute('aria-current', k === i ? 'true' : 'false'));
  document.querySelector('nav').hidden = !wandering;
  mapButton.setAttribute('aria-expanded', String(wandering));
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
let angle = rad(story ? 160 : 40);
let speed = story ? 0 : 0.9;
let left = story ? 0.8 : 1;
let warmth = 20;
const difference = () => 0.75 * warmth; // between the two plates, in degrees
const wanted = () => (left <= 0 || !running ? 0 : Math.max(0, (difference() - 9.5) * 0.165));

const byId = (id) => document.getElementById(id);
const caption = byId('caption');
const taskLine = byId('task');
const meter = byId('meter');
const nextButton = byId('next');
const mapButton = byId('map');
let said = '';
let note = ''; // a short answer to what the visitor has just done
let noteFor = 0;
const tell = (t, long = 5) => { note = t; noteFor = long; };
const canGo = () => !wandering && !flight && (place === 0 || jobs.done(PLACES[place].id));
function words(force) {
  const p = PLACES[place];
  const fixed = jobs.done(p.id) && place > 0;
  const watts = (5.6 * difference()) / 15;
  const glass = E.water(left) / E.water(0);
  const t = (wandering ? p.text : fixed ? p.after : p.before).replace('{in}', watts.toFixed(1)).replace('{water}', glass < 0.12 ? 'a tenth' : glass < 0.3 ? 'a quarter' : glass < 0.6 ? 'half' : 'three quarters');
  const task = noteFor > 0 ? note : wandering || fixed ? '' : p.task;
  const { got, of } = jobs.S[p.id] || { got: 0, of: 0 };
  const part = wandering || fixed || !of ? 0 : p.id === 'deck' ? Math.min(1, speed / CATCH) : got / of;
  const go = canGo() ? (place === 5 ? 'Grow back and look' : PLACES[goesTo()].to) : '';
  const all = [t, task, go, Math.round(part * 100), wandering].join('|');
  if (!force && all === said) return;
  said = all;
  if (caption.textContent !== t) caption.textContent = t;
  taskLine.textContent = task;
  meter.style.setProperty('--part', part);
  meter.hidden = wandering || fixed || !of;
  nextButton.hidden = !go;
  if (go) nextButton.textContent = go;
  document.body.classList.toggle('wandering', wandering);
  signs.free(wandering);
  signs.say(p.name, t, task || (go ? 'Point at the draught, or at the sign below.' : ''), part);
}

// ---------- From one place to the next ----------
// The draught lifts the visitor; frost closes over the eyes, and opens again somewhere else
const veil = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), new THREE.ShaderMaterial({
  uniforms: { shut: { value: 0 }, now: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * vec2(3.2, 3.2); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 vAt; uniform float shut; uniform float now;
    float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      float r = length(vAt); float a = atan(vAt.y, vAt.x);
      float b = a < 0.0 ? a + 6.2831853 : a; float side = smoothstep(2.1, 2.9, abs(a)); // no seam where the angle starts again
      float rush = mix(n2(vec2(a * 9.0, r * 5.0 - now * 9.0)), n2(vec2(b * 9.0, r * 5.0 - now * 9.0)), side) * 0.6 + mix(n2(vec2(a * 26.0, r * 9.0 - now * 15.0)), n2(vec2(b * 26.0, r * 9.0 - now * 15.0)), side) * 0.4;
      float cover = smoothstep(1.25 - shut * 1.75, 1.75 - shut * 1.75, r * 0.75 + rush * 0.55 + 0.2);
      if (cover < 0.004) discard;
      gl_FragColor = vec4(mix(vec3(0.62, 0.8, 0.95), vec3(0.97, 0.99, 1.0), rush), cover);
    }`,
}));
veil.position.z = -0.09;
veil.renderOrder = 100;
veil.visible = false;
veil.frustumCulled = false;
camera.add(veil);
let flight = null;
let waited = 0;
function fly(i, then) {
  if (flight || (still && !params.has('story'))) { if (!flight) go(i); return; }
  flight = { t: 0, to: i, then, over: false };
  jobs.draught.hide();
  sound.rush(1.4);
}
function onward() {
  if (!canGo()) return;
  if (place < 5) fly(goesTo());
  else if (renderer.xr.isPresenting) fly(0, () => { wandering = true; });
  else fly(0, () => { shrink = 0.999; growing = true; document.body.classList.add('going'); document.body.classList.remove('inside'); });
}
// Where the draught blows: on free ground, ahead of the visitor if possible
function draughtSpot() {
  const wide = PLACES[place].id === 'table' ? [44, 34] : PLACES[place].id === 'wind' ? [9, 7, 5.5] : [11, 9, 7.5, 6];
  const ahead = Math.atan2(Math.cos(me.yaw), -Math.sin(me.yaw));
  for (const side of [-13, 0, 13, -28, 28, -45, 45, 70, -70, 100, -100, 140, -140, 180]) {
    for (const d of wide) {
      const x = d * Math.cos(ahead + rad(side));
      const y = d * Math.sin(ahead + rad(side));
      const open = PLACES[place].id === 'wind' ? [1] : [0.2, 0.35, 0.5, 0.65, 0.8, 1, 1.15];
      if (open.every((k) => PLACES[place].free(me.x + k * x, me.y + k * y))) return [me.x + x, me.y + y];
    }
  }
  return [me.x, me.y];
}
function travel(dt) {
  if (canGo() && place < 5 && !jobs.draught.at && !shrinking && shrink === 1) {
    waited += dt;
    if (waited > (place ? 1.5 : 0.8)) jobs.draught.show(...draughtSpot(), ground(), PLACES[place].id === 'table' ? 2.4 : PLACES[place].id === 'wind' ? 0.62 : 0.8, PLACES[goesTo()].to);
  }
  if (!flight) return;
  flight.t += dt / 1.7;
  if (flight.t >= 0.5 && !flight.over) { flight.over = true; go(flight.to); if (flight.then) flight.then(); }
  const u = flight.t < 0.5 ? flight.t * 2 : (1 - flight.t) * 2;
  veil.material.uniforms.shut.value = THREE.MathUtils.smoothstep(u, 0, 0.92);
  veil.material.uniforms.now.value = now;
  veil.visible = flight.t < 1;
  const far = renderer.xr.isPresenting ? 20 : 1; // in a headset, far enough for both eyes
  veil.position.z = -0.09 * far;
  veil.scale.setScalar(far * (far > 1 ? 1.6 : 1));
  if (flight.t >= 1) { flight = null; words(true); }
}

// ---------- Hands ----------
const CATCH = 1.25; // how fast the wheel must turn before the engine goes on alone
const caster = new THREE.Raycaster();
const toMm = (ray) => new THREE.Ray(ray.origin.clone().divideScalar(K), ray.direction.clone());
const ground = () => PLACES[place].floor(me.x, me.y);
function screenRay(cx, cy) {
  caster.setFromCamera(new THREE.Vector2((cx / innerWidth) * 2 - 1, 1 - (cy / innerHeight) * 2), camera);
  return toMm(caster.ray);
}
const hand = () => camera.localToWorld(new THREE.Vector3(0.28, -0.34, -0.35)).divideScalar(K);
function push(k) {
  if (!running && !jobs.done('wind')) { tell('The wheel is stuck: ice still holds the disc of foam.'); sound.creak(); return; }
  speed = Math.min(running ? 3.2 : 2, speed + 0.36 * k);
  if (k > 0.5) sound.creak();
  if (running || speed < CATCH) return;
  if (ready()) {
    running = true;
    jobs.finish('deck');
    sound.rush(2.2);
  } else tell(`It turns, but it does not catch. Still to repair: ${ORDER.filter((i) => !jobs.done(PLACES[i].id)).map((i) => PLACES[i].name.toLowerCase()).join(', ')}.`);
}
// The visitor touches something. Returns what it was, or null
function press(ray, from) {
  if (flight) return null;
  const a = jobs.aim(ray, PLACES[place].id);
  if (!a) return null;
  if (a.kind === 'leave') onward();
  else if (a.far) { me.tx = a.to.x; me.ty = -a.to.z; } else if (a.kind === 'push') push(1);
  else jobs.act(a, from);
  return a;
}
const moving = [machine.shaft, machine.displacer, machine.piston];
const within = (o, list) => { for (let q = o; q; q = q.parent) if (list.includes(q)) return true; return false; };
const metal = [];
machine.engine.traverse((o) => { if (o.material === M.cold) metal.push(o); });
// A tap on nothing special: walk there, or throw a snowball at the wall
function tap(ray, from, walking = true) {
  const p = PLACES[place];
  let t = (ground() - ray.origin.y) / ray.direction.y;
  if (!(t > 0 && t < 900)) t = Infinity;
  if (p.id === 'ice' || p.id === 'table') {
    caster.set(ray.origin.clone().multiplyScalar(K), ray.direction);
    const hit = caster.intersectObjects(p.id === 'ice' ? metal : [machine.root, cone], true).find((q) => q.face && !within(q.object, [air.points]));
    if (hit && hit.distance / K < t - 0.6) {
      const at = hit.point.clone().divideScalar(K);
      const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      if (n.dot(ray.direction) > 0) n.negate();
      const loose = within(hit.object, moving);
      jobs.toss(from, at, () => (loose ? jobs.bits.burst(at, 12, { size: 0.5, color: '#f6faff', away: n }) : jobs.splat(p.id === 'ice' ? 'ice' : within(hit.object, [machine.engine]) ? 'engine' : 'table', at, n)), p.id === 'ice' ? 1 : 1.5);
      return;
    }
  }
  if (walking && t < Infinity) { const q = ray.at(t, new THREE.Vector3()); me.tx = q.x; me.ty = -q.z; }
}

const keys = new Set();
const forward = new THREE.Vector3();
let wake = 0;
function walk(dt) {
  const p = PLACES[place];
  const onLake = p.id === 'lake';
  if (renderer.xr.isPresenting && !onLake) return;
  const f = (keys.has('ArrowUp') || keys.has('KeyW') || keys.has('KeyZ') ? 1 : 0) - (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0);
  const s = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') || keys.has('KeyQ') ? 1 : 0);
  const fast = p.id === 'table' ? 26 : 9;
  let vx = 0;
  let vy = 0;
  if (f || s) {
    me.tx = null;
    vx = (-Math.sin(me.yaw) * f + Math.cos(me.yaw) * s) * fast;
    vy = (Math.cos(me.yaw) * f + Math.sin(me.yaw) * s) * fast;
  } else if (me.tx !== null) {
    const ex = me.tx - me.x;
    const ey = me.ty - me.y;
    const l = Math.hypot(ex, ey);
    if (l < (onLake ? 1.2 : 0.3)) me.tx = null;
    else { const v = Math.min(fast, l * (onLake ? 0.8 : 6)); vx = (ex / l) * v; vy = (ey / l) * v; }
  }
  if (onLake) { // the floe glides, and pushes the water
    me.vx += (vx - me.vx) * Math.min(1, dt * 1.3);
    me.vy += (vy - me.vy) * Math.min(1, dt * 1.3);
    if (p.free(me.x + me.vx * dt, me.y + me.vy * dt)) { me.x += me.vx * dt; me.y += me.vy * dt; } else { me.vx *= -0.35; me.vy *= -0.35; me.tx = null; }
    floe.position.x = me.x;
    floe.position.z = -me.y;
    wake += Math.hypot(me.vx, me.vy) * dt;
    if (wake > 4.5) { wake = 0; lake.ring(me.x, -me.y, now); }
    return;
  }
  let dx = vx * dt;
  let dy = vy * dt;
  if (!dx && !dy) return;
  if (p.id === 'wind') { // the corridor is round: one walks along it
    const a = Math.atan2(me.y, me.x);
    const way = me.tx === null ? (-Math.sin(a) * dx + Math.cos(a) * dy) / 63.5 : Math.atan2(Math.sin(Math.atan2(me.ty, me.tx) - a), Math.cos(Math.atan2(me.ty, me.tx) - a));
    const turn = me.tx === null ? way : Math.sign(way) * Math.min(Math.abs(way), (fast * dt) / 63.5);
    if (me.tx !== null && Math.abs(way) < 0.004) { me.tx = null; return; }
    dx = 63.5 * Math.cos(a + turn) - me.x;
    dy = 63.5 * Math.sin(a + turn) - me.y;
    if (p.free(me.x + dx, me.y + dy)) { me.x += dx; me.y += dy; } else me.tx = null;
    if (jobs.draught.at && Math.hypot(me.x - jobs.draught.at.x, me.y - jobs.draught.at.y) < 2.2 * jobs.draught.at.size) onward();
    return;
  }
  const { free } = p;
  if (free(me.x + dx, me.y + dy)) { me.x += dx; me.y += dy; } else if (free(me.x + dx, me.y)) me.x += dx; else if (free(me.x, me.y + dy)) me.y += dy; else me.tx = null;
  if (jobs.draught.at && Math.hypot(me.x - jobs.draught.at.x, me.y - jobs.draught.at.y) < 2.2 * jobs.draught.at.size) onward();
}

const canvasEl = renderer.domElement;
let drag = null;
let scraped = 0;
canvasEl.addEventListener('pointerdown', (e) => {
  const a = PLACES[place] && shrink === 1 ? press(screenRay(e.clientX, e.clientY), hand()) : null;
  drag = { x: e.clientX, y: e.clientY, far: 0, on: a && !a.far ? a.kind : a ? 'walk' : null };
  if (drag.on === 'wipe') scraped = 0.15;
  canvasEl.setPointerCapture(e.pointerId);
});
canvasEl.addEventListener('pointermove', (e) => {
  if (!drag) {
    if (e.pointerType === 'mouse' && !flight) canvasEl.style.cursor = jobs.aim(screenRay(e.clientX, e.clientY), PLACES[place].id) ? 'pointer' : 'grab';
    return;
  }
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (drag.on === 'wipe') { // the hand rubs along its whole way, not only where the mouse stops
    const n = Math.min(8, 1 + Math.floor(Math.hypot(dx, dy) / 14));
    for (let i = 1; i <= n; i++) {
      const a = jobs.aim(screenRay(drag.x + (dx * i) / n, drag.y + (dy * i) / n), PLACES[place].id);
      if (a && a.kind === 'wipe' && !a.far && jobs.act(a, null)) scraped = 0.15;
    }
  } else if (drag.on === 'push') { if (dy > 0) push(Math.min(1, dy * 0.012)); }
  drag.x = e.clientX;
  drag.y = e.clientY;
  drag.far += Math.abs(dx) + Math.abs(dy);
  if (drag.on === 'wipe' || drag.on === 'push') return;
  const k = (camera.fov * Math.PI) / 180 / innerHeight;
  me.yaw += dx * k * 1.15;
  me.pitch = THREE.MathUtils.clamp(me.pitch + dy * k * 1.15, -1.45, 1.45);
});
canvasEl.addEventListener('pointerup', (e) => {
  if (drag && drag.far < 8 && !drag.on && shrink === 1 && !flight) tap(screenRay(e.clientX, e.clientY), hand());
  drag = null;
});
canvasEl.addEventListener('pointercancel', () => { drag = null; });
addEventListener('keydown', (e) => {
  keys.add(e.code);
  const n = Number(e.key);
  if (n >= 1 && n <= PLACES.length && shrink === 1) fly(n - 1);
  if (e.code === 'Space' && !e.repeat && shrink === 1 && !(e.target instanceof HTMLButtonElement)) { // without a mouse: touch what is in the middle of the view
    const ray = screenRay(innerWidth / 2, innerHeight / 2);
    if (!press(ray, hand())) tap(ray, hand(), false);
    e.preventDefault();
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

const nav = document.querySelector('nav');
PLACES.forEach((p, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = p.name;
  b.addEventListener('click', () => fly(i));
  nav.append(b);
});
slider.addEventListener('input', () => setWarmth(Number(slider.value)));
document.getElementById('refill').addEventListener('click', () => { left = 1; });
nextButton.addEventListener('click', onward);
mapButton.addEventListener('click', () => { nav.hidden = !nav.hidden; mapButton.setAttribute('aria-expanded', String(!nav.hidden)); });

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
let rock = 0;
let rocking = 0;
let gust = 0;
let growing = false;
function frame(dt) {
  now += dt;
  const before = pinHeight(angle + rock);
  speed += (wanted() - speed) * Math.min(1, dt * 0.35);
  if (speed < 0.02 && wanted() === 0) speed = 0;
  const half = Math.floor((angle + speed * dt - 1.2) / Math.PI) !== Math.floor((angle - 1.2) / Math.PI);
  if (half && speed > 0.3) sound.beat([0.25, 0.7, 0.8, 0.35, 0.25, 1][place] * Math.min(1, speed));
  angle = (angle + speed * dt) % (2 * Math.PI);
  // Free again but not running yet: the disc rocks, and the air with it
  rocking += ((!running && jobs.done('wind') && speed < 0.3 ? 1 : 0) - rocking) * Math.min(1, dt * 0.8);
  rock = 0.42 * rocking * Math.sin(now * 1.7);
  if (!running) left += (0.8 - 0.022 * jobs.S.lake.got - left) * Math.min(1, dt * 0.6);
  else if (left > 0) left = Math.max(0, left - (dt * difference()) / 15 / 540); // a bowl lasts nine minutes here, five hours in the kitchen
  machine.place(angle + rock, left);
  snow.place(left);
  const v = dt > 0 ? (pinHeight(angle + rock) - before) / dt : 0;
  gust = v;
  if (place === 2 || place === 0) air.step(Math.min(dt, 0.05), machine.state.displacerY, v, now, place === 2 ? Math.atan2(me.y, me.x) : null);
  lake.step(dt, now, left, jobs.done('lake') ? 0.4 + speed * 0.7 : 0.12, (x, z) => { if (place === 4) sound.drop(1 / (1 + 0.05 * Math.hypot(x - floe.position.x, z - floe.position.z))); });
  floe.position.y = lake.level + Math.sin(now * 0.8) * 0.12;
  floe.rotation.set(Math.sin(now * 0.6) * 0.012, 0, Math.cos(now * 0.7) * 0.012);
  stepRoom(dt, now);
  if (!flight) walk(dt);
  travel(dt);
  noteFor = Math.max(0, noteFor - dt);
  scraped = Math.max(0, scraped - dt);

  const p = PLACES[place];
  const ground = p.floor(me.x, me.y);
  jobs.step(dt, now, p.id, ground, wandering);
  const eye = p.id === 'lake' ? Math.min(EYE, (E.strainerTop - 3.2 - ground) * K) : EYE; // when the water is high, one crouches under the strainer
  rig.position.set(me.x * K, ground * K - (renderer.xr.isPresenting ? EYE - eye : 0), -me.y * K);
  if (!renderer.xr.isPresenting) rig.rotation.y = 0;
  if (!renderer.xr.isPresenting) {
    const up = flight && !flight.over ? 0.5 * THREE.MathUtils.smoothstep(flight.t * 2, 0, 1) : 0; // the draught lifts
    camera.position.set(0, eye + up, 0);
    camera.rotation.set(me.pitch, me.yaw, 0, 'YXZ');
  }
  if (shrinking) {
    shrink = Math.min(1, shrink + dt / 4.2);
    if (shrink === 1) { shrinking = false; size(); document.body.classList.add('inside'); }
  }
  if (growing) {
    shrink = Math.max(0, shrink - dt / 6);
    if (shrink === 0) { growing = false; document.body.classList.add('over'); }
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

// ---------- Sound: wind, drops, ice; no music ----------
const soundButton = document.getElementById('sound');
const showSound = () => { soundButton.setAttribute('aria-pressed', String(sound.on)); soundButton.textContent = sound.on ? 'Sound on' : 'Sound off'; };
soundButton.addEventListener('click', () => { sound.toggle(); setTimeout(showSound, 120); });

const hum = () => {
  sound.wind(place === 2 ? 0.03 + Math.min(0.4, Math.abs(gust) * 0.1) : 0.03);
  sound.scrape(scraped > 0 ? 0.14 : 0);
};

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
  sound.start();
  setTimeout(showSound, 120);
  if (calm) { shrink = 1; size(); document.body.classList.add('inside'); } else shrinking = true;
});
document.getElementById('again').addEventListener('click', () => {
  document.body.classList.remove('over');
  wandering = true;
  words(true);
  if (calm) { shrink = 1; size(); document.body.classList.add('inside'); } else shrinking = true;
  nav.hidden = false;
});
renderer.xr.addEventListener('sessionstart', () => { shrinking = growing = false; shrink = 1; document.body.classList.add('inside'); rig.rotation.y = me.yaw; renderer.xr.setFoveation(1); sound.start(); });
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
  frame, go, fly, onward, press, tap, push, jobs, screenRay, hand, sound, hum, look: () => ({ place, running, wandering, speed, left, angle, flight: !!flight, shrink, x: me.x, y: me.y, caption: caption.textContent, task: taskLine.textContent, next: nextButton.hidden ? '' : nextButton.textContent }), setWarmth, me, PLACES, renderer, rig, scene, camera, signs, set(o) { if ('left' in o) left = o.left; if ('warmth' in o) warmth = o.warmth; if ('angle' in o) angle = o.angle; if ('shrink' in o) shrink = o.shrink; },
};
// Smooth on any machine: the picture gets a little softer when the machine cannot follow, and sharper when it can
const best = Math.min(window.devicePixelRatio || 1, 1.75);
let sharp = pixel;
let slow = 0;
let count = 0;
let pace = 16;
let gauge = false;
addEventListener('keydown', (e) => { if (e.code === 'KeyP') gauge = !gauge; });
function keepUp(ms) {
  if (renderer.xr.isPresenting || document.hidden || ms > 200) return;
  pace += (ms - pace) * 0.06;
  if (gauge && count % 20 === 0) caption.textContent = `${(1000 / pace).toFixed(0)} pictures a second, ${sharp.toFixed(2)} dots a pixel`;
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
    hum();
    renderer.render(scene, camera);
  });
}
