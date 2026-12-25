/* partmoor 0.5.0 warmup | Apache-2.0 | https://github.com/sunososobro-hub/partmoor | built from src/, do not edit */
(() => {
'use strict';
/* Gets the graphics card ready while the loading screen is still up. A model that has arrived is not ready: its pictures are sent and its
 * shaders are built the first time it is drawn, and in the middle of a game that is a hitch of 100 to 200 ms.
 * This sends every picture, then really draws one example of each kind of thing into a single pixel, hidden and far away things included.
 * It works in small slices, so the loading bar keeps moving. three.js comes from the game (r128 and later). */

/**
 * @param THREE
 * @param {object} opts
 *   renderer, scene, camera
 *   draw(scene, camera)   when the game draws in its own way (effects drawn afterwards need other shaders). Default: renderer.render
 *   budget                milliseconds of work before the screen gets a turn
 * @returns warmup
 *   run({onProgress(0..1)})   -> {textures, kinds, failed}. Call it when everything is in the scene, before loading.done(). Later models: call
 *                                it again, only what is new is done
 *   reset()                   call it before run() after changing the picture quality, the shadows or the number of lights: these need new shaders
 */
function createWarmup(THREE, { renderer, scene, camera, draw, budget = 12, rest } = {}) {
  let sent = new WeakSet(), drawn = new Set();
  const turn = rest || (() => new Promise(ok => { let done = false; const go = () => { if (!done) { done = true; ok(); } }; requestAnimationFrame(go); setTimeout(go, 100); }));   // a hidden tab gets no frames
  const list = m => (Array.isArray(m) ? m : [m]).filter(Boolean), now = () => performance.now();
  // two things of one kind share a shader
  const kind = (o, m) => [m.uuid, m.version, o.isInstancedMesh ? 'i' : '', o.instanceColor ? 'c' : '', o.isSkinnedMesh ? 's' + (o.skeleton?.bones.length || 0) : '', o.receiveShadow ? 'r' : '', o.castShadow ? 'w' : '',
    o.type, Object.keys(o.geometry?.attributes || {}).sort().join(), Object.keys(o.geometry?.morphAttributes || {}).join()].join('|');
  const ready = t => { const i = t.image; return !!i && !t.isRenderTargetTexture && !t.isVideoTexture && (i.width > 0 || i.data || Array.isArray(i) || Array.isArray(t.mipmaps) && t.mipmaps.length > 0) && i.complete !== false; };

  function look() {
    const textures = new Set(), examples = [], seen = new Set();
    scene.traverse(o => {
      if (!o.material || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
      let fresh = false;
      for (const m of list(o.material)) {
        for (const v of [...Object.values(m), ...Object.values(m.uniforms || {}).map(u => u?.value)]) if (v?.isTexture && !sent.has(v) && ready(v)) textures.add(v);
        const k = kind(o, m); if (!drawn.has(k) && !seen.has(k)) { seen.add(k); fresh = true; }
      }
      if (fresh) examples.push(o);
    });
    return { textures: [...textures], examples };
  }

  /** Draws just this one, whatever hides it, and puts everything back. Lamps stay as they are: their number is part of every shader. */
  function example(one) {
    const undo = [], put = (o, k, v) => { const old = o[k]; if (old !== v) { undo.push(() => { o[k] = old; }); o[k] = v; } };
    const lit = new Set(); scene.traverseVisible(o => { if (o.isLight) lit.add(o); });
    scene.traverse(o => { if (o.isLight) { if (!lit.has(o)) put(o, 'visible', false); } else if (o !== one && (o.isMesh || o.isPoints || o.isLine || o.isSprite)) put(o.layers, 'mask', 0); });
    for (let p = one; p; p = p.parent) if (!p.isLight || lit.has(p)) put(p, 'visible', true);
    put(one, 'frustumCulled', false); put(one.layers, 'mask', camera.layers.mask); if (one.isInstancedMesh && !one.count) put(one, 'count', 1);
    for (const m of list(one.material)) put(m, 'visible', true);
    const view = renderer.getViewport(new THREE.Vector4()), cut = renderer.getScissor(new THREE.Vector4()), test = renderer.getScissorTest();
    try { renderer.setViewport(0, 0, 1, 1); renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true); draw ? draw(scene, camera) : renderer.render(scene, camera); }
    finally { renderer.setViewport(view); renderer.setScissor(cut); renderer.setScissorTest(test); for (const f of undo.reverse()) f(); }
  }

  return {
    async run({ onProgress } = {}) {
      const { textures, examples } = look(), all = textures.length + examples.length, out = { textures: 0, kinds: 0, failed: 0 }; let n = 0, t = now();
      const slice = async () => { n++; if (now() - t >= budget) { onProgress?.(n / all); await turn(); t = now(); } };
      for (const x of textures) { try { renderer.initTexture(x); sent.add(x); out.textures++; } catch (e) { out.failed++; console.warn('warmup: a picture was skipped', e); } await slice(); }
      for (const o of examples) {
        if (o.parent) try { example(o); for (const m of list(o.material)) drawn.add(kind(o, m)); out.kinds++; } catch (e) { out.failed++; console.warn(`warmup: "${o.name || o.type}" was skipped`, e); }   // no parent: taken out while we waited
        await slice();
      }
      if (renderer.shadowMap) renderer.shadowMap.needsUpdate = true;   // a shadow drawn once and kept would hold only the last example
      onProgress?.(1); return out;
    },
    reset() { drawn = new Set(); },
  };
}

const P = globalThis.Partmoor ??= { parts: {} };
Object.assign(P, { createWarmup });
P.parts.warmup = '0.5.0';
})();
