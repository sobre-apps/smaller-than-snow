// What a visitor can do. The engine has stopped, and four things hold it back: frost on the copper, ice in the
// air gap, bare spots under the cold plate and drains frozen shut. Then someone has to push the wheel.
// Positions are in millimetres; a ray comes in the frame of the world group.
import * as THREE from 'three';
import { E } from './engine.js';
import { blade } from './growth.js';
import { random, sparkling } from './materials.js';
import { polar, rad } from './shapes.js';

const UP = new THREE.Vector3(0, 1, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const NONE = new THREE.Matrix4().makeScale(0, 0, 0);

// A lump of ice: a ball with its corners moved, seen in flat facets
function lump(seed) {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const h = Math.sin(Math.round(v.x * 50) * 12.9 + Math.round(v.y * 50) * 78.2 + Math.round(v.z * 50) * 37.7 + seed) * 43758.5;
    v.multiplyScalar(0.74 + 0.42 * (h - Math.floor(h)));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// A lump of snow: round, uneven, packed by hand
function clod(seed, flat = 1) {
  const g = new THREE.SphereGeometry(1, 26, 18);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  const wave = (x, y, z) => Math.sin(x * 3.1 + seed) * Math.cos(y * 2.7 - seed) + 0.6 * Math.sin(z * 5.3 + x * 2.2 + seed * 2) * Math.cos(x * 6.1 - y * 4.4) + 0.35 * Math.sin(x * 11 + z * 9 + seed) * Math.cos(y * 12 - z * 7);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(0.9 + 0.11 * wave(v.x, v.y, v.z));
    const low = Math.max(0, -v.y);
    p.setXYZ(i, v.x * (1 + 0.5 * low * (1 - flat)), v.y * flat, v.z * (1 + 0.5 * low * (1 - flat)));
  }
  g.computeVertexNormals();
  return g;
}

// ---------- Chips of ice, crumbs of snow and splashes ----------
function makeBits(parent, n) {
  const g = new THREE.OctahedronGeometry(1, 0);
  g.scale(0.55, 1.1, 0.4);
  const mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0, envMapIntensity: 2.4, emissive: '#6fb4e6', emissiveIntensity: 0.35, flatShading: true }), n);
  mesh.frustumCulled = false;
  const list = Array.from({ length: n }, () => ({ p: V(0, -999, 0), v: V(0, 0, 0), s: 0, life: 0, q: new THREE.Quaternion(), w: V(0, 0, 1), turn: 0 }));
  const color = new THREE.Color();
  list.forEach((_, i) => { mesh.setMatrixAt(i, NONE); mesh.setColorAt(i, color.set('#d9efff')); });
  parent.add(mesh);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s3 = new THREE.Vector3();
  let next = 0;
  let busy = 0;
  return {
    mesh,
    burst(at, count, { size = 0.5, speed = 14, lift = 8, color: c = '#d9efff', away = null, long = 1.6 } = {}) {
      for (let k = 0; k < count; k++) {
        const b = list[next];
        b.p.copy(at).add(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(size * 2.4));
        b.v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(speed);
        b.v.y += lift * (0.4 + Math.random());
        if (away) b.v.addScaledVector(away, speed * (0.3 + Math.random() * 0.5));
        b.s = size * (0.35 + Math.random() * 0.9);
        b.life = long * (0.6 + Math.random() * 0.7);
        b.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
        b.turn = 4 + Math.random() * 10;
        mesh.setColorAt(next, color.set(c));
        next = (next + 1) % n;
      }
      mesh.instanceColor.needsUpdate = true;
      busy = 2.4;
    },
    step(dt, floor, wet) {
      if (busy <= 0) return;
      busy -= dt;
      list.forEach((b, i) => {
        if (b.life <= 0) return;
        b.life -= dt;
        b.v.y -= 32 * dt;
        b.p.addScaledVector(b.v, dt);
        if (b.p.y < floor + b.s * 0.4) {
          if (wet) b.life = 0;
          else { b.p.y = floor + b.s * 0.4; b.v.y = Math.abs(b.v.y) > 4 ? -b.v.y * 0.32 : 0; b.v.x *= 0.6; b.v.z *= 0.6; b.turn *= 0.5; }
        }
        b.q.multiply(q.setFromAxisAngle(b.w, b.turn * dt));
        const s = b.life > 0 ? b.s * Math.min(1, b.life / 0.4) : 0;
        mesh.setMatrixAt(i, m4.compose(b.p, b.q, s3.setScalar(s)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------- Snowballs, and the marks they leave ----------
function makeSplats(parent, n, M) {
  const mesh = new THREE.InstancedMesh(clod(3.3, 0.5), M.snowball, n);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  for (let i = 0; i < n; i++) mesh.setMatrixAt(i, NONE);
  parent.add(mesh);
  let next = 0;
  const m4 = new THREE.Matrix4();
  return (at, normal, size) => {
    const q = new THREE.Quaternion().setFromUnitVectors(UP, normal);
    for (let k = 0; k < 4; k++) { // one lump and three crumbs around it
      const side = V(Math.random() - 0.5, 0, Math.random() - 0.5).applyQuaternion(q).multiplyScalar(k ? size * 2.3 : 0);
      const s = k ? size * (0.25 + Math.random() * 0.3) : size;
      mesh.setMatrixAt(next, m4.compose(at.clone().add(side), q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, Math.random() * 6)), V(s, s * (0.8 + Math.random() * 0.5), s)));
      next = (next + 1) % n;
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

// ---------- The draught that carries the visitor to the next place ----------
function makeDraught(parent) {
  const group = new THREE.Group();
  const uniforms = { now: { value: 0 }, strong: { value: 0 }, tint: { value: new THREE.Color('#ffb56b') } };
  const g = new THREE.CylinderGeometry(1, 0.55, 1, 40, 8, true);
  g.translate(0, 0.5, 0);
  const m = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vAt; uniform float now; uniform float strong; uniform vec3 tint;
      float streak(float n, float twist, float fast, float thin) { float u = fract(vAt.x * n + vAt.y * twist - now * fast); return pow(max(0.0, 1.0 - abs(u * 2.0 - 1.0)), thin); }
      void main() {
        float s = streak(5.0, 1.6, 0.55, 14.0) + 0.7 * streak(8.0, 2.7, 0.9, 18.0) + 0.5 * streak(13.0, 3.4, 1.3, 10.0);
        float ends = smoothstep(0.0, 0.08, vAt.y) * (1.0 - smoothstep(0.45, 1.0, vAt.y));
        float a = clamp(s, 0.0, 1.0) * ends * strong;
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(tint, vec3(1.0), 0.35 * s), a);
        #include <colorspace_fragment>
      }`,
  });
  const outer = new THREE.Mesh(g, m);
  const inner = new THREE.Mesh(g, m);
  inner.scale.set(0.55, 1.15, 0.55);
  outer.renderOrder = inner.renderOrder = 9;
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 128;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
  label.renderOrder = 22;
  group.add(outer, inner, label);
  group.visible = false;
  parent.add(group);
  return {
    group, uniforms, at: null,
    show(x, y, floor, size, words) {
      this.at = { x, y, size };
      group.position.set(x, floor, -y);
      outer.scale.set(2 * size, 11 * size, 2 * size);
      inner.scale.set(1.1 * size, 12.5 * size, 1.1 * size);
      label.position.set(0, 7.6 * size, 0);
      label.scale.set(9 * size, 1.5 * size, 1);
      const p = c.getContext('2d');
      p.clearRect(0, 0, 768, 128);
      p.font = '700 58px "Instrument Sans", system-ui, sans-serif';
      p.textAlign = 'center';
      const w = p.measureText(words).width + 72;
      p.fillStyle = 'rgba(16,11,8,.82)';
      p.beginPath();
      p.roundRect(384 - w / 2, 14, w, 100, 50);
      p.fill();
      p.fillStyle = '#ffcf9c';
      p.fillText(words, 384, 84);
      t.needsUpdate = true;
      group.visible = true;
      uniforms.strong.value = 0;
    },
    hide() { this.at = null; group.visible = false; },
    step(dt, now, floor) {
      if (!group.visible) return;
      uniforms.now.value = now;
      uniforms.strong.value = Math.min(1, uniforms.strong.value + dt * 0.9);
      group.position.y = floor;
    },
  };
}

export function makeJobs({ world, machine, snow, lake, M, sound, base }) {
  const { engine } = machine;
  M.snowball = sparkling(new THREE.MeshStandardMaterial({ color: '#f4f9ff', roughness: 0.95, emissive: '#a9c9ee', emissiveIntensity: 0.22 }), 0.8);
  const ice = new THREE.MeshPhysicalMaterial({ color: '#cfeefe', roughness: 0.08, metalness: 0, transparent: true, opacity: 0.78, envMapIntensity: 3, emissive: '#2f94d8', emissiveIntensity: 0.32, flatShading: true });
  const bits = makeBits(world, 260);
  const marks = { ice: makeSplats(snow.hall, 160, M), table: makeSplats(world, 80, M), engine: makeSplats(engine, 160, M) };
  const draught = makeDraught(world);
  const rnd = random(2027);
  const S = { copper: { of: 100, got: 0 }, wind: { of: 4, got: 0 }, ice: { of: 5, got: 0 }, lake: { of: 5, got: 0 }, deck: { of: 1, got: 0 } };
  const done = (id) => !S[id] || S[id].got >= S[id].of;

  // ---------- 1. Frost on the copper ----------
  const R0 = 45.5;
  const R1 = 78.6;
  const H0 = E.warmTop + 0.05;
  const H1 = E.warmBottom + 18.8;
  const sheets = [[310, 1], [320, -1]].map(([a, side], k) => {
    const out = V(Math.cos(rad(a)), 0, -Math.sin(rad(a)));
    const n = V(-Math.sin(rad(a)) * side, 0, -Math.cos(rad(a)) * side);
    const W = 66;
    const H = 28;
    const data = new Uint8Array(W * H).fill(255);
    const mask = new THREE.DataTexture(data, W, H, THREE.RedFormat);
    mask.magFilter = mask.minFilter = THREE.LinearFilter;
    mask.needsUpdate = true;
    const u = { mask: { value: mask }, left: { value: 1 } };
    const g = new THREE.PlaneGeometry(R1 - R0, H1 - H0);
    const m = new THREE.MeshStandardMaterial({ color: '#e6f3ff', roughness: 0.75, metalness: 0, transparent: true, depthWrite: false, emissive: '#7fb8e6', emissiveIntensity: 0.12, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.customProgramCacheKey = () => 'wipe';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMask; varying vec3 vOwn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMask = uv; vOwn = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vMask; varying vec3 vOwn; uniform sampler2D mask; uniform float left;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
        // feathers of frost: noise pulled out along directions that bend
        float feather(vec2 p) { float s = 0.0; vec2 bend = vec2(n2(p * 0.22), n2(p * 0.22 + 7.0)) * 2.6; for (int i = 0; i < 3; i++) { float a = float(i) * 1.05 + bend.x * 1.4 + 0.3; vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * (p + bend); s = max(s, smoothstep(0.62, 0.95, n2(vec2(q.x * 7.0, q.y * 0.9)))); } return s; }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float cover = texture2D(mask, vMask).r * left;
        float grain = n2(vOwn.xy * 1.1) * 0.55 + n2(vOwn.xy * 4.2) * 0.45;
        float thick = smoothstep(0.0, 0.55, cover - grain * 0.52);
        float vein = feather(vOwn.xy);
        diffuseColor.rgb *= 0.8 + 0.13 * vein + 0.3 * n2(vOwn.xy * 9.0);
        diffuseColor.a = thick * (0.86 + 0.14 * vein);
        if (diffuseColor.a < 0.01) discard;`);
    };
    const plane = new THREE.Mesh(g, m);
    plane.position.copy(out).multiplyScalar((R0 + R1) / 2).addScaledVector(n, 0.92).setY((H0 + H1) / 2);
    plane.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(out, UP, out.clone().cross(UP)));
    plane.receiveShadow = true;
    plane.renderOrder = 1;
    engine.add(plane);
    return { out, n, u, data, mask, W, H, plane, k };
  });
  const blades = [];
  for (const sh of sheets) {
    for (let i = 0; i < 150; i++) {
      const r = R0 + 1 + rnd() * (R1 - R0 - 2);
      const h = H0 + 0.6 + rnd() ** 1.25 * (H1 - H0 - 1.4);
      const size = 0.3 + rnd() ** 3 * 1.35;
      const turn = new THREE.Quaternion().setFromUnitVectors(UP, sh.n);
      for (let k = 0; k < 6; k++) {
        const a = rnd() * 2 * Math.PI;
        const lean = 0.35 + rnd() * 1.05;
        const dir = V(Math.sin(lean) * Math.cos(a), Math.cos(lean), Math.sin(lean) * Math.sin(a)).applyQuaternion(turn);
        const q = new THREE.Quaternion().setFromUnitVectors(UP, dir).multiply(new THREE.Quaternion().setFromAxisAngle(UP, rnd() * 3.1));
        const len = size * (0.6 + rnd() * 0.7);
        const w = len * (0.5 + rnd() * 0.5);
        const p = sh.out.clone().multiplyScalar(r).addScaledVector(sh.n, 0.86).setY(h);
        blades.push({ sh, r, h, p, q, s: V(w, len, w * 1.4), first: k === 0, on: true });
      }
    }
  }
  const crystal = new THREE.InstancedMesh(blade(), new THREE.MeshStandardMaterial({ color: '#f2f9ff', roughness: 0.5, metalness: 0, envMapIntensity: 0.9, emissive: '#b4d8f6', emissiveIntensity: 0.34, side: THREE.DoubleSide, flatShading: true }), blades.length);
  crystal.frustumCulled = false;
  const m4 = new THREE.Matrix4();
  blades.forEach((b, i) => crystal.setMatrixAt(i, m4.compose(b.p, b.q, b.s)));
  engine.add(crystal);
  let melted = 0; // 0: frost everywhere, 1: none
  const engineRay = new THREE.Ray();
  const onSheet = (ray) => { // nearest frosted wall under the ray, in the engine's frame
    engineRay.copy(ray).origin.y -= base();
    let best = null;
    for (const sh of sheets) {
      const facing = engineRay.direction.dot(sh.n);
      if (facing > -0.02) continue;
      const t = (0.92 - engineRay.origin.dot(sh.n)) / facing;
      if (t < 0 || (best && t > best.t)) continue;
      const p = engineRay.at(t, V(0, 0, 0));
      const r = p.dot(sh.out);
      if (r < R0 || r > R1 || p.y < H0 || p.y > H1) continue;
      best = { t, sh, r, h: p.y, p };
    }
    return best;
  };
  function wipe(hit) {
    const { sh, r, h } = hit;
    const B = 4;
    let off = 0;
    blades.forEach((b, i) => {
      if (!b.on || b.sh !== sh || (b.r - r) ** 2 + (b.h - h) ** 2 > B * B) return;
      b.on = false;
      crystal.setMatrixAt(i, NONE);
      off++;
      if (b.first) bits.burst(b.p.clone().setY(b.p.y + base()), 1, { size: 0.4, speed: 9, lift: 3, away: sh.n });
    });
    const cx = ((r - R0) / (R1 - R0)) * sh.W;
    const cy = ((h - H0) / (H1 - H0)) * sh.H;
    const pr = (B / (R1 - R0)) * sh.W;
    for (let y = Math.max(0, Math.floor(cy - pr)); y < Math.min(sh.H, cy + pr); y++) {
      for (let x = Math.max(0, Math.floor(cx - pr)); x < Math.min(sh.W, cx + pr); x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / pr;
        if (d < 1) sh.data[y * sh.W + x] = Math.min(sh.data[y * sh.W + x], 255 * THREE.MathUtils.smoothstep(d, 0.72, 1));
      }
    }
    sh.mask.needsUpdate = true;
    if (off) {
      crystal.instanceMatrix.needsUpdate = true;
      const gone = blades.filter((b) => !b.on).length / blades.length;
      S.copper.got = Math.min(100, Math.floor((gone / 0.6) * 100));
      if (done('copper')) sound.rush(1.6);
    }
    return off;
  }

  // ---------- 2. Ice that jams the disc of foam ----------
  const wedges = [84, 107, 59, 37].map((a) => {
    const parts = [];
    for (let i = 0; i < 9; i++) {
      const p = polar(61.9 + (i % 3) * 1.65 + rnd() * 0.5, a + (rnd() - 0.5) * 3.4, E.plateH + 1.6 + Math.floor(i / 3) * 3.6 + rnd() * 1.6);
      parts.push({ p, s: V(1.35 + rnd() * 0.9, 1.9 + rnd() * 1.3, 1.35 + rnd() * 0.9), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)), on: true });
    }
    return { a, parts, hits: 0, on: true };
  });
  const jam = new THREE.InstancedMesh(lump(1.7), ice, 36);
  jam.frustumCulled = false;
  jam.renderOrder = 3;
  const drawJam = () => { wedges.forEach((w, k) => w.parts.forEach((c, i) => jam.setMatrixAt(k * 9 + i, c.on ? m4.compose(c.p, c.q, c.s) : NONE))); jam.instanceMatrix.needsUpdate = true; };
  drawJam();
  engine.add(jam);
  const heart = (w) => { // the middle of what is left of a jam
    const on = w.parts.filter((c) => c.on);
    return on.reduce((m, c) => m.add(c.p), V(0, 0, 0)).divideScalar(on.length || 1).add(V(0, base(), 0));
  };
  function strike(w, at) {
    w.hits++;
    const left = w.parts.filter((c) => c.on).sort((a, b) => a.p.distanceToSquared(at) - b.p.distanceToSquared(at)).slice(0, w.hits >= 3 ? 9 : 3);
    const inwards = polar(1, w.a).multiplyScalar(-0.4);
    for (const c of left) { c.on = false; bits.burst(c.p.clone().setY(c.p.y + base()), 9, { size: 0.75, speed: 16, lift: 6, away: inwards }); }
    drawJam();
    sound.crack(w.hits >= 3 ? 2 : 1);
    if (w.hits >= 3) { w.on = false; S.wind.got++; if (done('wind')) sound.rush(1.8); }
  }

  // ---------- 3. Bare spots under the cold plate ----------
  // They are placed by looking for the metal from where the visitor starts
  const spots = [];
  {
    engine.updateMatrixWorld(true);
    const metal = [];
    engine.traverse((o) => { if (o.material === M.cold) metal.push(o); });
    const inv = engine.matrixWorld.clone().invert();
    const caster = new THREE.Raycaster();
    const start = polar(63, 60, -3.4);
    for (const [turn, lift] of [[2, 19], [-31, 8], [30, 6], [-13, 3], [17, 34]]) {
      const inward = rad(60 + 180 + turn);
      const dir = V(Math.cos(inward) * Math.cos(rad(lift)), Math.sin(rad(lift)), -Math.sin(inward) * Math.cos(rad(lift)));
      caster.set(engine.localToWorld(start.clone()), dir);
      const hit = caster.intersectObjects(metal, false)[0];
      if (!hit) continue;
      const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      if (n.dot(dir) > 0) n.negate();
      spots.push({ p: hit.point.clone().applyMatrix4(inv), n, on: true, u: { cold: { value: 0 }, now: { value: 0 } } });
    }
    S.ice.of = spots.length;
    for (const s of spots) {
      const m = new THREE.ShaderMaterial({
        uniforms: s.u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
        vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec2 vAt; uniform float cold; uniform float now;
          float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
          void main() {
            float d = length(vAt) / 3.6 + (n2(vAt * 0.9) - 0.5) * 0.55 + (n2(vAt * 3.0) - 0.5) * 0.18;
            float a = 1.0 - smoothstep(0.3, 1.0, d);
            float ember = n2(vAt * 1.7 + vec2(now * 0.25, -now * 0.18)) * 0.6 + n2(vAt * 5.0 - now * 0.3) * 0.4;
            float heat = (1.0 - smoothstep(0.0, 0.95, d)) * (0.72 + 0.12 * sin(now * 2.6)) + (ember - 0.5) * 0.55;
            vec3 hot = mix(vec3(0.2, 0.035, 0.02), vec3(0.86, 0.2, 0.05), smoothstep(0.05, 0.45, heat));
            hot = mix(hot, vec3(1.0, 0.68, 0.28), smoothstep(0.45, 0.95, heat));
            gl_FragColor = vec4(hot, a * (1.0 - cold) * 0.96);
            if (gl_FragColor.a < 0.01) discard;
            #include <colorspace_fragment>
          }`,
      });
      s.mesh = new THREE.Mesh(new THREE.CircleGeometry(4.6, 40), m);
      s.mesh.position.copy(s.p).addScaledVector(s.n, 0.12);
      s.mesh.quaternion.setFromUnitVectors(V(0, 0, 1), s.n);
      s.mesh.renderOrder = 1;
      snow.hall.add(s.mesh);
    }
  }

  // ---------- 4. Drains frozen shut ----------
  const start = polar(40, 292);
  const near = machine.holes.map(([x, y]) => ({ x, z: -y })).sort((a, b) => Math.hypot(a.x - start.x, a.z - start.z) - Math.hypot(b.x - start.x, b.z - start.z));
  const plugs = [0, 1, 3, 6, 9].map((i) => ({ ...near[i], on: true, y: E.strainerTop - 3, v: 0, fall: false, pour: 0, turn: rnd() * 6 }));
  const plugIce = new THREE.InstancedMesh(lump(5.1), ice, 15);
  plugIce.frustumCulled = false;
  plugIce.renderOrder = 3;
  machine.root.add(plugIce);
  const drawPlugs = () => {
    plugs.forEach((p, k) => {
      for (let i = 0; i < 3; i++) {
        const a = p.turn + i * 2.1;
        plugIce.setMatrixAt(k * 3 + i, p.on || p.fall ? m4.compose(V(p.x + 1.2 * Math.cos(a), p.y - i * 0.9, p.z + 1.2 * Math.sin(a)), new THREE.Quaternion().setFromAxisAngle(V(0.4, 1, 0.2).normalize(), a), V(2.7 - i * 0.4, 3.1, 2.7 - i * 0.3)) : NONE);
      }
    });
    plugIce.instanceMatrix.needsUpdate = true;
  };
  drawPlugs();
  const waterU = { now: { value: 0 } };
  const pourMaterial = new THREE.ShaderMaterial({
    uniforms: waterU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vAt; varying float vEdge; uniform float now; void main() { vAt = uv; vec3 p = position; p.xz *= 1.0 + 0.16 * sin(uv.y * 26.0 + now * 21.0 + uv.x * 12.0); vec3 n = normalize(normalMatrix * normal); vec4 e = modelViewMatrix * vec4(p, 1.0); vEdge = abs(dot(n, normalize(-e.xyz))); gl_Position = projectionMatrix * e; }',
    fragmentShader: 'varying vec2 vAt; varying float vEdge; uniform float now; void main() { float s = 0.5 + 0.5 * sin(vAt.x * 44.0 + sin(vAt.y * 9.0 + now * 9.0) * 2.0); float run = 0.5 + 0.5 * sin(vAt.y * 30.0 + now * 34.0 + vAt.x * 19.0); vec3 c = mix(vec3(0.16, 0.5, 0.72), vec3(0.86, 0.97, 1.0), 0.35 * s + 0.35 * run + 0.4 * (1.0 - vEdge)); gl_FragColor = vec4(c, 0.62 + 0.3 * (1.0 - vEdge)); }',
  });
  const pourShape = new THREE.CylinderGeometry(1, 0.62, 1, 20, 14, true);
  pourShape.translate(0, -0.5, 0);
  plugs.forEach((p) => {
    p.stream = new THREE.Mesh(pourShape, pourMaterial);
    p.stream.position.set(p.x, E.strainerTop - 2, p.z);
    p.stream.visible = false;
    p.stream.renderOrder = 4;
    machine.root.add(p.stream);
  });

  // ---------- 5. The wheel ----------
  const wheel = { stuck: 0 };

  // ---------- Small lights on what is left to do ----------
  const beaconAt = new Float32Array(3 * 6);
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(beaconAt, 3).setUsage(THREE.DynamicDrawUsage));
  const beacons = new THREE.Points(bg, new THREE.ShaderMaterial({
    uniforms: { now: waterU.now, dot: { value: 26 } }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'uniform float dot; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = dot; }',
    fragmentShader: 'uniform float now; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float beat = fract(now * 0.7); float ring = smoothstep(0.12, 0.0, abs(d - mix(0.3, 0.95, beat))) * (1.0 - beat); float core = 1.0 - smoothstep(0.2, 0.3, d); float a = max(core, ring); if (a < 0.02) discard; gl_FragColor = vec4(1.0, 0.71, 0.42, a); }',
  }));
  beacons.frustumCulled = false;
  beacons.renderOrder = 19;
  world.add(beacons);
  const left = (id) => {
    if (id === 'copper') return done(id) ? [] : sheets.map((sh) => { // where most of the frost is left
      const on = blades.filter((b) => b.on && b.sh === sh);
      if (!on.length) return null;
      const m = on.reduce((q, b) => [q[0] + b.r / on.length, q[1] + b.h / on.length], [0, 0]);
      const c = on.reduce((q, b) => ((b.r - m[0]) ** 2 + (b.h - m[1]) ** 2 < (q.r - m[0]) ** 2 + (q.h - m[1]) ** 2 ? b : q));
      return sh.out.clone().multiplyScalar(c.r).addScaledVector(sh.n, 1.4).setY(base() + c.h);
    }).filter(Boolean);
    if (id === 'wind') return wedges.filter((w) => w.on).map(heart);
    if (id === 'ice') return spots.filter((s) => s.on).map((s) => s.p.clone().addScaledVector(s.n, 0.4).setY(s.p.y + base()));
    if (id === 'lake') return plugs.filter((p) => p.on).map((p) => V(p.x, E.strainerTop - 5.5, p.z));
    return [];
  };

  // ---------- Flying things ----------
  const ball = new THREE.InstancedMesh(clod(8.2), M.snowball, 12);
  ball.frustumCulled = false;
  for (let i = 0; i < 12; i++) ball.setMatrixAt(i, NONE);
  world.add(ball);
  const flying = [];
  function toss(from, to, then, size = 0.95) {
    const far = from.distanceTo(to);
    flying.push({ from: from.clone(), to: to.clone(), t: 0, long: THREE.MathUtils.clamp(far / 62, 0.22, 1.1), arc: Math.min(5, far * 0.09), then, size });
    if (flying.length > 12) flying.shift();
    sound.throwing();
  }

  const sphere = new THREE.Sphere();
  const touch = (ray, c, r) => { sphere.set(c, r); const p = ray.intersectSphere(sphere, V(0, 0, 0)); return p ? ray.origin.distanceTo(p) : null; };

  // What is under the pointer? `reach` in millimetres; further things answer with far: true
  function aim(ray, id) {
    let best = null;
    const offer = (t, o) => { if (t !== null && (!best || t < best.t)) best = { t, ...o }; };
    if (draught.at) {
      const { x, y, size } = draught.at;
      offer(touch(ray, V(x, draught.group.position.y + 4.5 * size, -y), 4.2 * size), { kind: 'leave' });
    }
    if (id === 'copper' && !done(id)) {
      const h = onSheet(ray);
      if (h) offer(h.t, { kind: 'wipe', hit: h, far: h.t > 24, to: h.sh.out.clone().multiplyScalar(62).addScaledVector(h.sh.n, 5) });
    }
    if (id === 'wind') for (const w of wedges) if (w.on) { const p = heart(w); const t = touch(ray, p, 3.7); if (t !== null && t < 40) offer(t, { kind: 'strike', w, p: ray.at(t, V(0, 0, 0)).setY(ray.at(t, V(0, 0, 0)).y - base()), far: t > 13, to: polar(63.5, w.a + (Math.atan2(-ray.origin.z, ray.origin.x) > rad(w.a) ? 7 : -7)) }); }
    if (id === 'ice') for (const s of spots) if (s.on) { const p = s.p.clone().setY(s.p.y + base()); offer(touch(ray, p, 3.6), { kind: 'throw', s, p }); }
    if (id === 'lake') for (const g of plugs) if (g.on) { const p = V(g.x, g.y - 1, g.z); const t = touch(ray, p, 4.2); offer(t, { kind: 'knock', g, p, far: t !== null && t > 40, to: V(g.x, 0, g.z) }); }
    if (id === 'deck') {
      engineRay.copy(ray).origin.y -= base();
      const t = (E.wheelX - 2 - engineRay.origin.x) / engineRay.direction.x;
      if (t > 0 && t < 90) { const p = engineRay.at(t, V(0, 0, 0)); const r = Math.hypot(p.z, p.y - E.axisH); if (r < 61) offer(t, { kind: 'push', side: Math.sign(-p.z) || 1, p }); }
    }
    return best;
  }

  // The visitor does it. `hand`: where the throw starts
  function act(a, hand) {
    if (a.kind === 'wipe') { wipe(a.hit); return true; }
    if (a.kind === 'strike') { strike(a.w, a.p); return true; }
    if (a.kind === 'throw') {
      toss(hand, a.p, () => {
        if (!a.s.on) return;
        a.s.on = false;
        S.ice.got++;
        marks.ice(a.s.p.clone(), a.s.n, 2.6);
        marks.ice(a.s.p.clone().add(V(0.9, 0.4, -0.7).projectOnPlane(a.s.n)), a.s.n, 1.9);
        bits.burst(a.p, 24, { size: 0.24, speed: 13, lift: 2, color: '#f6faff', away: a.s.n });
        sound.splat();
        if (done('ice')) sound.rush(1.5);
      }, 1.25);
      return true;
    }
    if (a.kind === 'knock') {
      toss(hand, a.p, () => {
        if (!a.g.on) return;
        a.g.on = false;
        a.g.fall = true;
        bits.burst(a.p, 14, { size: 0.6, speed: 14, lift: -2 });
        sound.crack(1.4);
        S.lake.got++;
        if (done('lake')) sound.rush(1.5);
      }, 0.7);
      return true;
    }
    return false;
  }

  function step(dt, now, id, floor, free) {
    waterU.now.value = now;
    // Frost goes away as a whole when enough of it is wiped off
    if (done('copper') && melted < 1) {
      melted = Math.min(1, melted + dt * 0.55);
      sheets.forEach((s) => { s.u.left.value = 1 - melted; s.plane.visible = melted < 1; });
      blades.forEach((b, i) => { if (b.on) crystal.setMatrixAt(i, melted < 1 ? m4.compose(b.p, b.q, b.s.clone().multiplyScalar(1 - melted)) : NONE); });
      crystal.instanceMatrix.needsUpdate = true;
      crystal.visible = melted < 1;
    }
    M.chill.value = 0.74 * (1 - S.copper.got / 330) * (1 - melted);
    for (const s of spots) { s.u.now.value = now; if (!s.on && s.u.cold.value < 1) s.u.cold.value = Math.min(1, s.u.cold.value + dt * 1.4); }
    // Plugs fall, water follows
    let moved = false;
    for (const p of plugs) {
      if (p.fall) {
        moved = true;
        p.v += 32 * dt;
        p.y -= p.v * dt;
        if (p.y < lake.level) {
          p.fall = false;
          p.pour = 5;
          for (let i = 0; i < 3; i++) lake.ring(p.x, p.z, now + i * 0.22);
          bits.burst(V(p.x, lake.level + 0.4, p.z), 22, { size: 0.45, speed: 10, lift: 15, color: '#aee0ff' });
          sound.splash();
        }
      }
      if (p.pour > 0) {
        p.pour = Math.max(0, p.pour - dt);
        const wide = Math.min(1, p.pour / 1.6) * Math.min(1, (5 - p.pour) * 4 + 0.05);
        const long = E.strainerTop - 2 - lake.level;
        p.stream.visible = p.pour > 0;
        p.stream.scale.set(1.5 * wide, long * Math.min(1, (5 - p.pour) * 3.2 + 0.02), 1.5 * wide);
        if (Math.random() < dt * 5) lake.ring(p.x, p.z, now);
      }
    }
    if (moved) drawPlugs();
    // Snowballs
    if (flying.length || ball.userData.busy) {
      for (let i = 0; i < 12; i++) {
        const f = flying[i];
        if (!f) { ball.setMatrixAt(i, NONE); continue; }
        f.t += dt;
        const k = Math.min(1, f.t / f.long);
        const p = f.from.clone().lerp(f.to, k);
        p.y += 4 * f.arc * k * (1 - k);
        ball.setMatrixAt(i, m4.compose(p, new THREE.Quaternion().setFromAxisAngle(UP, f.t * 9), V(f.size, f.size, f.size)));
        if (k === 1) f.over = true;
      }
      for (const f of flying.filter((q) => q.over)) { flying.splice(flying.indexOf(f), 1); f.then(); }
      ball.userData.busy = flying.length > 0;
      ball.instanceMatrix.needsUpdate = true;
    }
    bits.step(dt, floor, id === 'lake');
    draught.step(dt, now, floor);
    const todo = free ? [] : left(id);
    for (let i = 0; i < 6; i++) { const p = todo[i]; beaconAt.set(p ? [p.x, p.y, p.z] : [0, -9999, 0], i * 3); }
    bg.attributes.position.needsUpdate = true;
    beacons.visible = todo.length > 0;
  }

  function finish(id) { // everything done here (for the free walk, the tests and the films)
    if (id === 'copper') { S.copper.got = 100; melted = 0.985; }
    if (id === 'wind') { wedges.forEach((w) => { w.on = false; w.parts.forEach((c) => { c.on = false; }); }); S.wind.got = S.wind.of; drawJam(); }
    if (id === 'ice') { spots.forEach((s) => { s.on = false; s.u.cold.value = 1; }); S.ice.got = S.ice.of; }
    if (id === 'lake') { plugs.forEach((p) => { p.on = false; }); S.lake.got = S.lake.of; drawPlugs(); }
    if (id === 'deck') S.deck.got = 1;
  }
  const blocked = (deg) => wedges.some((w) => w.on && Math.abs(((deg - w.a + 540) % 360) - 180) * 1.1 < 3.9);
  // A snowball anywhere: `hit` comes from a ray on the real shapes
  function splat(where, p, n) {
    marks[where](where === 'table' ? p : p.clone().setY(p.y - base()), n, (where === 'ice' ? 1.1 : 1.7) + Math.random() * 0.8);
    bits.burst(p, 14, { size: where === 'ice' ? 0.24 : 0.4, speed: 10, lift: 2, color: '#f6faff', away: n });
    sound.splat();
  }
  const redraw = () => { drawJam(); drawPlugs(); };
  return { redraw, S, done, aim, act, step, finish, blocked, toss, splat, draught, bits, wheel, left, spots, plugs, wedges, sheets, blades, wipe, onSheet };
}
