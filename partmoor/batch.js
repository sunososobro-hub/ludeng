/* partmoor 0.4.0 batch | Apache-2.0 | https://github.com/sunososobro-hub/partmoor | built from src/, do not edit */
(() => {
'use strict';
/* Hundreds of walls, chairs and lamps without hundreds of draw calls: put every copy down first, then all copies of one thing are drawn
 * together (three.js InstancedMesh). Each copy has its own colour, meant for light that was worked out beforehand (see `indoor`).
 * A copy can still be tilted or hidden later. Draw simple boxes first and call build() again when the real model has arrived. */

/**
 * @param {object} THREE  the game's own three.js
 * @param {object} o
 *   light(item) -> [r, g, b]   brightness of one copy; leave it out for plain white
 * @returns batch
 */
function createBatch(THREE, o = {}) {
  const items = [], sets = new Map(), parents = [], M = new THREE.Matrix4(), T = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), col = new THREE.Color();
  const matrix = i => M.compose(A.set(i.x, i.y, i.z), Q.setFromAxisAngle(UP, i.turn), B.set(...i.scale));
  return {
    items,
    /** Put one copy down. `parent` is the group it lives in, so a game can hide a whole floor. Returns its number for set(). */
    add(name, { parent, x = 0, y = 0, z = 0, turn = 0, scale = [1, 1, 1], ...rest }) {
      let p = parents.indexOf(parent); if (p < 0) p = parents.push(parent) - 1;
      const key = p + '|' + name; if (!sets.has(key)) sets.set(key, { name, parent, list: [], meshes: [] });
      const s = sets.get(key), item = { ...rest, name, x, y, z, turn, scale, set: s, at: s.list.length, look: '' };
      s.list.push(item); return items.push(item) - 1;
    },
    names: () => [...new Set(items.map(i => i.name))],
    /** Draw every copy of `name` with these parts [{geometry, material}]. Calling it again replaces what was there. */
    build(name, parts) {
      for (const s of sets.values()) {
        if (s.name !== name) continue;
        for (const m of s.meshes) { s.parent.remove(m); m.dispose?.(); }
        s.meshes = parts.map(({ geometry, material }) => {
          const m = new THREE.InstancedMesh(geometry, material, s.list.length);
          s.list.forEach((i, n) => { m.setMatrixAt(n, matrix(i)); m.setColorAt(n, col.setRGB(...(o.light?.(i) || [1, 1, 1]))); i.look = ''; });
          m.frustumCulled = false;   // three.js would test only the first copy's place and drop them all
          s.parent.add(m); return m;
        });
      }
    },
    /** Tilt (radians, sideways) or hide one copy. Free to call every frame: nothing is sent when nothing changed. */
    set(id, { tilt = 0, hidden = false } = {}) {
      const i = items[id]; if (!i) return;
      const look = hidden ? 'x' : tilt ? tilt.toFixed(4) : ''; if (look === i.look) return;
      i.look = look; matrix(i); if (hidden) M.scale(B.set(0, 0, 0)); else if (tilt) M.multiply(T.makeRotationZ(tilt));
      for (const m of i.set.meshes) { m.setMatrixAt(i.at, M); m.instanceMatrix.needsUpdate = true; }
    },
  };
}

const P = globalThis.Partmoor ??= { parts: {} };
Object.assign(P, { createBatch });
P.parts.batch = '0.4.0';
})();
