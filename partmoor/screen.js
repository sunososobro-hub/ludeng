/* partmoor 0.5.0 screen | Apache-2.0 | https://github.com/sunososobro-hub/partmoor | built from src/, do not edit */
(() => {
'use strict';
/* Computer or phone, upright or sideways: one place that knows, and tells the game when it changes.
 * Also the camera angle that suits the shape of the screen: the same degrees up and down show a wide view sideways and a keyhole upright. */

/** Degrees for a camera's up-and-down angle, so that about `across` degrees stay visible from left to right.
 *  An upright phone hits `max` (more would look like a fisheye), a wide screen hits `min`.
 *  @param {number} aspect  width / height of the picture */
function fitFov(aspect, { across = 75, min = 60, max = 80 } = {}) {
  const deg = 2 * Math.atan(Math.tan(across * Math.PI / 360) / aspect) * 180 / Math.PI;
  return Math.max(min, Math.min(max, deg));
}

/**
 * @param {object} opts
 *   onChange(now, before)  the size, the way it is held, or finger/mouse changed. Both have {width, height, aspect, pixelRatio, touch, upright, kind}
 *   settleMs   some phones report the old size right after a turn: look again after each of these
 * kind is 'computer', 'upright' or 'sideways'. A computer window can be tall too: then kind stays 'computer' and upright is true.
 */
function createScreen({ onChange, settleMs = [120, 400] } = {}) {
  const off = [], on = (t, k, f, a) => { t.addEventListener(k, f, a); off.push(() => t.removeEventListener(k, f, a)); };
  const coarse = matchMedia('(pointer:coarse)');
  let fingers = false, now = null, timers = [];
  function read() {
    const width = innerWidth, height = innerHeight, touch = fingers || coarse.matches, box = document.activeElement;
    let upright = height > width;
    // the on-screen keyboard eats half the height: that is not a turn
    if (now && touch && width === now.width && box && (box.isContentEditable || /^(INPUT|TEXTAREA)$/.test(box.tagName))) upright = now.upright;
    return { width, height, aspect: width / Math.max(1, height), pixelRatio: devicePixelRatio, touch, upright, kind: !touch ? 'computer' : upright ? 'upright' : 'sideways' };
  }
  function look() {
    const next = read(), before = now;
    if (Object.keys(next).every(k => next[k] === before[k])) return;
    now = next; onChange?.(now, before);
  }
  function turned() { look(); timers.forEach(clearTimeout); timers = settleMs.map(ms => setTimeout(look, ms)); }
  now = read();
  on(window, 'resize', turned); on(window, 'orientationchange', turned);
  // a laptop with a touch screen says "mouse" until somebody uses a finger
  on(window, 'pointerdown', e => { if (!fingers && (e.pointerType === 'touch' || e.pointerType === 'pen')) { fingers = true; look(); } }, { capture: true, passive: true });
  return {
    get width() { return now.width; }, get height() { return now.height; }, get aspect() { return now.aspect; }, get pixelRatio() { return now.pixelRatio; },
    get touch() { return now.touch; }, get upright() { return now.upright; }, get kind() { return now.kind; },
    /** Camera angle for the whole screen: camera.fov = screen.fov({ across: 75 }). Options as in fitFov. */
    fov: opts => fitFov(now.aspect, opts),
    destroy() { off.forEach(f => f()); timers.forEach(clearTimeout); },
  };
}

const P = globalThis.Partmoor ??= { parts: {} };
Object.assign(P, { fitFov, createScreen });
P.parts.screen = '0.5.0';
})();
