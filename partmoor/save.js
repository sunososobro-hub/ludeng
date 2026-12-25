/* partmoor 0.5.0 save | Apache-2.0 | https://github.com/sunososobro-hub/partmoor | built from src/, do not edit */
(() => {
'use strict';
/* Remembers things on this device: settings, best times, how far the player got. Never throws. Where the browser blocks storage (private
 * windows, some in-app browsers) or it is full, values last until the page is closed.
 * Old saves survive the move to this part: a plain word written by hand-made code is read back as it is. */

/**
 * @param {string} game  goes in front of every key as "game-key", so games on one address do not mix
 * @param {object} opts  storage: something like localStorage, or null for "this page only"
 * @returns save
 *   get(key, fallback)   what was saved; the fallback when there is nothing, or when it is another kind of thing (a list where a number belongs)
 *   set(key, value)      anything JSON can hold -> true when it will still be there next time
 *   update(key, change, fallback)   set(key, change(get(key, fallback))) and returns the new value
 *   remove(key) / clear()           clear() only takes this game's keys
 *   id()                 32 letters and digits that stand for this device: same every time, says nothing about the player
 *   lasting              false when values will be gone after this visit
 */
function createSave(game, { storage } = {}) {
  if (!game) throw new Error('createSave needs the name of the game');
  const box = storage !== undefined ? storage : (() => { try { return globalThis.localStorage || null; } catch { return null; } })();
  const full = k => `${game}-${k}`, kept = new Map();            // kept: what the browser refused to store
  const kind = v => (Array.isArray(v) ? 'list' : typeof v);
  const read = k => { if (kept.has(k)) return kept.get(k); try { return box ? box.getItem(full(k)) : null; } catch { return null; } };
  const save = {
    get(key, fallback) {
      const text = read(key); if (text === null || text === undefined) return fallback;
      let v; try { v = JSON.parse(text); } catch { v = text; }
      if (fallback === undefined || fallback === null) return v;
      if (kind(v) === kind(fallback) && v !== null) return v;
      if (typeof fallback === 'string' && typeof v !== 'object') return text;           // a player called "123"
      if (typeof fallback === 'boolean' && (v === 1 || v === 0)) return v === 1;        // older code writes '1' and '0'
      return fallback;
    },
    set(key, value) {
      const text = JSON.stringify(value); if (text === undefined) { save.remove(key); return true; }
      try { if (box) { box.setItem(full(key), text); kept.delete(key); return true; } } catch { /* full or blocked */ }
      kept.set(key, text); return false;
    },
    update(key, change, fallback) { const v = change(save.get(key, fallback)); save.set(key, v); return v; },
    remove(key) { kept.delete(key); try { box?.removeItem(full(key)); } catch { /* blocked */ } },
    clear() {
      kept.clear();
      try { const all = []; for (let i = 0; i < box.length; i++) all.push(box.key(i)); for (const k of all) if (k.startsWith(game + '-')) box.removeItem(k); } catch { /* blocked */ }
    },
    id() {
      const old = save.get('id', ''); if (/^[0-9a-f]{32}$/.test(old)) return old;
      const v = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); save.set('id', v); return v;
    },
    get lasting() { if (!box) return false; try { box.setItem(full('?'), '1'); box.removeItem(full('?')); return true; } catch { return false; } },
  };
  return save;
}

const P = globalThis.Partmoor ??= { parts: {} };
Object.assign(P, { createSave });
P.parts.save = '0.5.0';
})();
