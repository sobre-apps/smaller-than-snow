// Films the headset mode with a simulated Quest 3: node filmvr.mjs out-folder width height fps [every]
import { chromium } from 'playwright-core';
import http from 'http'; import fs from 'fs'; import path from 'path';
const [out, w, h, fps, every = 1] = [process.argv[2], ...process.argv.slice(3).map(Number)];
fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((q, r) => { const f = path.join('docs', decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: w, height: h } });
p.on('pageerror', (e) => console.log('error:', String(e.stack || e).slice(0, 500)));
await p.addInitScript(() => { // a clock that moves only when the film asks for it
  const queue = new Map(); let id = 0; let now = 1000;
  window.requestAnimationFrame = (f) => { queue.set(++id, f); return id; };
  window.cancelAnimationFrame = (i) => queue.delete(i);
  performance.now = () => now;
  window.tickAll = (ms) => { now += ms; const run = [...queue.values()]; queue.clear(); run.forEach((f) => f(now)); };
});
await p.addInitScript({ path: 'shots/iwer.js' });
await p.addInitScript(() => { const d = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.stereoEnabled = true; d.position.set(0, 1.6, 0); d.controllers.right.position.set(0.22, 1.32, -0.34); d.controllers.left.position.set(-0.24, 1.2, -0.3); window.device = d; });
await p.goto(`http://127.0.0.1:${srv.address().port}/?place=1`);
await p.waitForFunction(() => window.world && document.getElementById('VRButton'));
await p.evaluate(() => { for (let i = 0; i < 3; i++) tickAll(33); document.body.classList.add('inside'); });
await p.click('#VRButton', { force: true });
for (let i = 0; i < 40; i++) { await p.evaluate(() => tickAll(33)); await p.waitForTimeout(20); if (await p.evaluate(() => world.renderer.xr.isPresenting)) break; }
console.log('in the headset:', await p.evaluate(() => world.renderer.xr.isPresenting));
await p.addStyleTag({ content: '#panel,#title,#VRButton{display:none!important}' });
await p.evaluate(() => {
  world.go(1);
  const aim = (c, from, to, k) => { // turns a hand from one direction to another
    const e = k * k * (3 - 2 * k);
    const d = [0, 1, 2].map((i) => from[i] + (to[i] - from[i]) * e - [c.position.x, c.position.y, c.position.z][i]);
    const l = Math.hypot(...d); const yaw = Math.atan2(-d[0], -d[2]); const pitch = Math.asin(d[1] / l);
    const [cy, sy, cp, sp] = [Math.cos(yaw / 2), Math.sin(yaw / 2), Math.cos(pitch / 2), Math.sin(pitch / 2)];
    c.quaternion.set(cy * sp, sy * cp, -sy * sp, cy * cp);
  };
  const signAt = (i) => { const m = world.signs.targets[i]; const v = m.getWorldPosition(m.position.clone()); world.rig.worldToLocal(v); return v.toArray(); };
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const look = (yaw, pitch) => { const [cy, sy, cp, sp] = [Math.cos(yaw / 2), Math.sin(yaw / 2), Math.cos(pitch / 2), Math.sin(pitch / 2)]; device.quaternion.set(cy * sp, sy * cp, -sy * sp, cy * cp); };
  window.act = (t) => {
    const r = device.controllers.right;
    // look at the signs, point at "The lake", pull the trigger, look around there, jump on the floe
    look(0.42 * clamp(t / 1.6) * (1 - clamp((t - 4.4) / 1.8)) - 0.25 * clamp((t - 4.6) / 3), -0.06 - 0.02 * Math.sin(t));
    aim(r, [0.3, 0.4, -3], signAt(4), clamp((t - 1.2) / 1.4));
    if (t > 4.2) aim(r, signAt(4), [0.5, 0.1, -2.2], clamp((t - 4.4) / 1.4));
    r.updateButtonValue('trigger', (t > 3.1 && t < 3.35) ? 1 : 0);
  };
});
const seconds = 8;
for (let i = 0; i < seconds * fps; i++) {
  const file = path.join(out, `f${String(i).padStart(5, '0')}.jpg`);
  const draw = i % every === 0 && !fs.existsSync(file);
  await p.evaluate(({ t, ms }) => { act(t); tickAll(ms); }, { t: i / fps, ms: 1000 / fps });
  if (draw) await p.screenshot({ path: file, type: 'jpeg', quality: 94 });
}
console.log('place:', await p.evaluate(() => document.body.dataset.place));
await b.close(); srv.close();
