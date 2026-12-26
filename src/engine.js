// The engine. Same parts and same movement as the KCL model, with one change for the visitor:
// the gap around the displacer is 5 mm instead of 3, so that a person of 8 mm can stand in it.
import * as THREE from 'three';
import { axle, ball, circle, flakeOutline, merge, plateX, polar, rad, ring, rod, slab, spin, turned, wheelRing } from './shapes.js';

export const E = {
  strainerTop: 48, footDepth: 13, travel: 31, rimTop: 94,
  plateH: 6, chamberH: 28, warmBottom: 34, warmTop: 39, axisH: 119, rodL: 50, crankR: 4,
  chamberR: 66, displacerR: 61, displacerH: 18, pistonX: -30, pistonR: 7.5, wheelX: 44, columnR: 106,
  columnAt: [90, 210, 330], lakeFloor: 26, hallH: 10.4,
};
E.snowTop = (left) => E.strainerTop + E.footDepth + E.travel * left;
E.water = (left) => 0.6 + 0.45 * E.travel * (1 - left) + 0.45 * 6 * (1 - left);

// How high the lower pin of a rod is above the snow, for a crank at `turn` radians from the top
export const pinHeight = (turn) => E.axisH + E.crankR * Math.cos(turn) - Math.sqrt(E.rodL ** 2 - (E.crankR * Math.sin(turn)) ** 2);

const mesh = (g, m, shadow = 3) => {
  const o = new THREE.Mesh(g, m);
  o.castShadow = !!(shadow & 1);
  o.receiveShadow = !!(shadow & 2);
  return o;
};

