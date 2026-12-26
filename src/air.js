// The air inside the engine, as streaks of light. Their paths follow the real flow: the displacer
// pushes the air out of one side, round its edge and into the other (incompressible flow).
import * as THREE from 'three';
import { E } from './engine.js';
import { random } from './materials.js';

const FLOOR = E.plateH;
const CEIL = E.warmBottom;
const HALF = E.displacerH / 2;
const EDGE = E.displacerR;
const WALL = E.chamberR;
const SQUEEZE = EDGE ** 2 / (WALL ** 2 - EDGE ** 2);

export function makeAir(count) {
  const rnd = random(21);
  const pos = new Float32Array(count * 3);
  const flow = new Float32Array(count * 3);
  const heat = new Float32Array(count);
  const size = new Float32Array(count);
  const r = new Float32Array(count);
  const a = new Float32Array(count);
  const y = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const inGap = rnd() < 0.62;
    r[i] = inGap ? EDGE + 0.3 + rnd() * (WALL - EDGE - 0.6) : 62 * Math.sqrt(rnd());
    a[i] = rnd() * 2 * Math.PI;
    y[i] = inGap ? FLOOR + rnd() * (CEIL - FLOOR) : rnd() < 0.5 ? FLOOR + rnd() * 4 : CEIL - rnd() * 4;
    heat[i] = rnd();
    size[i] = 0.55 + rnd() * 0.9;
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('grain', new THREE.InstancedBufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('flow', new THREE.InstancedBufferAttribute(flow, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('heat', new THREE.InstancedBufferAttribute(heat, 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('size', new THREE.InstancedBufferAttribute(size, 1));
  g.instanceCount = count;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { shape: { value: 1.5 }, glow: { value: 1 }, unit: { value: 0.22 } },
    vertexShader: `
      attribute vec3 grain; attribute vec3 flow; attribute float heat; attribute float size;
      varying float vHeat; varying float vFade; varying vec2 vAt; varying float vLong;
      uniform float shape; uniform float unit;
      void main() {
        vHeat = heat;
        vec4 a = modelViewMatrix * vec4(grain, 1.0);
        vec4 b = modelViewMatrix * vec4(grain - flow * 0.2, 1.0);
        float d = -a.z;
        vFade = smoothstep(0.25, 1.1, d) * (1.0 - smoothstep(10.0, 28.0, d));
        a.z = min(a.z, -0.08); b.z = min(b.z, -0.08);
        vec4 pa = projectionMatrix * a; vec4 pb = projectionMatrix * b;
        vec2 sa = pa.xy / pa.w * vec2(shape, 1.0); vec2 sb = pb.xy / pb.w * vec2(shape, 1.0);
        float w = clamp(size * 0.055 * unit * projectionMatrix[1][1] / max(d, 0.05), 0.0021, 0.04);
        vec2 dir = sa - sb; float l = length(dir);
        dir = l > 1e-5 ? dir / l : vec2(0.0, 1.0);
        vec2 at = mix(sb - dir * w, sa + dir * w, position.y) + vec2(-dir.y, dir.x) * w * position.x;
        vLong = l / w;
        vAt = vec2(position.x, mix(-1.0, vLong + 1.0, position.y));
        gl_Position = vec4(at / vec2(shape, 1.0) * pa.w, pa.z, pa.w);
      }`,
    fragmentShader: `
      varying float vHeat; varying float vFade; varying vec2 vAt; varying float vLong; uniform float glow;
      void main() {
        float along = clamp(vAt.y, 0.0, vLong);
        float d = length(vec2(vAt.x, vAt.y - along));
        if (d > 1.0) discard;
        float tail = vLong > 0.01 ? along / vLong : 1.0;
        float core = exp(-d * d * 5.0) * mix(0.12, 1.0, tail * tail) / (1.0 + vLong * 0.035);
        vec3 cold = vec3(0.13, 0.5, 1.0); vec3 mild = vec3(0.62, 0.62, 0.8); vec3 hot = vec3(1.0, 0.36, 0.08);
        vec3 c = vHeat < 0.5 ? mix(cold, mild, vHeat * 2.0) : mix(mild, hot, vHeat * 2.0 - 1.0);
        gl_FragColor = vec4(c * core * vFade * glow * 1.9, 1.0);
      }`,
  });
  const points = new THREE.Mesh(g, m);
  points.frustumCulled = false;
  points.renderOrder = 8;

  // `d`: height of the displacer's middle above the snow, `v`: its speed in mm/s.
  // `about`: where the visitor stands in the gap (radians); the air is only drawn on that side.
  const REACH = 0.62;
  function step(dt, d, v, time, about = null) {
    const top = d + HALF;
    const low = d - HALF;
    const ht = Math.max(0.6, CEIL - top);
    const hb = Math.max(0.6, low - FLOOR);
    for (let i = 0; i < count; i++) {
      let ri = r[i];
      let yi = y[i];
      const lively = 0.35 + heat[i] * 1.5;
      const w1 = Math.sin(time * (0.7 + (i % 7) * 0.13) + i * 1.7);
      const w2 = Math.cos(time * (0.5 + (i % 5) * 0.17) + i * 2.3);
      let u = w1 * lively * 0.35;
      let w = w2 * lively * 0.35;
      if (yi > top) {
        u += (Math.min(ri, EDGE) * v) / (2 * ht);
        w += ri < EDGE ? (v * (CEIL - yi)) / ht : -SQUEEZE * v * 0.55;
      } else if (yi < low) {
        u -= (Math.min(ri, EDGE) * v) / (2 * hb);
        w += ri < EDGE ? (v * (yi - FLOOR)) / hb : -SQUEEZE * v * 0.55;
      } else {
        w -= SQUEEZE * v * (0.75 + 0.5 * (((i * 37) % 100) / 100));
        u += (EDGE + (WALL - EDGE) * (((i * 61) % 100) / 100) - ri) * 0.8;
        ri = Math.max(ri, EDGE + 0.15);
      }
      ri = Math.min(WALL - 0.12, Math.max(0.4, ri + u * dt));
      yi = Math.min(CEIL - 0.1, Math.max(FLOOR + 0.1, yi + w * dt));
      if (ri < EDGE && yi < top && yi > low) yi = yi > d ? top + 0.05 : low - 0.05; // never inside the foam
      a[i] += (w1 * lively * 0.02 * dt * 20) / Math.max(6, ri);
      if (about !== null) {
        const off = a[i] - about;
        if (off > REACH || off < -REACH) a[i] = about + ((((off + REACH) % (2 * REACH)) + 2 * REACH) % (2 * REACH)) - REACH;
      }
      const near = yi > CEIL - 5 ? 1 : yi < FLOOR + 5 ? 0 : heat[i];
      heat[i] += (near - heat[i]) * Math.min(1, dt * 0.9);
      r[i] = ri;
      y[i] = yi;
      pos[i * 3] = ri * Math.cos(a[i]);
      pos[i * 3 + 1] = yi;
      pos[i * 3 + 2] = -ri * Math.sin(a[i]);
      flow[i * 3] = u * Math.cos(a[i]);
      flow[i * 3 + 1] = w;
      flow[i * 3 + 2] = -u * Math.sin(a[i]);
    }
    g.attributes.grain.needsUpdate = true;
    g.attributes.flow.needsUpdate = true;
    g.attributes.heat.needsUpdate = true;
  }
  const fit = (shape) => { m.uniforms.shape.value = shape; };
  return { points, step, fit, material: m };
}
