// Plays the whole visit like a person with a mouse, and checks every step. node play.mjs [w h]
import { chromium } from 'playwright-core';
import http from 'http'; import fs from 'fs'; import path from 'path';
const [w, h] = [Number(process.argv[2] || 640), Number(process.argv[3] || 360)];
const srv = http.createServer((q, r) => { const f = path.join('docs', decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: w, height: h } });
p.on('console', (m) => m.type() === 'error' && console.log('  console:', m.text().slice(0, 300)));
p.on('pageerror', (e) => console.log('  error:', String(e.stack || e).slice(0, 700)));
await p.goto(`http://127.0.0.1:${srv.address().port}/?still&story`);
await p.waitForFunction(() => window.world, null, { timeout: 60000 });
const look = () => p.evaluate(() => ({ ...world.look(), S: Object.values(world.jobs.S).map((s) => `${s.got}/${s.of}`).join(' ') }));
const run = (t) => p.evaluate((q) => { for (let i = 0; i < q * 20; i++) world.frame(0.05); world.scene.updateMatrixWorld(true); }, t);
p.waitForTimeout = (ms) => run(ms / 1000);
const until = async (f, why, s = 60) => { const t0 = Date.now(); while (Date.now() - t0 < s * 250) { const l = await look(); if (f(l)) return l; await p.waitForTimeout(150); } console.log('  TOO LONG:', why, JSON.stringify(await look())); return null; };
const only = process.argv[4]; const pic = async (n) => { if (only && !only.split(',').includes(n)) return; return pic0(n); };
const pic0 = async (n) => { await p.evaluate(() => { document.body.classList.toggle('inside', world.look().shrink === 1); world.tick(0.05); }); await p.screenshot({ path: `shots/play-${n}.png` }); };
// Where is a point of the world on the screen?
const at = (v) => p.evaluate((q) => { const c = world.camera; c.updateMatrixWorld(true); const u = c.position.clone().set(q[0], q[1], q[2]).multiplyScalar(0.22).project(c); return { x: ((u.x + 1) / 2) * innerWidth, y: ((1 - u.y) / 2) * innerHeight, front: u.z < 1 }; }, v);
const targets = (id) => p.evaluate((i) => world.jobs.left(i).map((q) => q.toArray()), id);
const face = (v) => p.evaluate((q) => { const c = world.camera; c.updateMatrixWorld(true); const e = c.getWorldPosition(c.position.clone()).divideScalar(0.22); const d = [q[0] - e.x, q[1] - e.y, q[2] - e.z]; world.me.yaw = Math.atan2(-d[0], -d[2]); world.me.pitch = Math.max(-1.4, Math.min(1.4, Math.atan2(d[1], Math.hypot(d[0], d[2])))); }, v);
const next = async () => { if (!await until((l) => l.next, 'next')) { await pic('stuck'); process.exit(1); } await p.click('#next', { timeout: 3000 }); };
await p.evaluate(() => document.body.classList.add('inside', 'going'));
await until((l) => l.shrink === 1, 'shrink', 90); console.log('small', JSON.stringify(await look()));
await until((l) => l.next, 'first'); await p.waitForTimeout(3000); await pic('01');
await next();
await until((l) => l.place === 1 && !l.flight, 'copper');
await pic('02');
for (let k = 0; k < 14; k++) { // rub the walls
  const l = await look(); if (l.S.startsWith('100')) break;
  const list = await targets('copper'); const v = list[k % list.length]; await face(v); await p.waitForTimeout(500);
  let s = await at(v);
  await p.mouse.click(s.x, s.y); await p.waitForTimeout(2600); await face(v); await p.waitForTimeout(500); s = await at(v);
  await p.mouse.move(s.x, s.y); await p.mouse.down();
  for (let i = 0; i < 26; i++) await p.mouse.move(w * (0.12 + 0.76 * ((i % 2) ? 0.95 : 0.05)), h * (0.06 + 0.88 * (i / 26)), { steps: 5 });
  await p.mouse.up();
  if (k === 0) await pic('03');
  console.log('rub', k, (await look()).S);
}
await p.waitForTimeout(2500); await pic('04'); await next();
await until((l) => l.place === 2 && !l.flight, 'wind');
for (let k = 0; k < 40; k++) {
  const list = await targets('wind'); if (!list.length) break;
  await face(list[0]); await p.waitForTimeout(350); const s = await at(list[0]); await p.mouse.click(s.x, s.y); await p.waitForTimeout(1500);
  if (k === 1) await pic('05');
}
console.log('wind', JSON.stringify(await look())); await p.waitForTimeout(3000); await pic('06'); await next();
await until((l) => l.place === 3 && !l.flight, 'ice');
for (let k = 0; k < 20; k++) {
  const list = await targets('ice'); if (!list.length) break;
  await face(list[0]); await p.waitForTimeout(350); const s = await at(list[0]); await p.mouse.click(s.x, s.y); await p.waitForTimeout(1500);
  if (k === 1) await pic('07');
}
console.log('ice', JSON.stringify(await look()));
for (const [x, y] of [[0.3, 0.3], [0.7, 0.35], [0.5, 0.2]]) { await p.mouse.click(w * x, h * y); await p.waitForTimeout(900); }
await p.waitForTimeout(1500); await pic('08'); await next();
await until((l) => l.place === 4 && !l.flight, 'lake');
for (let k = 0; k < 24; k++) {
  const list = await targets('lake'); if (!list.length) break;
  await face(list[0]); await p.waitForTimeout(350); const s = await at(list[0]); await p.mouse.click(s.x, s.y); await p.waitForTimeout(1800);
  if (k === 0) await pic('09');
}
console.log('lake', JSON.stringify(await look())); await p.waitForTimeout(1200); await pic('10'); await next();
await until((l) => l.place === 5 && !l.flight, 'wheel'); await pic('11');
for (let k = 0; k < 30; k++) { if ((await look()).running) break; await p.mouse.click(w * 0.62, h * 0.4); await p.waitForTimeout(200); }
console.log('wheel', JSON.stringify(await look())); await p.waitForTimeout(4000); await pic('12'); await next();
await until((l) => l.shrink === 0, 'grown', 120); await p.waitForTimeout(1500); await pic('13');
await p.click('#again'); await until((l) => l.shrink === 1 && l.wandering, 'again', 90); await p.waitForTimeout(800); await pic('14');
console.log('end', JSON.stringify(await look()));
await b.close(); srv.close();
