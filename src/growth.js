// Things that grow, made from rules: hoarfrost in the ice hall, and a pine cone on the table.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { E } from './engine.js';
import { random } from './materials.js';
import { bump, inArm } from './room.js';
import { flakeOutline, spin } from './shapes.js';

// One blade of frost: a flat six-sided crystal with a ridge down its middle, one unit high
export function blade() {
  const side = [[0, 0], [0.13, 0.16], [0.17, 0.5], [0.11, 0.8], [0, 1]];
  const pos = [];
  const push = (...p) => p.forEach((q) => pos.push(...q));
  for (const m of [1, -1]) {
    for (const f of [1, -1]) {
      for (let i = 0; i < side.length - 1; i++) {
        const a = [side[i][0] * m, side[i][1], 0];
        const b = [side[i + 1][0] * m, side[i + 1][1], 0];
        const ra = [0, side[i][1], i ? 0.035 * f : 0];
        const rb = [0, side[i + 1][1], i < side.length - 2 ? 0.035 * f : 0];
        if (m * f > 0) push(ra, a, b, ra, b, rb); else push(ra, b, a, ra, rb, b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export function buildFrost() {
  const r = random(77);
  const list = [];
  const up = new THREE.Vector3(0, 1, 0);
  const cluster = (x, y, z, size, sign, count, out = null) => {
    const turn = out ? new THREE.Quaternion().setFromUnitVectors(up, out) : null;
    for (let i = 0; i < count; i++) {
      const a = r() * 2 * Math.PI;
      const lean = 0.12 + r() ** 0.7 * 1.0;
      const dir = new THREE.Vector3(Math.sin(lean) * Math.cos(a), Math.cos(lean) * sign, Math.sin(lean) * Math.sin(a));
      if (turn) dir.applyQuaternion(turn);
      const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(up, r() * Math.PI));
      const h = size * (1.15 - lean * 0.6) * (0.6 + r() * 0.7);
      const w = h * (0.55 + r() * 0.6);
      list.push(new THREE.Matrix4().compose(new THREE.Vector3(x + dir.x * size * 0.1, y + (out ? dir.y * size * 0.1 : 0), z + dir.z * size * 0.1), q, new THREE.Vector3(w, h, w * 1.4)));
    }
  };
  // Along the foot of every blue wall, a few high on the walls, and hanging in the corners under the plate
  const arm = flakeOutline({ from: 11, to: 71, stem: 9, twig: 7, twigs: [[28, 17], [44, 22], [60, 14]] });
  const arms = Array.from({ length: 6 }, (_, i) => spin(arm, 30 + 60 * i));
  const wall = (x, y, reach) => { // the direction of the nearest wall, if there is one
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * 2 * Math.PI;
      if (inArm(arms, x + reach * Math.cos(a), y + reach * Math.sin(a))) return a;
    }
    return null;
  };
  let feet = 0;
  for (let i = 0; i < 9000 && feet < 170; i++) {
    const d = Math.sqrt(r()) * 73;
    const a = r() * 2 * Math.PI;
    const x = d * Math.cos(a);
    const y = d * Math.sin(a);
    if (d < 17 || inArm(arms, x, y)) continue;
    const w = wall(x, y, 0.9);
    if (w === null) continue;
    feet++;
    cluster(x, -E.hallH + bump(x, -y) - 0.25, -y, 0.9 + r() ** 2.2 * 3.4, 1, 10 + Math.floor(r() * 9));
    if (r() < 0.35) cluster(x, 0.05, -y, 0.6 + r() ** 2 * 1.6, -1, 9 + Math.floor(r() * 6));
    if (r() < 0.4) {
      const up1 = new THREE.Vector3(-Math.cos(w), 0.3, Math.sin(w)).normalize();
      cluster(x + 0.75 * Math.cos(w), -E.hallH + 1.5 + r() * 7.5, -(y + 0.75 * Math.sin(w)), 0.5 + r() ** 2 * 1.3, 1, 8 + Math.floor(r() * 6), up1);
    }
  }
  const m = new THREE.MeshPhysicalMaterial({ color: '#d8eeff', roughness: 0.16, metalness: 0.05, envMapIntensity: 2.2, emissive: '#2a78b8', emissiveIntensity: 0.2, side: THREE.DoubleSide, flatShading: true });
  const mesh = new THREE.InstancedMesh(blade(), m, list.length);
  list.forEach((x, i) => mesh.setMatrixAt(i, x));
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  return mesh;
}

// A pine cone, 64 mm long: woody scales placed one after the other, turned by the golden angle
export function buildCone() {
  const r = random(5);
  const N = 132;
  const parts = [];
  const wood = new THREE.Color('#6b4226');
  const tip = new THREE.Color('#b98a5c');
  const dark = new THREE.Color('#2a170c');
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const y = 4 + 56 * t ** 0.92;
    const belly = Math.sin(Math.PI * (0.1 + 0.9 * (1 - t) ** 0.72)) ** 0.75;
    const L = 5.5 + 17 * belly; // length of the scale
    const W = 3.6 + 6.4 * belly;
    const open = 1.18 - 1.05 * t + (r() - 0.5) * 0.12; // the lower ones lie flat, the upper ones stand
    const g = new THREE.BoxGeometry(1, 1, 1, 6, 2, 8);
    const p = g.attributes.position;
    const col = [];
    for (let k = 0; k < p.count; k++) {
      const u = p.getX(k) * 2; // across
      const v = p.getY(k) * 2; // thickness
      const w = p.getZ(k) + 0.5; // from the core to the tip
      const wide = W * (0.35 + 0.65 * Math.sin(Math.min(1, w * 1.08) * 0.5 * Math.PI)) * (w > 0.78 ? Math.sqrt(Math.max(0.03, 1 - ((w - 0.78) / 0.225) ** 2)) : 1);
      const thick = 0.7 + 2.1 * THREE.MathUtils.smoothstep(w, 0.62, 0.92) * (1 - 0.35 * u * u);
      const curl = 3.2 * w * w * (0.4 + belly);
      p.setXYZ(k, u * wide * 0.5, v * thick * 0.5 + curl - 0.12 * W * u * u * w, w * L);
      c.copy(dark).lerp(wood, Math.min(1, w * 1.25)).lerp(tip, THREE.MathUtils.smoothstep(w, 0.72, 0.95) * (0.65 + r() * 0.35));
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    g.rotateX(-(Math.PI / 2 - open) * 1.0);
    g.translate(0, y, 1.2);
    g.rotateY(i * 2.39996 + (r() - 0.5) * 0.08);
    parts.push(g);
  }
  const g = mergeGeometries(parts);
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
