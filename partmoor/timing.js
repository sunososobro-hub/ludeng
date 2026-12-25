/* partmoor 0.5.0 timing | Apache-2.0 | https://github.com/sunososobro-hub/partmoor | built from src/, do not edit */
(() => {
'use strict';
/* Finds out why a game stutters on somebody else's phone. Counts every frame, remembers the slowest ones with what the game was doing then,
 * and turns it into a text the player can copy with one tap (`share` has copyText). Costs next to nothing, so it can stay on for everyone.
 * Nothing is sent anywhere, and the page's address is left out: it may hold a room code. */

const TIMING_DEFAULTS = {
  keep: 300,         // seconds remembered
  slow: 50,          // a frame longer than this many milliseconds is a hitch
  worst: 20,         // how many of the slowest are listed
  away: 1000,        // longer than this is a hidden tab, not a hitch
  row: 10,           // seconds in one line of the history
};

/**
 * @param {object} opts  TIMING_DEFAULTS, plus
 *   title      first line of the text
 *   renderer   a three.js renderer, to see draw calls and triangles (of the last pass, for games that draw in several), and shaders or pictures that were made in the middle of the game
 *   label()    what is going on, a word or two: 'level 2', 'menu'
 *   extra()    more lines for the top, for example the picture quality
 * @returns timing
 *   frame(ms)          first thing in every frame, with the browser's timestamp. Call it with null while paused
 *   part(name, work)   runs work() and counts its time under that name; returns what work returns
 *   stats()            {frames, fps, longest, hitches, parts: {name: ms per frame}, code (ms per frame inside parts), calls, triangles}
 *   text()             the report, in Traditional Chinese
 *   reset()
 */
function createTiming(opts = {}) {
  const o = { ...TIMING_DEFAULTS, ...opts }, clock = o.now || (() => performance.now()), info = o.renderer?.info;
  let last, begun, seconds, hitches, cur, bucket, depth = 0;
  const reset = () => { last = null; begun = null; seconds = []; hitches = []; cur = null; bucket = null; };
  const counts = () => (info ? { shaders: info.programs?.length || 0, textures: info.memory.textures } : { shaders: 0, textures: 0 });
  const newBucket = at => ({ at, frames: 0, ms: 0, longest: 0, hitches: 0, parts: {}, calls: 0, triangles: 0, label: '' });
  const label = () => { try { return String(o.label?.() ?? ''); } catch { return ''; } };
  reset();

  function frame(ms) {
    if (ms === null || ms === undefined) { last = null; cur = null; return; }
    const gap = last === null ? 0 : ms - last; last = ms; if (begun === null) begun = ms;
    const at = Math.floor((ms - begun) / 1000), was = cur, now = counts();
    if (was && gap > 0 && gap <= o.away) {                       // the time since the last call belongs to the frame that began then
      if (!bucket || bucket.at !== was.at) { bucket = newBucket(was.at); seconds.push(bucket); while (seconds.length && seconds[0].at <= was.at - o.keep) seconds.shift(); }
      bucket.frames++; bucket.ms += gap; bucket.longest = Math.max(bucket.longest, gap); bucket.label = was.label;
      for (const k in was.parts) bucket.parts[k] = (bucket.parts[k] || 0) + was.parts[k];
      if (info) { bucket.calls += info.render.calls; bucket.triangles += info.render.triangles; }
      if (gap > o.slow) {
        bucket.hitches++; hitches.push({ at: was.time, ms: gap, label: was.label, parts: was.parts, shaders: Math.max(0, now.shaders - was.shaders), textures: Math.max(0, now.textures - was.textures) });
        if (hitches.length > o.worst * 2) hitches = hitches.sort((a, b) => b.ms - a.ms).slice(0, o.worst);
      }
    }
    cur = { at, time: (ms - begun) / 1000, label: label(), parts: {}, ...now };
  }
  function sum(rows) {
    const s = { frames: 0, ms: 0, longest: 0, hitches: 0, parts: {}, calls: 0, triangles: 0 };
    for (const r of rows) { for (const k of ['frames', 'ms', 'hitches', 'calls', 'triangles']) s[k] += r[k]; s.longest = Math.max(s.longest, r.longest); for (const k in r.parts) s.parts[k] = (s.parts[k] || 0) + r.parts[k]; }
    const n = s.frames || 1; for (const k in s.parts) s.parts[k] /= n;
    return { frames: s.frames, fps: s.ms ? 1000 * s.frames / s.ms : 0, longest: s.longest, hitches: s.hitches, parts: s.parts, code: Object.values(s.parts).reduce((a, b) => a + b, 0), calls: s.calls / n, triangles: s.triangles / n };
  }
  const one = x => x.toFixed(1), names = p => Object.entries(p).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${one(v)}`).join('、');
  const say = s => `${Math.round(s.fps)} fps｜最慢 ${Math.round(s.longest)} ms｜卡 ${s.hitches} 次${s.code ? `｜程式 ${one(s.code)} ms（${names(s.parts)}）` : ''}${info ? `｜繪圖 ${Math.round(s.calls)} 次、${Math.round(s.triangles / 1000)}k 面` : ''}`;
  function card() { try { const g = o.renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; } catch { return ''; } }

  return {
    frame, reset,
    part(name, work) {
      const f = cur; if (!f || depth) return work();             // a part inside a part is already counted
      const t = clock(); depth++; try { return work(); } finally { depth--; f.parts[name] = (f.parts[name] || 0) + clock() - t; }
    },
    stats: () => sum(seconds),
    get hitches() { return [...hitches].sort((a, b) => b.ms - a.ms).slice(0, o.worst); },
    text() {
      const out = [`=== ${o.title || '遊戲'} 效能紀錄 ===`], n = globalThis.navigator, w = globalThis, gpu = card();
      if (n) out.push(`瀏覽器：${n.userAgent}`, `畫面 ${w.innerWidth}x${w.innerHeight}，倍率 ${w.devicePixelRatio}${o.renderer?.getPixelRatio ? `，實際 ${+o.renderer.getPixelRatio().toFixed(2)}` : ''}｜核心 ${n.hardwareConcurrency || '?'}${n.deviceMemory ? `｜記憶體 ${n.deviceMemory} GB` : ''}`);
      if (gpu) out.push(`顯卡：${gpu}`); try { const e = o.extra?.(); if (e) out.push(String(e)); } catch { /* the report matters more */ }
      if (!seconds.length) return out.concat('還沒有資料，玩幾秒再複製。').join('\n');
      out.push('', `【總結】${seconds.length} 秒：${say(sum(seconds))}`);
      const labels = [...new Set(seconds.map(s => s.label))]; if (labels.length > 1) for (const l of labels) { const r = seconds.filter(s => s.label === l); out.push(`${l || '（沒寫）'}　${r.length} 秒：${say(sum(r))}`); }
      const bad = this.hitches; if (bad.length) out.push('', `【最慢的 ${bad.length} 次】第幾秒｜毫秒｜在做什麼｜程式｜新著色器｜新貼圖`, ...bad.map(h => `${one(h.at)}｜${Math.round(h.ms)}｜${h.label || '-'}｜${names(h.parts) || '-'}｜${h.shaders}｜${h.textures}`));
      out.push('', `【每 ${o.row} 秒】`); for (let i = 0; i < seconds.length; i += o.row) { const r = seconds.slice(i, i + o.row); out.push(`第 ${r[0].at} 秒：${say(sum(r))}`); }
      return out.join('\n');
    },
  };
}

const P = globalThis.Partmoor ??= { parts: {} };
Object.assign(P, { TIMING_DEFAULTS, createTiming });
P.parts.timing = '0.5.0';
})();
