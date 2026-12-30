// Materials and small procedural textures. No image files.
import * as THREE from 'three';

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// A repeatable random generator, so that the world is the same at every visit
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const speckle = (size, base, spread, seed, dots) => canvas(size, size, (g) => {
  const r = random(seed);
  g.fillStyle = `rgb(${base},${base},${base})`;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < dots; i++) {
    const v = Math.round(base + (r() - 0.5) * spread);
    const s = 1 + r() * 3;
    g.fillStyle = `rgba(${v},${v},${v},.5)`;
    const x = r() * size;
    const y = r() * size;
    for (const dx of [0, size]) for (const dy of [0, size]) g.fillRect(x - (dx && x + s > size ? size : 0), y - (dy && y + s > size ? size : 0), s, s);
  }
});

// The skin of a rigid foam seen from very close: small cells
const cells = (size, count, seed) => canvas(size, size, (g) => {
  const r = random(seed);
  const P = Array.from({ length: count }, () => [r() * size, r() * size, 0.75 + r() * 0.5]);
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let a = 1e9;
      let b = 1e9;
      for (const [px, py, k] of P) {
        let dx = Math.abs(px - x);
        let dy = Math.abs(py - y);
        if (dx > size / 2) dx = size - dx;
        if (dy > size / 2) dy = size - dy;
        const d = (dx * dx + dy * dy) * k;
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
      const edge = Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) / 5);
      const v = 90 + 150 * edge;
      img.data.set([v, v, v, 255], (y * size + x) * 4);
    }
  }
  g.putImageData(img, 0, 0);
});

// Noise for the frost and the sparkle of the snow
const NOISE = `
  float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float noise3(vec3 p) {
    vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float frostNoise(vec3 p) { return noise3(p * 0.45) * 0.5 + noise3(p * 1.5) * 0.28 + noise3(p * 5.0) * 0.22; }`;

// Frost grows on the metal from the snow upwards, and in patches under the plate. `line`: height of the snow in the part's frame
export function frosted(m, line) {
  m.customProgramCacheKey = () => `frost${line}`;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOwn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOwn;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float up = vOwn.y - (${line.toFixed(1)});
        float frost = 0.0;
        if (vOwn.y < 0.8) {
          float n = frostNoise(vOwn);
          frost = max(smoothstep(0.62, 0.3, up / 9.5 - (n - 0.5) * 1.5), smoothstep(0.5, 0.66, n) * 0.75);
          if (frost > 0.02) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.94, 1.0) * (0.72 + 0.4 * noise3(vOwn * 16.0)), frost);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor + 0.12, 0.85, frost);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.0, frost);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (frost > 0.02) {
          vec3 q = vOwn * 7.0; float e = 0.35; float n0 = noise3(q);
          vec3 slope = vec3(noise3(q + vec3(e, 0.0, 0.0)) - n0, noise3(q + vec3(0.0, e, 0.0)) - n0, noise3(q + vec3(0.0, 0.0, e)) - n0);
          normal = normalize(normal - (viewMatrix * vec4(slope, 0.0)).xyz * 1.5 * frost);
        }`);
  };
  return m;
}

// Snow: soft light, and grains that flash when the eye moves
// `tall`: height of a part that is drawn 1 mm high and stretched
export function sparkling(m, amount = 1, tall = 1) {
  m.customProgramCacheKey = () => `snow${amount}-${tall}`;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOwn;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvOwn = position * vec3(1.0, ${tall.toFixed(1)}, 1.0);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOwn;${NOISE}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 q = vOwn * 5.0; float e = 0.4; float n0 = noise3(q);
        vec3 slope = vec3(noise3(q + vec3(e, 0.0, 0.0)) - n0, noise3(q + vec3(0.0, e, 0.0)) - n0, noise3(q + vec3(0.0, 0.0, e)) - n0);
        normal = normalize(normal - (viewMatrix * vec4(slope, 0.0)).xyz * 0.9);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float far = 1.0 - smoothstep(3.0, 11.0, length(vViewPosition));
        if (far > 0.0) {
          vec3 cell = floor(vOwn * 13.0);
          vec3 face = normalize(vec3(hash3(cell), hash3(cell + 7.1), hash3(cell + 13.7)) - 0.5);
          vec3 toEye = normalize((vec4(vViewPosition, 0.0) * viewMatrix).xyz);
          float flash = pow(max(dot(face, normalize(toEye + vec3(0.2, 0.9, -0.3))), 0.0), 90.0);
          totalEmissiveRadiance += vec3(0.75, 0.9, 1.0) * flash * 2.2 * far * ${amount.toFixed(2)};
        }`);
  };
  return m;
}

