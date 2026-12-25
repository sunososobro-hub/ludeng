/* partmoor 0.5.0 share | Apache-2.0 | https://github.com/sunososobro-hub/partmoor | built from src/, do not edit */
(() => {
'use strict';
/* "Send this to a friend" and "copy this", in every browser. A phone opens its own share sheet, a computer copies.
 * Call both straight from a tap or click, without waiting for anything first: browsers refuse otherwise. */

/** Puts text on the clipboard -> true when it is there. */
async function copyText(text) {
  try { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; } } catch { /* not allowed here: the old way */ }
  const back = document.activeElement, t = document.createElement('textarea'); t.value = text; t.readOnly = true;
  t.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px';     // 16px: an iPhone zooms in on anything smaller
  document.body.append(t); let ok = false;
  try { t.select(); t.setSelectionRange(0, text.length); ok = document.execCommand('copy'); } catch { /* neither way */ }
  t.remove(); back?.focus?.({ preventScroll: true }); return ok;
}

/**
 * @param {object} what  {title, text, url, files}   files = [File], a picture for example; left out where the phone cannot send them
 * @param {object} opts  sheet: true or false to decide yourself; otherwise the share sheet opens on touch devices only
 * @returns 'shared', 'copied', 'closed' (the player changed his mind: say nothing), or 'failed' (show the text so it can be copied by hand)
 */
async function shareIt({ title, text, url, files } = {}, { sheet } = {}) {
  const has = typeof navigator.share === 'function', use = has && (sheet ?? matchMedia('(pointer: coarse)').matches);
  if (use) {
    const data = {}; if (title) data.title = title; if (text) data.text = text; if (url) data.url = url;
    if (files?.length) try { if (navigator.canShare?.({ files })) data.files = files; } catch { /* no files then */ }
    try { await navigator.share(data); return 'shared'; } catch (e) { if (e?.name === 'AbortError') return 'closed'; }
  }
  return await copyText([text, url].filter(Boolean).join('\n') || title || '') ? 'copied' : 'failed';
}

const P = globalThis.Partmoor ??= { parts: {} };
Object.assign(P, { copyText, shareIt });
P.parts.share = '0.5.0';
})();