export function buildEngine(M) {
  const root = new THREE.Group();

  // ---------- The stand and the bowl ----------
  const shoulder = Array.from({ length: 7 }, (_, i) => [114 + 6 * Math.sin(rad(90 - i * 15)), 12 + 6 * Math.cos(rad(90 - i * 15))]);
  root.add(mesh(turned([[0, 0], [118, 0], [120, 2], ...shoulder, [94.6, 18], [94.6, 14], [0, 14]], 160), M.beech));
  const cols = E.columnAt.map((a) => polar(E.columnR, a));
  root.add(mesh(merge(cols.map((p) => rod(p, 4, 6, 148, 40))), M.steel));
  root.add(mesh(merge(cols.map((p) => ball(p.clone().setY(155), 9, 40))), M.beech));
  const front = polar(E.columnR, 330);
  root.add(mesh(merge([0, 1, 2, 3, 4].map((i) => {
    const y = E.strainerTop + E.footDepth + (E.travel * i) / 4 + E.warmTop + 6;
    return ring(4, 4.3, y - 0.7, y + 0.7, 0.1, 40, front);
  })), M.coldPaint, 0));

  const wall = (r0, r1, y0, y1, corner) => {
    const arc = (cx, cy, r, a0, a1, n = 6) => Array.from({ length: n + 1 }, (_, i) => {
      const a = rad(a0 + ((a1 - a0) * i) / n);
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    });
    return turned([[0, y0], ...arc(r1 - corner, y0 + corner, corner, -90, 0), [r1, y1], [r0, y1], ...arc(r0 - corner + 2, y0 + corner, corner - 2, 0, -90).map(([r, y]) => [r, y + 1]), [0, y0 + 3]], 128);
  };
  const outerGlass = mesh(wall(91, 94, 14, 90, 8), M.glass, 0);
  const innerGlass = mesh(wall(82, 85, 23, 92, 8), M.glass, 0);
  outerGlass.renderOrder = 6;
  innerGlass.renderOrder = 5;
  root.add(outerGlass, innerGlass, mesh(turned([[82, 92], [82, 93.2], [82.8, 94], [93.2, 94], [94, 93.2], [94, 90], [85, 90]], 128), M.glassRim, 0));

  // The strainer: a steel disc with 37 holes on three legs
  const holes = [[0, 0]];
  for (let n = 1; n <= 3; n++) {
    for (let k = 0; k < 6 * n; k++) {
      const s = Math.floor(k / n);
      const a = rad(60 * s + 15);
      const b = rad(60 * s + 135);
      const d = 18 * (k - s * n);
      holes.push([18 * n * Math.cos(a) + d * Math.cos(b), 18 * n * Math.sin(a) + d * Math.sin(b)]);
    }
  }
  root.add(mesh(slab(circle(0, 0, 80, 128), E.strainerTop - 2, E.strainerTop, 0.2, holes.map(([x, y]) => circle(x, y, 3.5, 24))), M.steelDark));
  const legs = [30, 150, 270].map((a) => polar(70, a));
  root.add(mesh(merge(legs.map((p) => rod(p, 4, E.lakeFloor, E.strainerTop - 2, 40))), M.steel));

  // ---------- What goes down with the snow ----------
  const engine = new THREE.Group();
  root.add(engine);

  // Cold side: a plate with a snowflake under it
  const arm = flakeOutline({ from: 11, to: 71, stem: 9, twig: 7, twigs: [[28, 17], [44, 22], [60, 14]] });
  const foot = [rod(new THREE.Vector3(), 14, -E.footDepth, 0.3, 64)];
  for (let i = 0; i < 6; i++) foot.push(slab(spin(arm, 30 + 60 * i), -E.footDepth, 0.3, 0.45));
  engine.add(mesh(merge(foot), M.cold));
  engine.add(mesh(ring(0, 80, 0, E.plateH, 0.8, 160), M.cold));

  const chamber = mesh(merge([ring(E.chamberR, 70, 7, 33, 0.4, 128)]), M.acrylic, 0);
  chamber.renderOrder = 4;
  engine.add(chamber);
  engine.add(mesh(merge([ring(E.chamberR, 70, 6, 7, 0.2, 128), ring(E.chamberR, 70, 33, 34, 0.2, 128)]), M.rubber, 0));

  // Warm side: a plate with three ears, and its fins
  const ear = (Math.asin(10 / 80) * 180) / Math.PI;
  const outline = [];
  for (const a of E.columnAt) {
    const P = (r, across) => [r * Math.cos(rad(a)) - across * Math.sin(rad(a)), r * Math.sin(rad(a)) + across * Math.cos(rad(a))];
    outline.push(P(80 * Math.cos(rad(ear)), -10));
    for (let k = 0; k <= 16; k++) {
      const t = rad(-90 + (180 * k) / 16);
      outline.push(P(E.columnR + 10 * Math.cos(t), 10 * Math.sin(t)));
    }
    outline.push(P(80 * Math.cos(rad(ear)), 10));
    for (let k = 1; k < 40; k++) {
      const t = rad(a + ear + ((120 - 2 * ear) * k) / 40);
      outline.push([80 * Math.cos(t), 80 * Math.sin(t)]);
    }
  }
  const plateHoles = [
    ...E.columnAt.map((a) => circle(E.columnR * Math.cos(rad(a)), E.columnR * Math.sin(rad(a)), 6.05, 32)),
    circle(0, 0, 4.55, 32), circle(E.pistonX, 0, 4, 32),
  ];
  engine.add(mesh(slab(outline, E.warmBottom, E.warmTop, 0.35, plateHoles), M.warm));
  const fins = [];
  for (let i = 0; i < 36; i++) fins.push(slab(spin([[45, -0.8], [79, -0.8], [79, 0.8], [45, 0.8]], -40 + 10 * i), E.warmBottom + 4.6, E.warmBottom + 19, 0.2));
  engine.add(mesh(merge(fins), M.warm));

  engine.add(mesh(merge(cols.flatMap((p) => [
    ring(4.2, 6, E.warmBottom - 4, E.warmBottom + 11, 0.3, 48, p), ring(5.9, 8.5, E.warmBottom + 5, E.warmBottom + 7, 0.3, 48, p),
  ])), M.brass));
  engine.add(mesh(merge([0, 60, 120, 180, 240, 300].flatMap((a) => {
    const p = polar(74.5, a);
    const hex = Array.from({ length: 6 }, (_, i) => [p.x + 4.04 * Math.cos(rad(60 * i)), -p.z + 4.04 * Math.sin(rad(60 * i))]);
    return [rod(p, 2, 1, E.warmTop, 24), slab(hex, E.warmTop, E.warmTop + 3, 0.25)];
  })), M.nylon));
  engine.add(mesh(merge([
    ring(1.3, 4.5, E.warmBottom, E.warmBottom + 21, 0.4, 48), ring(4.4, 8, E.warmBottom + 5, E.warmBottom + 7, 0.3, 48),
  ]), M.brass));

  // Power cylinder: a glass tube and a graphite piston
  const pc = new THREE.Vector3(E.pistonX, 0, 0);
  const tube = mesh(ring(E.pistonR, E.pistonR + 2, E.warmTop, E.warmTop + 31, 0.3, 64, pc), M.acrylic, 0);
  tube.renderOrder = 4;
  engine.add(tube, mesh(ring(E.pistonR + 2, E.pistonR + 5.5, E.warmTop, E.warmTop + 6, 0.5, 64, pc), M.aluminium));

  // Two stands, their pads, screws and ball bearings
  const stand = (x) => {
    const z0 = E.warmTop;
    const z1 = E.axisH;
    const slope = Math.atan2(z0 - z1, 26);
    const touch = slope + Math.acos(10 / Math.hypot(26, z1 - z0));
    const right = [10 * Math.cos(touch), z1 + 10 * Math.sin(touch)];
    const head = Array.from({ length: 17 }, (_, i) => {
      const a = touch + ((Math.PI - 2 * touch) * i) / 16;
      return [10 * Math.cos(a), z1 + 10 * Math.sin(a)];
    });
    return plateX([[16, z0], [26, z0], right, ...head.slice(1, -1), [-right[0], right[1]], [-26, z0], [-16, z0], [-2.5, z1 - 17], [2.5, z1 - 17]], x - 2.5, x + 2.5, 0.3, [circle(0, z1, 5.02, 36)]);
  };
  engine.add(mesh(merge([stand(26), stand(-16)]), M.aluminium));
  const pad = (x0, x1, y0, y1) => slab([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], E.warmTop, E.warmTop + 3, 0.25);
  engine.add(mesh(merge([pad(14.5, 23.5, 15, 27), pad(14.5, 23.5, -27, -15), pad(-13.5, -4.5, 15, 27), pad(-13.5, -4.5, -27, -15)]), M.aluminium));
  engine.add(mesh(merge([[19, 21], [19, -21], [-9, 21], [-9, -21]].map(([x, y]) => rod(new THREE.Vector3(x, 0, -y), 2.7, E.warmTop + 3, E.warmTop + 6, 28))), M.rubber));

  // ---------- What moves ----------
  const shaft = new THREE.Group(); // turns around X, at the height of the axis
  shaft.position.y = E.axisH;
  engine.add(shaft);
  const races = [26, -16].flatMap((x) => [wheelRing(4.1, 5, x - 2, x + 2, 0.2, 48), wheelRing(2.02, 2.9, x - 2, x + 2, 0.2, 48),
    ...Array.from({ length: 7 }, (_, i) => ball(new THREE.Vector3(x, 3.5 * Math.cos((i / 7) * 2 * Math.PI), 3.5 * Math.sin((i / 7) * 2 * Math.PI)), 0.85, 12))]);
  // In the shaft's own frame a crank at angle 0 points up. Positive angles go towards +y of the sketch (-z here).
  const web = (deg, from, to) => axle(-2 * Math.sin(rad(deg)), -2 * Math.cos(rad(deg)), 10, from, to, 56);
  const pin = (deg, from, to) => axle(E.crankR * Math.sin(rad(deg)), E.crankR * Math.cos(rad(deg)), 1.5, from, to, 24);
  shaft.add(mesh(merge([
    axle(0, 0, 2, 6, 52), web(0, 3, 6), pin(0, -3, 3), web(0, -6, -3), axle(0, 0, 2, -24, -6), web(-90, -27, -24), pin(-90, -33, -27), ...races,
  ]), M.steel));
  const wheelArm = flakeOutline({ from: 8.4, to: 52.5, stem: 4.4, twig: 3.4, twigs: [[20, 11], [31, 14], [42, 9]] });
  const flake = [];
  for (let i = 0; i < 6; i++) flake.push(plateX(spin(wheelArm, 90 + 60 * i), E.wheelX - 2, E.wheelX + 2, 0.35));
  shaft.add(mesh(merge(flake), M.flake));
  shaft.add(mesh(merge([wheelRing(2, 9, E.wheelX - 5, E.wheelX + 5, 0.8, 64), wheelRing(53, 60, E.wheelX - 4, E.wheelX + 4, 1, 192)]), M.brass));

  const displacer = new THREE.Group();
  engine.add(displacer);
  displacer.add(mesh(ring(6, E.displacerR, -E.displacerH / 2, E.displacerH / 2, 1.2, 160), M.foam));
  displacer.add(mesh(merge([ring(1.25, 6, -E.displacerH / 2, E.displacerH / 2, 0.3, 48)]), M.aluminium));
  const drive = new THREE.Group(); // the displacer's rod and fork, placed from its pin
  engine.add(drive);
  const cheek = (x) => plateX([[-3, -5], [3, -5], ...Array.from({ length: 13 }, (_, i) => [3 * Math.cos((i / 12) * Math.PI), 3 * Math.sin((i / 12) * Math.PI)]), [-3, 0]].filter((p, i, a) => i === 0 || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]), x, x + 1.5, 0.15);
  const fork = () => merge([rod(new THREE.Vector3(), 3.6, -8.5, -5, 32), cheek(1.7), cheek(-3.2), axle(0, 0, 1.5, -3.7, 3.7, 20)]);
  drive.add(mesh(fork(), M.aluminium), mesh(rod(new THREE.Vector3(), 1.25, -(E.axisH - E.rodL - 20 + 9), -7, 24), M.steel));
  const piston = new THREE.Group();
  piston.position.x = E.pistonX;
  engine.add(piston);
  piston.add(mesh(rod(new THREE.Vector3(), E.pistonR - 0.02, -22, -8, 64), M.graphite), mesh(fork(), M.aluminium));

  // Connecting rods, drawn from the big end (0, 0) down to the small end (0, -rodL)
  const link = () => {
    const big = Array.from({ length: 25 }, (_, i) => { const a = rad(-12 + (204 * i) / 24); return [4.4 * Math.cos(a), 4.4 * Math.sin(a)]; });
    const small = Array.from({ length: 21 }, (_, i) => { const a = rad(180 + (180 * i) / 20); return [3.6 * Math.cos(a), -E.rodL + 3.6 * Math.sin(a)]; });
    const slot = [...Array.from({ length: 9 }, (_, i) => [1.4 * Math.cos((i / 8) * Math.PI), -9 + 1.4 * Math.sin((i / 8) * Math.PI)]),
      ...Array.from({ length: 9 }, (_, i) => [1.4 * Math.cos(Math.PI + (i / 8) * Math.PI), -E.rodL + 8 + 1.4 * Math.sin(Math.PI + (i / 8) * Math.PI)])];
    return mesh(plateX([...big, ...small], -1.5, 1.5, 0.25, [circle(0, 0, 1.52, 20), circle(0, -E.rodL, 1.52, 20), slot]), M.brass);
  };
  const rodA = link();
  const rodB = link();
  rodB.position.x = E.pistonX;
  engine.add(rodA, rodB);

  const state = { angle: 0, displacerY: 0, pistonY: 0, snowTop: 0 };
  // `angle` in radians: how far the crank of the displacer is from the top
  function place(angle, left) {
    engine.position.y = E.snowTop(left);
    shaft.rotation.x = -angle;
    const set = (link, turn) => {
      const y = E.crankR * Math.sin(turn); // sketch y, so -z here
      const h = E.axisH + E.crankR * Math.cos(turn);
      link.position.y = h;
      link.position.z = -y;
      link.rotation.x = -Math.asin(y / E.rodL);
    };
    set(rodA, angle);
    set(rodB, angle - Math.PI / 2);
    const mid = E.plateH + E.chamberH / 2;
    displacer.position.y = mid + pinHeight(angle) - (E.axisH - E.rodL);
    drive.position.y = pinHeight(angle);
    piston.position.y = pinHeight(angle - Math.PI / 2);
    Object.assign(state, { angle, displacerY: displacer.position.y, pistonY: piston.position.y, snowTop: engine.position.y });
  }
  place(0.7, 1);
  return { root, engine, shaft, displacer, piston, holes, legs, place, state };
}