const wood = () => canvas(1024, 1024, (g, w, h) => {
  const r = random(7);
  g.fillStyle = '#7a4a28';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    const y = r() * h;
    const dark = r() < 0.55;
    g.strokeStyle = dark ? `rgba(52,26,12,${0.05 + r() * 0.16})` : `rgba(196,136,84,${0.04 + r() * 0.12})`;
    g.lineWidth = 0.6 + r() * 3;
    g.beginPath();
    const a = 2 + r() * 7;
    const p = r() * 6;
    for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin((x / w) * 2 * Math.PI + p) * a);
    g.stroke();
  }
  for (let i = 0; i < 4; i++) { // the joints between boards
    g.fillStyle = 'rgba(24,11,5,.8)';
    g.fillRect(0, (i * h) / 4, w, 5);
  }
});

export function makeMaterials() {
  const metal = (color, roughness, metalness = 0.92, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const brushed = speckle(256, 140, 90, 3, 5000);
  brushed.repeat.set(3, 3);
  const M = {
    beech: new THREE.MeshStandardMaterial({ color: '#b98a5a', roughness: 0.62 }),
    steel: metal('#c3cad1', 0.27),
    steelDark: metal('#8d969f', 0.38),
    aluminium: metal('#d5dade', 0.36),
    brass: metal('#dba64a', 0.26),
    cold: frosted(metal('#2f79c4', 0.34, 0.5), -10.4),
    coldPaint: new THREE.MeshStandardMaterial({ color: '#2f7fd4', roughness: 0.5, emissive: '#0b2c55' }),
    warm: metal('#c9653a', 0.36, 0.78, { emissive: '#ff5a1c', emissiveIntensity: 0.0 }),
    flake: new THREE.MeshStandardMaterial({ color: '#eaf4fb', roughness: 0.32, metalness: 0.25 }),
    foam: new THREE.MeshStandardMaterial({ color: '#f1ece0', roughness: 0.95 }),
    graphite: metal('#3a3d42', 0.48, 0.5),
    nylon: new THREE.MeshStandardMaterial({ color: '#f1f1ec', roughness: 0.55 }),
    rubber: new THREE.MeshStandardMaterial({ color: '#23272b', roughness: 0.85 }),
    snow: sparkling(new THREE.MeshStandardMaterial({ color: '#f4f9ff', roughness: 0.92, emissive: '#a9c9ee', emissiveIntensity: 0.34 }), 0.5, 44),
    table: new THREE.MeshStandardMaterial({ map: wood(), roughness: 0.5, metalness: 0 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#dff1f7', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.5 }),
    glassRim: new THREE.MeshPhysicalMaterial({ color: '#d8eef6', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.8 }),
    acrylic: new THREE.MeshPhysicalMaterial({ color: '#e9f7fb', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.4 }),
  };
  M.warm.roughnessMap = brushed;
  M.warm.roughness = 0.62;
  // White frost all over the copper while the engine is stopped. chill: 0 (none) to 1
  M.chill = { value: 0 };
  M.warm.customProgramCacheKey = () => 'chill';
  M.warm.onBeforeCompile = (s) => {
    s.uniforms.chill = M.chill;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOwn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOwn; uniform float chill;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float rime = 0.0;
        if (chill > 0.0) {
          rime = smoothstep(1.02 - chill, 1.34 - chill, frostNoise(vOwn * 0.9) + 0.22 * noise3(vOwn * 9.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.92, 1.0) * (0.7 + 0.4 * noise3(vOwn * 14.0)), rime);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.9, rime);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.0, rime);');
  };
  M.foam.bumpMap = cells(192, 150, 11);
  M.foam.bumpMap.repeat.set(96, 35);
  M.foam.bumpScale = 0.9;
  M.table.map.colorSpace = THREE.SRGBColorSpace;
  M.table.map.repeat.set(5, 5);
  return M;
}

// The light that reflections see: a dark room, a warm lamp above, a cold window on one side
export function roomLight(renderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#0d0b0c');
  const panel = (color, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel('#ffb46b', 26, 3, 3, -3, 7, 2);
  panel('#ffd9a8', 5, 8, 2, 0, 8, -3);
  panel('#7fb0ff', 7, 6, 5, 2, 2.6, -9);
  panel('#7fb0ff', 1.6, 2, 5, 9, 2, 1);
  panel('#5a3217', 1.6, 24, 24, 0, -6, 0);
  panel('#ff9a55', 1.2, 3, 5, -9, 1, 0);
  const p = new THREE.PMREMGenerator(renderer);
  const t = p.fromScene(s, 0.03).texture;
  p.dispose();
  return t;
}
