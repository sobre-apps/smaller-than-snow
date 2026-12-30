// The lake of meltwater, the drops that fall from the strainer, and the rings they leave.
import * as THREE from 'three';
import { E } from './engine.js';
import { random } from './materials.js';

const RINGS = 12;

export function makeLake(holes, legs) {
  const group = new THREE.Group();
  const rings = Array.from({ length: RINGS }, () => new THREE.Vector3(0, 0, -100));
  const uniforms = { rings: { value: rings }, now: { value: 0 } };
  const shape = new THREE.Shape(Array.from({ length: 128 }, (_, i) => new THREE.Vector2(81.8 * Math.cos((i / 64) * Math.PI), 81.8 * Math.sin((i / 64) * Math.PI))));
  for (const p of legs) shape.holes.push(new THREE.Path(Array.from({ length: 24 }, (_, i) => new THREE.Vector2(p.x + 4.05 * Math.cos((i / 12) * Math.PI), -p.z + 4.05 * Math.sin((i / 12) * Math.PI)))));
  const g = new THREE.ShapeGeometry(shape, 24);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.MeshStandardMaterial({ color: '#0d4a66', roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.86, envMapIntensity: 2.2, emissive: '#06344a', emissiveIntensity: 0.5 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPool;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPool = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vPool; uniform vec3 rings[${RINGS}]; uniform float now;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec2 slope = 0.012 * vec2(sin(vPool.x * 0.7 + now * 0.9) + sin(vPool.y * 1.1 - now * 0.7), cos(vPool.y * 0.8 + now * 0.8) + sin(vPool.x * 1.3 + now));
      for (int i = 0; i < ${RINGS}; i++) {
        float age = now - rings[i].z;
        if (age < 0.0 || age > 5.0) continue;
        vec2 d = vPool - rings[i].xy; float l = length(d) + 0.001; float front = age * 9.0;
        float wave = sin((l - front) * 1.9) * exp(-pow((l - front + 2.0) * 0.28, 2.0)) * exp(-age * 0.85);
        slope += (d / l) * wave * 0.42;
      }
      normal = normalize(normal + (viewMatrix * vec4(slope.x, 0.0, slope.y, 0.0)).xyz);`);
  };
  const water = new THREE.Mesh(g, m);
  water.renderOrder = 2;
  group.add(water);

  // Drops
  const rnd = random(5);
  const drops = holes.map(([x, y]) => ({ x: x + (rnd() - 0.5) * 4, z: -y + (rnd() - 0.5) * 4, wait: rnd() * 6, t: -1 }));
  const dropGeometry = new THREE.SphereGeometry(0.42, 12, 10);
  dropGeometry.scale(1, 1.5, 1);
  const beads = new THREE.InstancedMesh(dropGeometry, new THREE.MeshStandardMaterial({ color: '#cfeefe', roughness: 0.02, metalness: 0, envMapIntensity: 3, emissive: '#4fb8ea', emissiveIntensity: 0.55 }), drops.length);
  beads.frustumCulled = false;
  group.add(beads);
  const M4 = new THREE.Matrix4();
  let next = 0;
  let level = 0;

  function step(dt, now, left, flow, onDrop) {
    uniforms.now.value = now;
    level = E.lakeFloor + E.water(left);
    water.position.y = level;
    const from = E.strainerTop - 2.4;
    drops.forEach((d, i) => {
      if (d.t < 0) {
        d.wait -= dt * flow;
        if (d.wait <= 0) d.t = 0;
      }
      let y = -500;
      if (d.t >= 0) {
        d.t += dt;
        const hang = 0.7;
        y = d.t < hang ? from - (d.t / hang) * 0.5 : from - 0.5 - 16 * (d.t - hang) ** 2;
        if (y <= level) {
          rings[next].set(d.x, d.z, now);
          next = (next + 1) % RINGS;
          if (onDrop) onDrop(d.x, d.z);
          d.t = -1;
          d.wait = 1.5 + rnd() * 7;
          y = -500;
        }
      }
      M4.makeTranslation(d.x, y, d.z);
      beads.setMatrixAt(i, M4);
    });
    beads.instanceMatrix.needsUpdate = true;
    return level;
  }
  function ring(x, z, at) { rings[next].set(x, z, at); next = (next + 1) % RINGS; }
  return { group, step, water, ring, get level() { return level; } };
}
