// The repairs in a simulated Quest 3: rubbing, hitting, throwing, pushing, all with the trigger
import { chromium } from 'playwright-core';
import http from 'http'; import fs from 'fs'; import path from 'path';
const srv = http.createServer((q, r) => { const f = path.join('docs', decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 700, height: 394 } });
p.on('console', (m) => m.type() === 'error' && console.log('  console:', m.text().slice(0, 300)));
p.on('pageerror', (e) => console.log('  error:', String(e.stack || e).slice(0, 600)));
await p.addInitScript({ path: 'shots/iwer.js' });
await p.addInitScript(() => { const d = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.stereoEnabled = true; d.position.set(0, 1.6, 0); d.controllers.right.position.set(0.2, 1.3, -0.3); window.__xr = d; });
await p.goto(`http://127.0.0.1:${srv.address().port}/?few&place=1`);
await p.waitForSelector('#VRButton', { timeout: 60000 });
await p.click('#VRButton');
await p.waitForFunction(() => window.world.renderer.xr.isPresenting, null, { timeout: 60000 });
const S = () => p.evaluate(() => Object.values(world.jobs.S).map((s) => `${s.got}/${s.of}`).join(' ') + ` place ${world.look().place} speed ${world.look().speed.toFixed(2)} running ${world.look().running}`);
const beam = (v) => p.evaluate((q) => { // v in millimetres of the world
  const { rig } = world; rig.updateMatrixWorld(true);
  const w = rig.position.clone().set(q[0], q[1], q[2]).multiplyScalar(0.22); rig.worldToLocal(w);
  const c = window.__xr.controllers.right; const o = [0.2, 1.3, -0.3]; const d = [w.x - o[0], w.y - o[1], w.z - o[2]]; const l = Math.hypot(...d); const yaw = Math.atan2(-d[0], -d[2]); const pitch = Math.asin(d[1] / l); const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2); c.quaternion.set(cy * sp, sy * cp, -sy * sp, cy * cp);
}, v);
const trig = (v) => p.evaluate((q) => window.__xr.controllers.right.updateButtonValue('trigger', q), v);
const left = (id) => p.evaluate((i) => world.jobs.left(i).map((q) => q.toArray()), id);
const fast = (t) => p.evaluate((q) => { for (let i = 0; i < q * 20; i++) world.frame(0.05); }, t);
await p.waitForTimeout(3000); await p.screenshot({ path: 'shots/vr1.png' });
for (let k = 0; k < 9; k++) { const l = await left('copper'); if (!l.length) break; await beam(l[k % l.length]); await p.waitForTimeout(700); await trig(1); await p.waitForTimeout(900); if (k === 3) await p.screenshot({ path: 'shots/vr2.png' }); await trig(0); await p.waitForTimeout(400); }
console.log('copper', await S());
await p.evaluate(() => world.go(3)); await p.waitForTimeout(1200);
for (let k = 0; k < 8; k++) { const l = await left('ice'); if (!l.length) break; await beam(l[0]); await p.waitForTimeout(800); if (k === 1) await p.screenshot({ path: 'shots/vr3.png' }); await trig(1); await p.waitForTimeout(500); await trig(0); await fast(1.5); await p.waitForTimeout(500); }
console.log('ice', await S());
await p.evaluate(() => { for (const i of ['copper', 'wind', 'lake']) world.jobs.finish(i); world.go(5); }); await p.waitForTimeout(1500);
for (let k = 0; k < 8; k++) { await beam([42, await p.evaluate(() => world.rig.position.y / 0.22 + 7), -30]); await p.waitForTimeout(400); await trig(1); await p.waitForTimeout(350); await trig(0); await p.waitForTimeout(250); }
console.log('wheel', await S()); await p.screenshot({ path: 'shots/vr4.png' });
await b.close(); srv.close();
