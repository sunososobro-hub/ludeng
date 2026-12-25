/* partmoor 0.4.0 loading | Apache-2.0 | https://github.com/sunososobro-hub/partmoor | built from src/, do not edit */
(() => {
'use strict';
/* Loading screen that tells the truth: it jumps to each step when that step really starts, creeps forward in between
 * (a CSS transform, so it keeps moving while the page is busy building the world), and turns into a reload button when a script
 * cannot be loaded. Load this file first, before three.js. */

const CSS = `.pm-load{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:var(--pm-load-bg,#15181c);color:var(--pm-load-fg,#f3f0ea);text-align:center;padding:20px;box-sizing:border-box;transition:opacity .25s;font-family:system-ui,sans-serif}
.pm-load .t{font-size:34px;font-weight:bold}.pm-load .b{width:min(280px,70vw);height:8px;border-radius:4px;background:#fff2;overflow:hidden}
.pm-load .b i{display:block;height:100%;background:var(--pm-load-bar,#d8742c);transform-origin:0 50%;transform:scaleX(.03)}
.pm-load .m{font-size:14px;min-height:1.5em;opacity:.85}.pm-load button{display:none;border:0;border-radius:10px;background:var(--pm-load-bar,#d8742c);color:#fff;font:bold 17px/1 inherit;min-height:46px;padding:0 24px}
.pm-load.err .b{display:none}.pm-load.err button{display:block}`;

/**
 * @param {object} o
 *   el       your own element, holding `.b i` (the bar), `.m` (the message) and a button; it gets the class "err" when loading failed.
 *            Leave it out and a plain one is made from `title`.
 *   steps    {name: {at, next, sec, msg}}: jump to `at` (0..1), then creep towards `next` for `sec` seconds
 *   first    name of the step to start with
 *   text     {slow, fail, reload}
 *   slowMs   show text.slow after this long
 * @returns {{step(name), fail(), done(), over(): boolean}}  never throws
 */
function createLoading({ el = null, title = '', steps, first, text = {}, slowMs = 12000 }) {
  const say = { slow: 'Slow connection, please wait…', fail: 'Loading failed. The connection may have dropped.', reload: 'Reload', ...text };
  let over = false, slow = 0;
  const quiet = f => (...a) => { try { if (!over) f(...a); } catch { /* a broken loading screen must not stop the game */ } };
  quiet(() => {
    if (el) return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
    el = document.createElement('div'); el.className = 'pm-load'; el.setAttribute('role', 'status');
    el.innerHTML = '<div class="t"></div><div class="b"><i></i></div><div class="m"></div><button type="button"></button>';
    el.querySelector('.t').textContent = title; el.querySelector('button').textContent = say.reload; document.body.append(el);
  })();
  const q = s => el.querySelector(s);
  const api = {
    over: () => over,
    step: quiet(name => {
      const c = steps[name], b = q('.b i');
      b.style.transition = 'transform .15s linear'; b.style.transform = `scaleX(${c.at})`; b.getBoundingClientRect();
      b.style.transition = `transform ${c.sec}s cubic-bezier(.15,.6,.4,1)`; b.style.transform = `scaleX(${c.next})`; q('.m').textContent = c.msg;
    }),
    fail: quiet(() => { clearTimeout(slow); el.classList.add('err'); q('.m').textContent = say.fail; }),
    done: quiet(() => { over = true; clearTimeout(slow); el.style.pointerEvents = 'none'; el.style.opacity = 0; setTimeout(() => el.remove(), 300); }),
  };
  quiet(() => {
    q('button').onclick = () => location.reload();
    // a script that cannot be loaded, or an error while starting; pictures and models that fail do not count
    addEventListener('error', e => { if (e.target?.tagName === 'SCRIPT' || e.error) api.fail(); }, true);
    slow = setTimeout(quiet(() => { if (!el.classList.contains('err')) q('.m').textContent = say.slow; }), slowMs);
  })();
  if (first) api.step(first);
  return api;
}

const P = globalThis.Partmoor ??= { parts: {} };
Object.assign(P, { createLoading });
P.parts.loading = '0.4.0';
})();
