// Everything around the engine: the table, the window with the night and the falling snow, the lamp.
// And everything under it: the hall in the snow and its ice.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { E } from './engine.js';
import { random, sparkling } from './materials.js';
import { polar, rad, turned } from './shapes.js';

const box = (w, h, d, x, y, z, m) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  return o;
};

export const LAMP = new THREE.Vector3(-300, 560, 250);

export function buildRoom(M) {
  const room = new THREE.Group();

  const table = new THREE.Mesh(new THREE.BoxGeometry(3600, 40, 1900), M.table);
  table.position.set(250, -24, 0);
  table.receiveShadow = true;
  const uv = table.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.9, uv.getY(i));
  room.add(table);

  // The window
  const sky = document.createElement('canvas');
  sky.width = 1024;
  sky.height = 768;
  const g = sky.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 768);
  grad.addColorStop(0, '#0b1f46');
  grad.addColorStop(0.55, '#2c5b9c');
  grad.addColorStop(0.8, '#7fa9d8');
  grad.addColorStop(1, '#b9d2ea');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 768);
  const r = random(12);
  for (const [base, amp, color] of [[560, 60, '#5f8cc0'], [620, 46, '#7ea5cf'], [680, 26, '#a9c4e0']]) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, 768);
    const p = r() * 9;
    for (let x = 0; x <= 1024; x += 8) g.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(x * 0.006 + p)) - amp * 0.4 * Math.sin(x * 0.017 + p * 2));
    g.lineTo(1024, 768);
    g.fill();
  }
  g.fillStyle = '#123258';
  for (let i = 0; i < 46; i++) { // fir trees
    const x = r() * 1024;
    const h = 40 + r() * 110;
    const y = 700 + r() * 50;
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      g.moveTo(x, y - h * (1 - k * 0.12));
      g.lineTo(x - h * (0.12 + k * 0.05), y - h * (0.62 - k * 0.2));
      g.lineTo(x + h * (0.12 + k * 0.05), y - h * (0.62 - k * 0.2));
      g.fill();
    }
  }
  const view = new THREE.CanvasTexture(sky);
  view.colorSpace = THREE.SRGBColorSpace;
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(2200, 1500), new THREE.MeshBasicMaterial({ map: view, fog: false }));
  pane.position.set(330, 700, -1500);
  room.add(pane);
  const frame = new THREE.MeshStandardMaterial({ color: '#2c1a10', roughness: 0.7 });
  for (const x of [-1100, -370, 370, 1100]) room.add(box(70, 1600, 90, 330 + x, 700, -1470, frame));
  for (const y of [-20, 760, 1450]) room.add(box(2300, 70, 90, 330, y, -1470, frame));
  room.add(box(9000, 4200, 40, 330, 900, -1560, new THREE.MeshStandardMaterial({ color: '#1b120d', roughness: 0.95 })));

  // Snow falling outside
  const n = 900;
  const flakes = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) flakes.set([330 + (r() - 0.5) * 2150, r() * 1450 - 10, -1440 - r() * 25], i * 3);
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.BufferAttribute(flakes, 3).setUsage(THREE.DynamicDrawUsage));
  const dot = document.createElement('canvas');
  dot.width = dot.height = 32;
  const dg = dot.getContext('2d');
  const soft = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
  soft.addColorStop(0, '#fff');
  soft.addColorStop(0.55, 'rgba(255,255,255,.85)');
  soft.addColorStop(1, 'rgba(255,255,255,0)');
  dg.fillStyle = soft;
  dg.fillRect(0, 0, 32, 32);
  const fall = new THREE.Points(fg, new THREE.PointsMaterial({ color: '#ffffff', map: new THREE.CanvasTexture(dot), size: 3.4, sizeAttenuation: true, transparent: true, opacity: 0.95, depthWrite: false, fog: false }));
  room.add(fall);

  // The lamp
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(70, 190, 150, 48, 1, true), new THREE.MeshStandardMaterial({ color: '#c26f2c', roughness: 0.8, side: THREE.DoubleSide, emissive: '#ff9a45', emissiveIntensity: 0.9 }));
  shade.position.copy(LAMP).add(new THREE.Vector3(-170, 380, 0));
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(48, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a0').multiplyScalar(3), fog: false }));
  bulb.position.copy(LAMP).add(new THREE.Vector3(-170, 360, 0));
  room.add(shade, bulb, box(6, 1500, 6, LAMP.x - 170, LAMP.y + 1200, LAMP.z, M.rubber));

  function step(dt, time) {
    for (let i = 0; i < n; i++) {
      flakes[i * 3 + 1] -= dt * (34 + (i % 9) * 5);
      flakes[i * 3] += Math.sin(time * 0.6 + i) * dt * 12;
      if (flakes[i * 3 + 1] < -10) flakes[i * 3 + 1] = 1440;
    }
    fg.attributes.position.needsUpdate = true;
  }
  return { room, step };
}

