// What a visitor needs in a headset: a text panel, signs to the other places, a pointer in each hand.
import * as THREE from 'three';

const INK = '#f3ede4';
const FONT = '"Instrument Sans", system-ui, sans-serif';

function panel(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * 640);
  c.height = Math.round(h * 640);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, toneMapped: false, depthTest: false, depthWrite: false }));
  m.renderOrder = 20;
  m.redraw = (...a) => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height, ...a); t.needsUpdate = true; };
  return m;
}

const plate = (g, w, h, color) => { g.fillStyle = color; g.beginPath(); g.roundRect(0, 0, w, h, Math.min(w, h) * 0.16); g.fill(); };

function lines(g, text, width) {
  const out = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > width && line) { out.push(line); line = word; } else line = next;
  }
  return [...out, line];
}

export function makeSigns(renderer, rig, names, act) {
  const group = new THREE.Group();
  group.visible = false;
  rig.add(group);

  const text = panel(1.3, 0.72, (g, w, h, title, words, task, part) => {
    plate(g, w, h, 'rgba(16,11,8,.86)');
    g.fillStyle = INK;
    g.font = `700 46px ${FONT}`;
    g.fillText(title, 44, 74);
    g.font = `400 34px ${FONT}`;
    const told = lines(g, words, w - 88);
    told.forEach((l, i) => g.fillText(l, 44, 126 + i * 42));
    if (task) {
      g.fillStyle = '#ffb56b';
      g.font = `700 34px ${FONT}`;
      lines(g, task, w - 88).forEach((l, i) => g.fillText(l, 44, 146 + (told.length + i) * 42));
      if (part > 0) { g.fillStyle = 'rgba(243,237,228,.2)'; g.fillRect(44, h - 34, w - 88, 8); g.fillStyle = '#ffb56b'; g.fillRect(44, h - 34, (w - 88) * Math.min(1, part), 8); }
    }
  });
  text.position.set(0, 1.68, 0);

  const targets = [];
  const sign = (label, run, x, y, w = 0.62) => {
    const m = panel(w, 0.15, (g, cw, ch, on) => {
      plate(g, cw, ch, on === 'here' ? '#ffb56b' : on === 'hover' ? 'rgba(120,78,44,.95)' : 'rgba(40,27,19,.9)');
      g.fillStyle = on === 'here' ? '#24130a' : INK;
      g.font = `700 40px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(label, cw / 2, ch / 2 + 14);
    });
    m.position.set(x, y, 0);
    m.userData = { run, state: '' };
    m.redraw('');
    targets.push(m);
    group.add(m);
    return m;
  };
  group.add(text);
  const places = names.map((n, i) => sign(n, () => act.go(i), i % 2 ? 0.34 : -0.34, 1.2 - Math.floor(i / 2) * 0.18));
  sign('Warmer room', act.warmer, -0.34, 0.62);
  sign('Colder room', act.colder, 0.34, 0.62);
  sign('Refill the snow', act.refill, -0.34, 0.44);
  const goOn = sign('Go on', act.next, 0.34, 0.44);

  const ray = new THREE.Raycaster();
  const m4 = new THREE.Matrix4();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb56b', transparent: true, opacity: 0.9, fog: false, depthTest: false }));
  ring.visible = false;
  ring.renderOrder = 21;
  rig.parent?.add(ring);
  const aimFrom = (c) => {
    m4.identity().extractRotation(c.matrixWorld);
    ray.ray.origin.setFromMatrixPosition(c.matrixWorld);
    ray.ray.direction.set(0, 0, -1).applyMatrix4(m4);
    return ray.ray;
  };
  const feel = (c, k = 0.5, long = 40) => c.userData.pad?.hapticActuators?.[0]?.pulse?.(k, long);
  const hands = [0, 1].map((i) => {
    const c = renderer.xr.getController(i);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: '#ffd9b0', transparent: true, opacity: 0.7, fog: false }));
    line.scale.z = 4;
    c.add(line);
    c.userData = { line, hit: null, floor: null, turned: false };
    c.addEventListener('connected', (e) => { c.userData.pad = e.data.gamepad; });
    c.addEventListener('selectstart', () => {
      const { hit, floor, thing } = c.userData;
      c.userData.held = true;
      if (hit) hit.userData.run();
      else if (thing) { act.press(aimFrom(c), c.getWorldPosition(new THREE.Vector3())); feel(c); } else if (floor) act.jump(floor);
      else act.toss(aimFrom(c), c.getWorldPosition(new THREE.Vector3()));
    });
    c.addEventListener('selectend', () => { c.userData.held = false; });
    rig.add(c);
    return c;
  });

  renderer.xr.addEventListener('sessionstart', () => { group.visible = true; });
  renderer.xr.addEventListener('sessionend', () => { group.visible = false; ring.visible = false; });

  let current = 0;
  const show = (m, state) => { if (m.userData.state !== state) { m.userData.state = state; m.redraw(state); } };
  return {
    here(i) { current = i; group.position.set(-0.7, 0.72, -0.8); group.scale.setScalar(0.52); group.rotation.y = 0.72; }, // close to the visitor, so that no wall comes between
    say(title, words, task, part) { text.redraw(title, words, task, part); },
    free(on) { targets.forEach((m) => { m.visible = on || m === goOn; }); }, // during the repairs, only the sign that leads on
    step() {
      if (!renderer.xr.isPresenting) return;
      if (!ring.parent && rig.parent) rig.parent.add(ring);
      const over = new Set();
      ring.visible = false;
      for (const c of hands) {
        aimFrom(c);
        const hit = ray.intersectObjects(targets.filter((m) => m.visible), false)[0];
        c.userData.hit = hit ? hit.object : null;
        c.userData.floor = c.userData.thing = null;
        if (hit) { over.add(hit.object); c.userData.line.scale.z = hit.distance; continue; }
        const thing = act.aim(ray.ray);
        if (thing) {
          c.userData.thing = thing;
          c.userData.line.scale.z = Math.min(30, thing.t * 0.22);
          if (c.userData.held && thing.kind === 'wipe' && !thing.far) { act.press(ray.ray, ray.ray.origin); feel(c, 0.25, 16); }
          continue;
        }
        const t = (rig.position.y - ray.ray.origin.y) / ray.ray.direction.y;
        if (t > 0 && t < 14) {
          c.userData.floor = ray.ray.at(t, new THREE.Vector3());
          c.userData.line.scale.z = t;
          ring.position.copy(c.userData.floor).y += 0.02;
          ring.visible = true;
        } else c.userData.line.scale.z = 4;
        const x = c.userData.pad?.axes?.[2] ?? 0;
        if (Math.abs(x) > 0.7 && !c.userData.turned) { act.turn(-Math.sign(x) * (Math.PI / 6)); c.userData.turned = true; }
        if (Math.abs(x) < 0.3) c.userData.turned = false;
      }
      targets.forEach((m) => show(m, places.indexOf(m) === current ? 'here' : over.has(m) ? 'hover' : ''));
    },
    group, targets, hands,
  };
}
