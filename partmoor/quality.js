/* partmoor 0.3.0 quality | Apache-2.0 | https://github.com/sunososobro-hub/partmoor | built from src/, do not edit */
(() => {
'use strict';
/* Watches the frame rate and decides when to use a lighter or a richer picture. It never touches the picture:
 * your apply(level) does. Level 0 is the best, maxLevel the lightest. Call tick(ms) once per drawn frame. */

const QUALITY_DEFAULTS = {
  maxLevel: 2,
  start: 0,
  lowFps: 40, highFps: 55,   // the gap keeps it from flipping back and forth
  windowMs: 1000,            // one frame rate sample
  warmupMs: 4000,            // ignored at the start: shaders compile, models arrive
  settleMs: 3000,            // ignored after each change, for the same reason
  downAfter: 3,              // slow samples in a row before going lighter
  upAfter: 20,               // fast samples in a row before going richer
  upFailMs: 60000,           // slow again this soon after going richer = that was a mistake
  upAfterMax: 320,           // each mistake doubles the wait, up to this
  gapMs: 1000,               // a longer hole between frames is a hidden tab, not a slow device
  capFps: 30, capTolerance: 2,   // see "capped" below
  storageKey: null,          // remember the level under this name; null = do not remember
  keepMs: 12 * 3600e3,       // then forget it, so one bad evening does not mean an ugly game forever
};

/**
 * @param {object} opts  QUALITY_DEFAULTS plus apply(level, why); why = start | saved | slow | fast | capped | forced
 */
function createQuality(opts = {}) {
  const o = { ...QUALITY_DEFAULTS, ...opts }, now = o.now || Date.now;
  const store = o.storage !== undefined ? o.storage : (() => { try { return globalThis.localStorage; } catch { return null; } })();
  const clamp = v => Math.max(0, Math.min(o.maxLevel, Math.round(v) || 0));
  let level = clamp(o.start), auto = true, fps = 0, last = null, t0 = 0, frames = 0, skipUntil = null;
  let low = 0, high = 0, upWait = o.upAfter, raisedAt = -Infinity, before = null, capped = false;

  function read() {
    if (!o.storageKey || !store) return null;
    try { const s = JSON.parse(store.getItem(o.storageKey)), age = now() - s.at; return Number.isInteger(s.level) && age >= 0 && age < o.keepMs ? clamp(s.level) : null; } catch { return null; }
  }
  function save() { if (o.storageKey && store) try { store.setItem(o.storageKey, JSON.stringify({ level, at: now() })); } catch { /* full or blocked */ } }
  function forget() { if (o.storageKey && store) try { store.removeItem(o.storageKey); } catch { /* blocked */ } }
  function change(v, why, t) {
    level = clamp(v); low = high = 0; frames = 0; t0 = t; skipUntil = t + o.settleMs;
    if (why === 'slow' || why === 'fast') save();
    o.apply?.(level, why);
  }
  function sample(t) {
    if (fps < o.lowFps) {
      high = 0;
      if (capped || ++low < o.downAfter) return;
      if (level < o.maxLevel) {
        if (before === null) before = level;
        if (t - raisedAt < o.upFailMs) upWait = Math.min(o.upAfterMax, upWait * 2);
        change(level + 1, 'slow', t);
      } else if (before !== null && Math.abs(fps - o.capFps) <= o.capTolerance) {
        // capped: exactly 30 even on the lightest picture means the phone itself is limiting (low power mode).
        // Looking worse buys nothing, so go back to where it started and stop trying.
        capped = true; const back = before; before = null; forget(); change(back, 'capped', t);
      }
    } else {
      low = 0; before = null; capped = false;
      if (fps < o.highFps) { high = 0; return; }
      if (++high >= upWait && level > 0) { raisedAt = t; change(level - 1, 'fast', t); }
    }
  }

  const saved = read();
  if (saved !== null) level = saved;
  o.apply?.(level, saved !== null ? 'saved' : 'start');
  return {
    get level() { return level; },
    get fps() { return fps; },
    get auto() { return auto; },
    get capped() { return capped; },
    tick(ms) {
      if (skipUntil === null) skipUntil = ms + o.warmupMs;
      if (last === null || ms - last > o.gapMs || ms < last) { last = t0 = ms; frames = 0; return; }
      last = ms; frames++;
      if (ms - t0 < o.windowMs) return;
      fps = frames * 1000 / (ms - t0); frames = 0; t0 = ms;
      if (auto && ms >= skipUntil) sample(ms);
    },
    /** The player picked a level: use it and stop deciding. */
    force(v) { auto = false; level = clamp(v); low = high = 0; o.apply?.(level, 'forced'); },
    /** Back to deciding by itself. */
    resumeAuto() { auto = true; low = high = 0; before = null; capped = false; skipUntil = last === null ? null : last + o.settleMs; },
  };
}

const P = globalThis.Partmoor ??= { parts: {} };
Object.assign(P, { QUALITY_DEFAULTS, createQuality });
P.parts.quality = '0.3.0';
})();