// ---------- The snow in the bowl ----------
const noise = (() => {
  const r = random(99);
  const T = Array.from({ length: 4096 }, () => r());
  const at = (x, y) => T[((x & 63) * 64 + (y & 63)) & 4095];
  const f = (t) => t * t * (3 - 2 * t);
  const one = (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const u = f(x - ix);
    const v = f(y - iy);
    return (at(ix, iy) * (1 - u) + at(ix + 1, iy) * u) * (1 - v) + (at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u) * v;
  };
  return (x, y) => one(x, y) * 0.55 + one(x * 2.1 + 9, y * 2.1) * 0.28 + one(x * 4.3, y * 4.3 + 5) * 0.17;
})();

export const bump = (x, z) => (noise(x * 0.16 + 40, z * 0.16 + 40) - 0.5) * 3.2 + (noise(x * 0.6 + 11, z * 0.6 + 70) - 0.5) * 0.7;

export function buildSnow(M) {
  // `block` keeps its bottom on the strainer and is stretched; `hall` goes down with the engine
  const block = new THREE.Group();
  const side = new THREE.Mesh(turned([[0, 0], [80, 0], [81, 0.02], [81, 1], [76.5, 1], [76.5, 0.3]], 160), M.snow);
  side.castShadow = side.receiveShadow = true;
  block.add(side);

  const hall = new THREE.Group();
  const R = 60;
  const A = 220;
  const pos = [];
  const col = [];
  const idx = [];
  const deep = new THREE.Color('#7fbfe8');
  const high = new THREE.Color('#f7fbff');
  const c = new THREE.Color();
  for (let i = 0; i <= R; i++) {
    for (let k = 0; k <= A; k++) {
      const rr = (77.5 * i) / R;
      const a = (k / A) * 2 * Math.PI;
      const x = rr * Math.cos(a);
      const z = -rr * Math.sin(a);
      const lift = THREE.MathUtils.smoothstep(rr, 69, 77.5) * 9.2;
      const h = bump(x, z) * (1 - THREE.MathUtils.smoothstep(rr, 70, 77)) + lift;
      pos.push(x, h - E.hallH, z);
      c.copy(deep).lerp(high, THREE.MathUtils.clamp(0.52 + h * 0.42, 0, 1));
      col.push(c.r, c.g, c.b);
      if (i < R && k < A) {
        const p = i * (A + 1) + k;
        idx.push(p, p + A + 1, p + 1, p + 1, p + A + 1, p + A + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const floor = new THREE.Mesh(g, sparkling(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, emissive: '#1a4a78', emissiveIntensity: 0.22, side: THREE.DoubleSide })));
  floor.receiveShadow = true;
  hall.add(floor);

  // Icicles under the plate and stumps of ice on the floor
  const r = random(31);
  const spikes = [];
  const spike = (x, z, h, w, down) => {
    const s = new THREE.ConeGeometry(w, h, h > 1.6 ? 16 : 9, h > 1.6 ? 14 : 5, true);
    const p = s.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 1 + (noise(p.getY(i) * 2.4 + x + 60, z + 60) - 0.5) * 0.8;
      p.setXYZ(i, p.getX(i) * k + Math.sin(p.getY(i) * 2 + x) * w * 0.12, p.getY(i), p.getZ(i) * k);
    }
    if (down) s.rotateX(Math.PI);
    s.computeVertexNormals();
    s.translate(x, down ? -h / 2 + 0.1 : -E.hallH + bump(x, z) + h / 2 - 0.2, z);
    spikes.push(s);
  };
  for (let i = 0; i < 260; i++) {
    const sector = Math.floor(r() * 6);
    const rr = 30 + r() * 45;
    const spread = Math.min(28, 6 + (rr - 30) * 0.8);
    const off = (r() - 0.5) * spread * 2;
    const p = polar(rr, 60 * sector + off);
    const tall = 0.8 + r() ** 3 * 5.5;
    if (sector === 1 && rr > 40 && Math.abs(rad(off) * rr) < 5 && tall > 1) continue; // keep the visitor's way clear
    spike(p.x, p.z, tall, 0.25 + tall * 0.09, true);
    if (r() < 0.35) spike(p.x, p.z, tall * 0.55, 0.4 + tall * 0.12, false);
  }
  const ice = new THREE.Mesh(mergeGeometries(spikes), new THREE.MeshPhysicalMaterial({ color: '#cfeefe', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.55, envMapIntensity: 3, emissive: '#2a86c4', emissiveIntensity: 0.22, side: THREE.DoubleSide }));
  ice.renderOrder = 3;
  hall.add(ice);

  function place(left) {
    const top = E.snowTop(left);
    block.position.y = E.strainerTop + 0.05;
    block.scale.y = top - E.strainerTop - 0.1;
    hall.position.y = top;
  }
  place(1);
  return { block, hall, place };
}

export const inArm = (() => {
  // Is a point of the hall inside one of the six blue arms (with a margin)?
  return (outlines, x, y) => outlines.some((o) => {
    let inside = false;
    for (let i = 0, j = o.length - 1; i < o.length; j = i++) {
      const [xi, yi] = o[i];
      const [xj, yj] = o[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  });
})();
export { rad };
