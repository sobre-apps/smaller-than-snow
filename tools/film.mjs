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
    const draw = i % every === 0;
    const url = await p.evaluate(({ t, dt, draw, warmth }) => {
      const W = window.world;
      window.path(t);
      if (warmth) { const [a, b, t0, t1] = warmth; W.set({ warmth: a + (b - a) * Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) }); }
      if (!draw) { W.frame(dt / 2); W.frame(dt / 2); return null; }
      W.tick(dt);
      return W.renderer.domElement.toDataURL('image/jpeg', 0.94);
    }, { t: i / spec.fps, dt: (s.pace ?? 1) / spec.fps, draw, warmth: s.heat });
    if (url) fs.writeFileSync(path.join(out, `f${String(n).padStart(5, '0')}.jpg`), Buffer.from(url.slice(23), 'base64'));
    n++;
  }
  console.log(`shot ${k}: ${frames} pictures, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
await b.close(); srv.close();
