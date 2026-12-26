// Films the world: node film.mjs scenes/name.json out-folder [every]
// The clock of the page is stepped, so the film is smooth whatever the speed of the machine.
import { chromium } from 'playwright-core';
import http from 'http'; import fs from 'fs'; import path from 'path';
const spec = JSON.parse(fs.readFileSync(process.argv[2]));
const out = process.argv[3];
const every = Number(process.argv[4] || 1); // 1: every picture; 30: one a second, to look at it
fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((q, r) => { const f = path.join('docs', decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: spec.w, height: spec.h } });
p.on('pageerror', (e) => console.log('error:', String(e.stack || e).slice(0, 500)));
let n = 0;
for (const [k, s] of spec.shots.entries()) {
  await p.goto(`http://127.0.0.1:${srv.address().port}/?still&place=${s.place}${s.left !== undefined ? `&left=${s.left}` : ''}${s.turn !== undefined ? `&turn=${s.turn}` : ''}`);
  await p.waitForFunction(() => window.world);
  await p.evaluate(({ s, w, h }) => {
    const W = window.world;
    if (s.warmth !== undefined) W.set({ warmth: s.warmth });
    if (s.page) document.body.classList.add('inside');
    if (s.fov) { W.camera.fov = s.fov; W.camera.updateProjectionMatrix(); }
    for (let i = 0; i < (s.before ?? 3) * 20; i++) W.frame(0.05);
    window.path = (t) => { // eased between the keys of the camera
      const K = s.keys;
      let i = 0;
      while (i < K.length - 2 && t > K[i + 1].t) i++;
      const a = K[i], b = K[Math.min(i + 1, K.length - 1)];
      const u = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0;
      const e = K.length > 2 ? u * u * (3 - 2 * u) : (s.ease === 'line' ? u : u * u * (3 - 2 * u));
      const mix = (n) => (a[n] ?? b[n]) + ((b[n] ?? a[n]) - (a[n] ?? b[n])) * e;
      const r = (d) => (d * Math.PI) / 180;
      if (a.yaw !== undefined) W.me.yaw = r(mix('yaw'));
      if (a.pitch !== undefined) W.me.pitch = r(mix('pitch'));
      if (a.a !== undefined) { const q = r(mix('a')), d = mix('d'); W.me.x = d * Math.cos(q); W.me.y = d * Math.sin(q); }
      if (a.fov !== undefined) { W.camera.fov = mix('fov'); W.camera.updateProjectionMatrix(); }
    };
  }, { s, w: spec.w, h: spec.h });
  const frames = Math.round(s.seconds * spec.fps);
  const t0 = Date.now();
  for (let i = 0; i < frames; i++) {
    const file = path.join(out, `f${String(n).padStart(5, '0')}.jpg`);
    const draw = i % every === 0 && !fs.existsSync(file); // pictures already made are kept
    const url = await p.evaluate(({ t, dt, draw, warmth, shrink, melt, wire }) => {
      const W = window.world;
      window.path(t);
      if (warmth) { const [a, b, t0, t1] = warmth; W.setWarmth(Math.round(a + (b - a) * Math.min(1, Math.max(0, (t - t0) / (t1 - t0))))); }
      if (melt) W.set({ left: melt[0] + (melt[1] - melt[0]) * Math.min(1, Math.max(0, (t - melt[2]) / (melt[3] - melt[2]))) });
      if (shrink) W.set({ shrink: Math.min(1, Math.max(0, (t - shrink[0]) / (shrink[1] - shrink[0]))) });
      if (!draw) { W.frame(dt / 2); W.frame(dt / 2); return null; }
      if (!wire) { W.tick(dt); return W.renderer.domElement.toDataURL('image/jpeg', 0.94); }
      // the drawing (lines) and the finished picture, with a line that sweeps from one to the other
      const R = W.renderer, w = innerWidth, h = innerHeight;
      W.tick(dt);
      const cut = Math.round(w * Math.min(1, Math.max(0, (t - wire[0]) / (wire[1] - wire[0]))));
      if (cut < w) {
        const lines = window.lines ??= W.lines();
        const bg = W.scene.background;
        R.setScissorTest(true); R.setScissor(cut, 0, w - cut, h);
        W.scene.background = lines.back; W.scene.overrideMaterial = lines.material;
        R.render(W.scene, W.camera);
        W.scene.background = bg; W.scene.overrideMaterial = null;
        R.setScissorTest(false);
      }
      return R.domElement.toDataURL('image/jpeg', 0.94);
    }, { t: i / spec.fps, dt: (s.pace ?? 1) / spec.fps, draw, warmth: s.heat, shrink: s.shrink, melt: s.melt, wire: s.wire });
    if (url && s.page) await p.screenshot({ path: file, type: 'jpeg', quality: 94 });
    else if (url) fs.writeFileSync(file, Buffer.from(url.slice(23), 'base64'));
    n++;
  }
  console.log(`shot ${k}: ${frames} pictures, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
await b.close(); srv.close();
