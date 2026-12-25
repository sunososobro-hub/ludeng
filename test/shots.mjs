// node test/shots.mjs <out folder> [names] : opens the game in Chrome, lets a bot follow the truck, and photographs it.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright-core'), ROOT = path.resolve(import.meta.dirname, '..'), OUT = process.argv[2], W = +(process.env.W || 960), H = +(process.env.H || 540);
const type = { html: 'text/html', js: 'text/javascript', webp: 'image/webp' };
const srv = http.createServer((q, r) => { let u = q.url.split('?')[0]; if (u === '/') u = '/index.html'; fs.readFile(path.join(ROOT, u), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': type[u.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); }); await new Promise(y => srv.listen(0, '127.0.0.1', y));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: W, height: H } });
p.on('console', m => /error|warn|info/.test(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && console.log('[' + m.type() + ']', m.text().slice(0, 700))); p.on('pageerror', e => console.log('PAGE ERROR', e.message, e.stack?.slice(0, 400)));
const t0 = Date.now(); await p.goto(`http://127.0.0.1:${srv.address().port}/?test`); await p.waitForFunction('window.test && document.querySelector("#panel").hidden===false', null, { timeout: 120000 }); console.log('loaded', Date.now() - t0, 'ms', await p.evaluate('JSON.stringify(test.models.count)+" "+JSON.stringify(test.draw())'));
const shot = async n => { await p.waitForTimeout(350); await p.screenshot({ path: `${OUT}/${n}.jpg`, type: 'jpeg', quality: 88 }); };
await shot('0start'); await p.evaluate(() => { test.bot = (p, q) => { let s = 0, m = 1e9; for (const w of Level.way) { const d = (w.x - p.x) ** 2 + (w.z - p.z) ** 2; if (d < m) { m = d; s = w.s; } } const a = Level.wayAt(s + 4.5), y = Math.atan2(a.x - p.x, a.z - p.z), e = Math.atan2(Math.sin(p.yaw - y), Math.cos(p.yaw - y)); return { turn: Level.clamp(e * 2.2, -1, 1), gas: q.gap < (window.wantGap || 9) ? .25 : 1 }; };
  window.go = z => { let i = 0; while (test.me.z < z && test.mode === 'drive' && i++ < 6000) { test.step(1 / 60); test.show(1 / 60); } test.draw(); return [test.me.z.toFixed(1), test.him.gap.toFixed(1), test.mode, test.lost.toFixed(2), JSON.stringify(test.renderer.info.render)].join(' '); }; });
await p.click('.go');
for (const z of (process.argv[3] || '20,46,56,141,217,228').split(',')) { console.log(await p.evaluate(z => go(z), +z)); await shot('z' + z); }
if (!process.argv[3]) {
  await p.evaluate(() => { test.begin(1); test.bot = p => { const y = Math.atan2(2 - p.x, 131 - p.z), e = Math.atan2(Math.sin(p.yaw - y), Math.cos(p.yaw - y)); return { turn: Level.clamp(e * 2, -1, 1), gas: 1 }; }; let i = 0; while (test.me.flood < .5 && i++ < 2000) { test.step(1 / 60); test.show(1 / 60); } test.draw(); }); await shot('deep');
  await p.evaluate(() => { for (let i = 0; i < 150; i++) { test.step(1 / 60); test.show(1 / 60); } test.draw(); }); await shot('stall'); await p.click('.go');
  await p.evaluate(() => { test.bot = () => ({ turn: 0, gas: 0 }); test.begin(0); test.lost = 1; test.him.s += 34; test.him.gate = 1; for (let i = 0; i < 2; i++) { test.lost = 1; test.step(1 / 60); test.show(1 / 60); } test.draw(); }); await shot('lost');
}
await b.close(); srv.close();
