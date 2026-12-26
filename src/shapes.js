// Shapes, in millimetres, with Y up. The dimensions are the ones of the KCL model
// drawn in Zoo Design Studio; a point (x, y, z) there becomes (x, z, -y) here.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const rad = (d) => (d * Math.PI) / 180;
export const polar = (r, deg, y = 0) => new THREE.Vector3(r * Math.cos(rad(deg)), y, -r * Math.sin(rad(deg)));

// Flat faces stay flat and round ones stay round
const crisp = (g, deg = 32) => {
  const out = toCreasedNormals(g, rad(deg));
  if (g !== out) g.dispose();
  return out;
};

// Turned around the vertical axis: `profile` is a list of [radius, height]
export function turned(profile, segments = 96, center = null) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y)), segments);
  if (center) g.translate(center.x, 0, center.z);
  return crisp(g);
}

// A disc or a ring with bevelled outer edges
export function ring(inner, outer, bottom, top, bevel = 0.4, segments = 96, center = null) {
  const p = [
    [inner, bottom], [outer - bevel, bottom], [outer, bottom + bevel],
    [outer, top - bevel], [outer - bevel, top], [inner, top],
  ];
  if (inner > 0) p.push([inner, bottom]);
  return turned(p, segments, center);
}

export const rod = (center, r, bottom, top, segments = 32) => ring(0, r, bottom, top, Math.min(0.25, r / 6), segments, center);

export function ball(center, r, detail = 24) {
  const g = new THREE.SphereGeometry(r, detail, Math.round(detail * 0.66));
  g.translate(center.x, center.y, center.z);
  return g.toNonIndexed();
}

// Extruded upwards from a flat outline in the horizontal plane: points [x, y] as in the KCL sketch
export function slab(points, bottom, top, bevel = 0, holes = []) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: top - bottom - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 24,
  });
  g.translate(0, 0, bevel);
  g.rotateX(-Math.PI / 2);
  g.translate(0, bottom, 0);
  return crisp(g);
}

// Extruded along X from an outline given as [y, z] of the KCL sketch
export function plateX(points, from, to, bevel = 0, holes = []) {
  const shape = new THREE.Shape(points.map(([y, z]) => new THREE.Vector2(y, z)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([y, z]) => new THREE.Vector2(y, z))));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: to - from - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 24,
  });
  g.translate(0, 0, bevel);
  // local (a, b, e) -> world (x0 + e, b, -a)
  g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)));
  g.translate(from, 0, 0);
  return crisp(g);
}

export function circle(cx, cy, r, n = 40) {
  return Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)]);
}

// A rod along X; `center` is [y, z] of the sketch plane
export function axle(cy, cz, r, from, to, segments = 32) {
  const g = new THREE.LatheGeometry([
    new THREE.Vector2(0, from), new THREE.Vector2(r * 0.94, from), new THREE.Vector2(r, from + r * 0.06),
    new THREE.Vector2(r, to - r * 0.06), new THREE.Vector2(r * 0.94, to), new THREE.Vector2(0, to),
  ], segments);
  g.rotateZ(-Math.PI / 2);
  g.translate(0, cz, -cy);
  return crisp(g);
}

// A ring around the X axis, centred on the axis
export function wheelRing(inner, outer, from, to, bevel, segments = 128) {
  const g = new THREE.LatheGeometry([
    [inner, from], [outer - bevel, from], [outer, from + bevel], [outer, to - bevel], [outer - bevel, to], [inner, to], [inner, from],
  ].map(([r, x]) => new THREE.Vector2(r, x)), segments);
  g.rotateZ(-Math.PI / 2);
  return crisp(g);
}

// The outline of one snowflake arm, pointing along +x: a stem with three pairs of twigs at 60 degrees
export function flakeOutline({ from, to, stem, twig, twigs }) {
  const h = stem / 2;
  const t = twig / 2;
  const c = 0.5;
  const s = Math.sin(rad(60));
  const side = [[from, h]];
  for (const [q, l] of twigs) {
    side.push(
      [q - s * t + (c * (h - c * t)) / s, h],
      [q - s * t + c * l, c * t + s * l],
      [q + c * (l + t), s * (l + t)],
      [q + s * t + c * l, s * l - c * t],
      [q + s * t + (c * (h + c * t)) / s, h],
    );
  }
  side.push([to, h]);
  return [...side, [to + 1.2 * h, 0], ...side.map(([x, y]) => [x, -y]).reverse()].reverse();
}

export const spin = (points, deg, cx = 0, cy = 0) => points.map(([x, y]) => [
  cx + x * Math.cos(rad(deg)) - y * Math.sin(rad(deg)),
  cy + x * Math.sin(rad(deg)) + y * Math.cos(rad(deg)),
]);

export function merge(list) {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => {
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    return g;
  });
  const m = mergeGeometries(flat, false);
  flat.forEach((g) => g.dispose());
  return m;
}
