/* Plays a web game with real fingers in Chrome, once on an upright phone and once on a sideways one. For test scripts only, never loaded
 * by the game. Copy it into a game with: node scripts/vendor.mjs <folder> <parts...> fingers
 *
 *   import { fingers } from '../partmoor/fingers.mjs';
 *   await fingers({ root: '..', out: process.argv[2], query: '?test', ready: '.go', async play(f) {
 *     await f.tapOn('.go'); await f.swipe(300, 400, -120, 0); await f.shot('start');
 *     f.check(await f.get(() => game.started), 'the game starts');
 *     await f.clear('#fire', ['#caption', '#gauge']);          // on the screen, on the right, covering nothing
 *   } });
 *
 * Playwright is not included: it looks for `playwright` or `playwright-core`, or set PLAYWRIGHT to where it is. CHROME = path of the browser. */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { setTimeout as wait } from 'node:timers/promises';

export const PHONES = { up: [390, 760], side: [844, 390] };   // what is left of a common phone's screen inside the browser
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', wasm: 'application/wasm' };

function chromium() {
  const need = createRequire(import.meta.url), tried = [process.env.PLAYWRIGHT, 'playwright', 'playwright-core'].filter(Boolean);
  for (const n of tried) try { return need(n).chromium; } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
  throw new Error('playwright not found: npm install --no-save playwright, or set PLAYWRIGHT to its folder');
}

/** Serves a folder on this computer only. */
export async function serve(root) {
  const base = path.resolve(root), srv = http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
    const file = path.join(base, u); if (file !== base && !file.startsWith(base + path.sep)) { r.writeHead(403).end(); return; }
    fs.readFile(file, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[u.split('.').pop()] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise(y => srv.listen(0, '127.0.0.1', y));
  return { url: `http://127.0.0.1:${srv.address().port}/`, close: () => srv.close() };
}

/**
 * @param {object} o
 *   play(f)   your test, run once per phone on a fresh page
 *   root      folder to serve; or url, a page that is already running
 *   page      path under root ('' = index.html); query  e.g. '?test'
 *   ready     selector to wait for before play; readyMs
 *   out       folder for pictures; without it shot() does nothing
 *   phones    { name: [width, height] }, PHONES by default
 *   frame     called between the steps of a swipe, for games whose test page only moves when told to
 *   exit      false to get the number of failures back instead of ending the process
 */
export async function fingers({ play, root = '.', url, page = '', query = '', ready, readyMs = 60000, out, phones = PHONES, frame, exit = true }) {
  const srv = url ? null : await serve(root), exe = process.env.CHROME || ['/usr/bin/google-chrome'].find(f => fs.existsSync(f)); let bad = 0;
  const browser = await chromium().launch({ ...(exe ? { executablePath: exe } : {}), args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const say = (ok, what) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', what); return !!ok; };
  if (out) fs.mkdirSync(out, { recursive: true });
  try {
    for (const [name, [W, H]] of Object.entries(phones)) {
      const c = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }), p = await c.newPage(), cdp = await c.newCDPSession(p);
      p.on('pageerror', e => say(false, `${name}: page error ${e.message} ${e.stack?.slice(0, 300) || ''}`));
      const down = new Map(), send = (type, some = down) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...some].map(([id, [x, y]]) => ({ id, x, y })) });
      const box = s => p.evaluate(s => { const e = typeof s === 'string' ? document.querySelector(s) : null, r = e?.getBoundingClientRect(); return r && r.width && r.height ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom, x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; }, s);
      const f = {
        name, W, H, page: p,
        get: (fn, a) => p.evaluate(fn, a),
        check: (ok, what) => say(ok, `${name}: ${what}`),
        /** Fingers by number, so one can hold the stick while another taps. */
        async down(x, y, id = 1) { down.set(id, [x, y]); await send('touchStart'); },
        async move(x, y, id = 1) { down.set(id, [x, y]); await send('touchMove'); },
        /** Lifts one finger; without a number, all of them. */
        async up(id) { const some = id === undefined ? new Map(down) : new Map([[id, down.get(id)]]); for (const k of some.keys()) down.delete(k); if (some.size) await send('touchEnd', some); },   // touchEnd names the fingers that leave
        async tap(x, y, id = 1) { await f.down(x, y, id); await f.up(id); },
        async swipe(x, y, dx, dy = 0, { steps = 10, id = 1 } = {}) {
          await f.down(x, y, id); for (let i = 1; i <= steps; i++) { await f.move(x + dx * i / steps, y + dy * i / steps, id); await frame?.(f); }
          await f.up(id); await frame?.(f);
        },
        box,
        /** Middle of an element, as [x, y]. */
        async middle(sel) { const b = await box(sel); if (!b) throw new Error(`${name}: ${sel} is not on the page`); return [b.x, b.y]; },
        /** A real finger in the middle of it: whatever lies on top gets the tap, as on a phone. */
        async tapOn(sel, id) { await f.tap(...await f.middle(sel), id); },
        async shot(n) { if (out) await p.screenshot({ path: path.join(out, `${name}-${n}.jpg`), type: 'jpeg', quality: 86 }); },
        /** A thumb button: whole on the screen, in the right half, big enough, on top, and not covering any of `others`. */
        async clear(sel, others = []) {
          const b = await box(sel); if (!b) return f.check(false, `${sel} can be seen`);
          const hit = []; for (const o of others) { const r = await box(o); if (r && r.left < b.right - 2 && r.right > b.left + 2 && r.top < b.bottom - 2 && r.bottom > b.top + 2) hit.push(o); }
          const top = await p.evaluate(([s, x, y]) => { const e = document.elementFromPoint(x, y); return !!e?.closest(s); }, [sel, b.x, b.y]), v = await p.evaluate(() => [innerWidth, innerHeight]);
          const wrong = [b.left < 0 || b.top < 0 || b.right > v[0] || b.bottom > v[1] ? 'runs off the screen' : '', b.x < v[0] / 2 ? 'is not on the right' : '', Math.min(b.right - b.left, b.bottom - b.top) < 44 ? 'is smaller than 44 px' : '', top ? '' : 'has something on top', hit.length ? 'covers ' + hit.join(', ') : ''].filter(Boolean);
          return f.check(!wrong.length, `${sel} ${wrong.join(', ') || 'is easy to reach and covers nothing'}`);
        },
        /** Turns the phone while playing; call it again to turn back. */
        async turn() { const v = p.viewportSize(); await p.setViewportSize({ width: v.height, height: v.width }); await wait(500); },
      };
      try { await p.goto((url || srv.url + page) + query); if (ready) await p.waitForSelector(ready, { state: 'visible', timeout: readyMs }); await play(f); } catch (e) { say(false, `${name}: stopped: ${e.stack || e}`); }
      await c.close();
    }
  } finally { await browser.close(); srv?.close(); }
  console.log(bad ? 'FAILED ' + bad : 'OK'); if (exit) process.exit(bad ? 1 : 0); return bad;
}
