/* partmoor 0.5.0 config | Apache-2.0 | https://github.com/sunososobro-hub/partmoor | built from src/, do not edit */
(() => {
'use strict';
/* Numbers you want to change without a new deploy. Reads one or more JSON files, later files win key by key, keeps only the keys the
 * game lists, and clamps them, so a typo in a file can never break a game. Files look like {"mobile": {...}, "desktop": {...}}. */

/** Keep listed, finite numbers and clamp them. limits: {name: [min, max]} */
function cleanNumbers(raw, limits) {
  const out = {};
  if (raw && typeof raw === 'object') for (const k of Object.keys(limits)) if (Object.hasOwn(raw, k) && typeof raw[k] === 'number' && Number.isFinite(raw[k])) out[k] = Math.max(limits[k][0], Math.min(limits[k][1], raw[k]));
  return out;
}

/**
 * @param {object} o  files: URLs, weakest first (null entries are skipped); section: 'mobile' | 'desktop'; limits; timeoutMs
 * @returns {Promise<object>} the merged numbers; {} when nothing could be read. Never rejects.
 */
async function loadConfig({ files, section, limits, timeoutMs = 20000 }) {
  const read = async url => {
    let t = 0;
    try { const stop = new AbortController(); t = setTimeout(() => stop.abort(), timeoutMs); const r = await fetch(url, { signal: stop.signal, cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); return await r.json(); }
    catch (e) { console.warn(`config ${url}: ${e.message}`); return null; } finally { clearTimeout(t); }
  };
  const all = await Promise.all(files.filter(Boolean).map(read));
  return Object.assign({}, ...all.map(f => cleanNumbers(f?.[section], limits)));
}

const P = globalThis.Partmoor ??= { parts: {} };
Object.assign(P, { cleanNumbers, loadConfig });
P.parts.config = '0.5.0';
})();
