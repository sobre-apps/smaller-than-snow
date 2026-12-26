// node look.mjs name "query" [w h] : one picture of the frozen world
import { chromium } from 'playwright-core';
import http from 'http'; import fs from 'fs'; import path from 'path';
const srv = http.createServer((q, r) => { const f = path.join('docs', decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const port = srv.address().port;
const b = await chromium.launch({ executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const jobs = process.argv.slice(2);
for (const j of jobs) {
  const [name, query, w = 960, h = 540, inside = 1, t = 1] = j.split('|');
  const p = await b.newPage({ viewport: { width: +w, height: +h } });
  p.on('console', (m) => m.type() === 'error' && console.log('  console:', m.text().slice(0, 300)));
  p.on('pageerror', (e) => console.log('  error:', String(e.stack || e).slice(0, 600)));
  const t0 = Date.now();
  await p.goto(`http://127.0.0.1:${port}/?still&${query}`);
  await p.waitForFunction(() => window.world, null, { timeout: 60000 }).catch(() => console.log('  not started'));
  if (+inside) await p.evaluate(() => document.body.classList.add('inside'));
  const info = await p.evaluate((s) => window.world && window.world.shoot(s), +t).catch((e) => String(e).slice(0, 300));
  await p.screenshot({ path: `shots/${name}.png` });
  console.log(name, JSON.stringify(info), Date.now() - t0, 'ms');
  await p.close();
}
await b.close(); srv.close();
