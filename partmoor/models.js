/* partmoor 0.5.0 models | Apache-2.0 | https://github.com/sunososobro-hub/partmoor | built from src/, do not edit */
(() => {
'use strict';
/* Models from the owner's model library (meshmoor), downloaded from Cloudflare R2. The library decides which version a game uses:
 * v/<game>/version.json names a commit, r/<commit>.json lists its files, o/<hash> holds them. So a new model needs no new release
 * of the game, and an unchanged file is never downloaded twice. If the store cannot be reached, open() rejects and the game keeps
 * whatever simple shapes it started with: draw those first, swap each one when its model arrives.
 * Needs three.js and its GLTFLoader from the game; nothing is imported here. */

/** Path inside the library -> address of the stored file. Anything that is not a library address, or not in the list, stays as it is. */
function storedUrl(url, base, ref, files) {
  const home = base + ref + '/';
  if (!url.startsWith(home)) return url;
  const path = [];   // a model asks for "../tex/a.jpg"; the list has plain paths
  for (const s of decodeURIComponent(url.slice(home.length).split(/[?#]/)[0]).split('/')) if (s === '..') path.pop(); else if (s && s !== '.') path.push(s);
  const f = files[path.join('/')];
  return f ? base + 'o/' + f : url;
}

/** Run async jobs a few at a time. A failed job is reported and skipped: one missing chair must not empty the room. */
async function runJobs(jobs, { atOnce = 6, onError = e => console.warn('partmoor models:', e), onDone } = {}) {
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: Math.min(atOnce, jobs.length) }, async () => {
    while (next < jobs.length) { const j = jobs[next++]; try { await j(); } catch (e) { onError(e); } onDone?.(++done, jobs.length); }
  }));
}

/**
 * @param {object} THREE  the game's own three.js, with THREE.GLTFLoader
 * @param {object} o
 *   game       name in the library's games/ folder
 *   folder     only look for models here, for example 'styles/modern-realistic/'
 *   newest     true on a test site: the newest commit instead of the released one
 *   timeoutMs  for the two small lists
 *   onMaterial(material)  called once for each different material
 * @returns store: await store.open() first, then has(name), load(name), texture(path), parts(object)
 */
function createModelStore(THREE, o) {
  const base = o.base || 'https://models.jovenven.com/', folder = o.folder || '', manager = new THREE.LoadingManager(), materials = new Map(), byName = new Map();
  let ref = '', files = {}, gltf = null, pictures = null;
  const json = async u => { const r = await fetch(base + u, { signal: AbortSignal.timeout(o.timeoutMs || 12000) }); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); };
  manager.setURLModifier(u => storedUrl(u, base, ref, files));
  const at = path => base + ref + '/' + path;

  /** Models that use the same material (same name, same look) get one shared copy, so the graphics card switches less often. */
  function shared(m) {
    const k = [m.name || m.uuid, m.map ? m.map.name || 'map' : '', m.transparent, m.side].join('|');
    if (!materials.has(k)) { materials.set(k, m); o.onMaterial?.(m); }
    return materials.get(k);
  }
  return {
    get ref() { return ref; },
    async open() {
      const list = o.newest ? await json('v/main.json') : await json(`r/${(await json(`v/${o.game}/version.json`)).ref}.json`);
      ref = list.ref; files = list.files;
      for (const f in files) if (f.startsWith(folder) && f.endsWith('.glb')) byName.set(f.split('/').pop().slice(0, -4), f);
      if (!THREE.GLTFLoader) throw new Error('THREE.GLTFLoader is missing');
      gltf = new THREE.GLTFLoader(manager); pictures = new THREE.TextureLoader(manager); pictures.setCrossOrigin('anonymous');
      return this;
    },
    has: name => byName.has(name),
    /** Address of any file in the library by its full path, for example a sound: 'base/sfx/war_drum.mp3'. */
    url: path => storedUrl(at(path), base, ref, files),
    /** By file name without .glb, wherever it is filed: the library may move a model to another folder. Motions are in `.animations`. */
    load(name) { return byName.has(name) ? new Promise((ok, bad) => gltf.load(at(byName.get(name)), g => { if (g.animations) g.scene.animations = g.animations; ok(g.scene); }, undefined, () => bad(new Error('model: ' + name)))) : Promise.reject(new Error('no such model: ' + name)); },
    /** A picture by its path inside `folder`. */
    texture(path) { return new Promise((ok, bad) => pictures.load(at(folder + path), ok, undefined, () => bad(new Error('picture: ' + path)))); },
    shared,
    /** Flattens a loaded model to [{geometry, material}], ready for createBatch. */
    parts(root) {
      const out = []; root.updateMatrixWorld(true);
      root.traverse(q => { if (q.isMesh) { const geometry = q.geometry.clone().applyMatrix4(q.matrixWorld); if (geometry.attributes.color) q.material.vertexColors = true; out.push({ geometry, material: shared(q.material) }); } });
      return out;
    },
  };
}

const P = globalThis.Partmoor ??= { parts: {} };
Object.assign(P, { storedUrl, runJobs, createModelStore });
P.parts.models = '0.5.0';
})();
