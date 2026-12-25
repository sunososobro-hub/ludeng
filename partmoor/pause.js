/* partmoor 0.3.0 pause | Apache-2.0 | https://github.com/sunososobro-hub/partmoor | built from src/, do not edit */
(() => {
'use strict';
/* One place that knows whether the game is paused, and why. Several reasons can hold it at once (menu + tab hidden).
 * Hiding the tab pauses and suspends the sound. Coming back stays paused until your own tap calls resume(),
 * because phones only let sound start again from a tap. */

/**
 * @param {object} opts
 *   audio() -> AudioContext or null, looked up late because games create it on the first tap
 *   onChange(paused, reasons)
 *   whenHidden() -> false to keep running while hidden (an online match, for example)
 *   autoResume: true to continue by itself when the tab comes back
 */
function createPause(opts = {}) {
  const doc = opts.document || document, reasons = new Set();
  let was = false;
  function sound(on) {
    try {
      const a = opts.audio?.();
      if (!a || a.state === 'closed') return;
      // iOS also reports "interrupted" (a phone call), so do not test for "suspended" only
      if (on ? a.state !== 'running' : a.state === 'running') (on ? a.resume() : a.suspend())?.catch?.(() => {});
    } catch { /* sound must never stop the game */ }
  }
  function apply() {
    const now = reasons.size > 0;
    if (now === was) return;
    was = now; sound(!now); opts.onChange?.(now, [...reasons]);
  }
  const vis = () => {
    if (doc.hidden) { if (opts.whenHidden?.() !== false) { reasons.add('hidden'); apply(); } }
    else if (opts.autoResume) { reasons.delete('hidden'); apply(); }
  };
  doc.addEventListener('visibilitychange', vis);
  return {
    get paused() { return was; },
    get reasons() { return [...reasons]; },
    add(why) { reasons.add(why); apply(); },
    remove(why) { reasons.delete(why); apply(); },
    /** Call from a tap or key press: clears every reason and wakes the sound. */
    resume() { reasons.clear(); apply(); sound(true); },
    destroy() { doc.removeEventListener('visibilitychange', vis); },
  };
}

/** Seconds since the last frame, capped, so a pause or a hitch never becomes one giant step. */
function createClock(maxStep = 0.05) {
  let last = null;
  return {
    tick(ms) { const dt = last === null ? 0 : Math.min(maxStep, Math.max(0, (ms - last) / 1000)); last = ms; return dt; },
    reset() { last = null; },
  };
}

const P = globalThis.Partmoor ??= { parts: {} };
Object.assign(P, { createPause, createClock });
P.parts.pause = '0.3.0';
})();
