/* partmoor 0.1.0 buttons | Apache-2.0 | https://github.com/sunososobro-hub/partmoor | built from src/, do not edit */
(() => {
'use strict';
/* On-screen buttons for phones: stop the browser from treating a long press as text selection, handle press-hold-release,
 * and let a settings file move, resize or fade a button group. The look of the buttons stays in the game. */

/**
 * A long press on a phone selects text, opens a menu, and then cancels the press the player is still holding.
 * @param {HTMLElement[]} els  buttons that are held down
 * @param {object} opts  during: class name on <body> while the game is being played; without it nothing on the page can be selected
 */
function guardTouch(els, { during = '' } = {}) {
  const off = [], on = (t, k, f, a) => { t.addEventListener(k, f, a); off.push(() => t.removeEventListener(k, f, a)); };
  const st = document.createElement('style'), sel = during ? 'body.' + during : 'body';
  st.textContent = `@media (pointer:coarse){${sel},${sel} *:not(input):not(textarea){-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}}`;
  document.head.append(st); off.push(() => st.remove());
  for (const e of els) on(e, 'touchstart', v => { if (v.cancelable) v.preventDefault(); }, { passive: false });   // pointer events still arrive
  if (matchMedia('(pointer:coarse)').matches) for (const k of ['contextmenu', 'selectstart']) on(document, k, e => {
    if ((!during || document.body.classList.contains(during)) && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName || '')) e.preventDefault();
  });
  return () => off.forEach(f => f());
}

/**
 * One finger on one button. down(info) / move(dx, dy, info) / up(info); info = {x0, y0, x, y, ms, tap}. up gets cancelled=true when the
 * system took the finger away: do not fire a weapon then.
 */
function press(el, { down, move, up, tapMs = 250, tapPx = 14 } = {}) {
  let p = null;
  const info = () => ({ x0: p.x0, y0: p.y0, x: p.x, y: p.y, ms: performance.now() - p.t, tap: performance.now() - p.t < tapMs && Math.hypot(p.x - p.x0, p.y - p.y0) < tapPx });
  const d = e => { e.preventDefault(); e.stopPropagation(); if (p) return; p = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now() }; try { el.setPointerCapture(e.pointerId); } catch { /* gone */ } down?.(info()); };
  const m = e => { if (!p || e.pointerId !== p.id) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; move?.(dx, dy, info()); };
  const end = cancelled => e => { if (!p || e.pointerId !== p.id) return; const i = info(); p = null; up?.({ ...i, cancelled }); };
  const u = end(false), c = end(true);
  el.addEventListener('pointerdown', d); el.addEventListener('pointermove', m); el.addEventListener('pointerup', u); el.addEventListener('pointercancel', c);
  return { get held() { return !!p; }, destroy() { el.removeEventListener('pointerdown', d); el.removeEventListener('pointermove', m); el.removeEventListener('pointerup', u); el.removeEventListener('pointercancel', c); } };
}

/** Move a bottom-right button group: `right` and `up` in extra pixels, `scale` and `alpha` as factors. Undefined values are left alone.
 *  Sets CSS variables --pm-right --pm-up --pm-scale --pm-alpha on the page; the game's CSS uses them where it wants. */
function placeButtons({ right, up, scale, alpha } = {}, root = document.documentElement) {
  const set = (k, v, unit = '') => { if (Number.isFinite(v)) root.style.setProperty('--pm-' + k, v + unit); };
  set('right', right, 'px'); set('up', up, 'px'); set('scale', scale); set('alpha', alpha);
}

const P = globalThis.Partmoor ??= { parts: {} };
Object.assign(P, { guardTouch, press, placeButtons });
P.parts.buttons = '0.1.0';
})();
