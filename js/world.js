/* Valley, plants, rocks and trucks. Models come from meshmoor: R2 first, then the copies in models/. */
(function (G) {
  const L = G.Level, SHELF = 'styles/modern/realistic/';
  const FILES = { offroad_body: 'vehicles', offroad_cockpit: 'vehicles', offroad_wheel_mid: 'vehicles', offroad_roof_rack_mid: 'vehicles', pickup_body: 'vehicles', driver_man: 'characters', rescue_rope: 'props', radio_mobile_mid: 'props' };
  for (const n of ['slate_bank_far', 'tree_broadleaf_tall_far', 'tree_broadleaf_wide_far', 'slate_cliff_far', 'slate_boulder_mid', 'slate_slab_mid', 'slate_shard_mid', 'slate_cliff_mid', 'forest_slope_mid', 'driftwood_mid', 'tree_broadleaf_tall_mid', 'tree_broadleaf_wide_mid', 'shrub_broadleaf_mid', 'silvergrass_mid']) FILES[n] = 'nature';

  const DROWNED = Array.from({ length: 9 }, (_, i) => 'drowned_' + (i + 1)), LATER = ['pickup_body', 'driver_man', 'rescue_rope', ...DROWNED]; for (const n of DROWNED) FILES[n] = 'apparitions';

  /** game = this game's name in meshmoor's games/ folder; without one the newest models are used. */
  async function openModels(THREE, { game = null, base } = {}) {
    const store = Partmoor.createModelStore(THREE, { game, newest: !game, folder: SHELF, timeoutMs: 3500, base });
    let online = false; try { await store.open(); online = true; } catch (e) { console.info('models: using the built-in copies'); }
    const local = new THREE.GLTFLoader(), count = { r2: 0, local: 0 };
    return { count, async load(name) {
      if (online && store.has(name)) try { const m = await store.load(name); count.r2++; return m; } catch { /* use the built-in copy */ }
      const g = await local.loadAsync(`models/${SHELF}${FILES[name]}/${name}.glb`); count.local++; return g.scene; } };
  }
  /** Flattens a model for createBatch. The store's own parts() shares materials by name, and many of these are all called "Trim". */
  function parts(root) { const out = []; root.updateMatrixWorld(true); root.traverse(q => { if (q.isMesh) out.push({ geometry: q.geometry.clone().applyMatrix4(q.matrixWorld), material: q.material }); }); return out; }

  function ground(THREE, tex) {
    const g = new THREE.BufferGeometry(), n = L.NX * L.NZ, P = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3), I = new Uint32Array((L.NX - 1) * (L.NZ - 1) * 6);
    for (let j = 0, k = 0; j < L.NZ; j++) for (let i = 0; i < L.NX; i++, k++) {
      const x = L.X0 + i, z = L.Z0 + j, h = L.H[k]; P.set([x, h, z], k * 3); U.set([x / 3.2, z / 3.2], k * 2);
      const m = 1 + L.noise(x * .17, z * .17) * .16 + L.noise(x * .6, z * .6) * .1, wet = 1 - L.smooth(-.05, .32, h), green = L.smooth(1.2, 3.5, h + L.noise(x * .2, z * .2) * .8);
      const track = h > .05 && Math.abs(x) < 30 ? 1 - .22 * (1 - L.smooth(.25, .75, Math.abs(L.offWay(x, z) - .8))) : 1, s = m * track * L.mix(1, .5, wet);
      C.set([s * L.mix(.42, .16, green), s * L.mix(.475, .215, green), s * L.mix(.56, .115, green)], k * 3);
    }
    let q = 0; for (let j = 0; j < L.NZ - 1; j++) for (let i = 0; i < L.NX - 1; i++) { const a = j * L.NX + i, b = a + 1, c = a + L.NX, d = c + 1; I[q++] = a; I[q++] = c; I[q++] = b; I[q++] = b; I[q++] = c; I[q++] = d; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeVertexNormals();
    return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex.c, normalMap: tex.n, normalScale: new THREE.Vector2(1.3, 1.3), vertexColors: true, roughness: .72, metalness: 0 }));
  }

  /** Decides where every rock and plant stands. Returns the rocks big enough to stop a truck. */
  function plant(batch, zoneOf) {
    let seed = 11; const R = () => { seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 4294967296; }, rocks = [];
    const put = (name, x, z, y, k, turn = R() * 6.283, tint = 1) => batch.add(name, { parent: zoneOf(z), x, y, z, turn, scale: Array.isArray(k) ? k : [k, k, k], tint: Array.isArray(tint) ? tint : [tint, tint, tint] });
    const roomy = (x, z, r) => Math.abs(x) < 24 && L.KEEP_CLEAR.every(c => Math.hypot(c[0] - x, c[1] - z) > c[2]) && rocks.every(q => Math.hypot(q.x - x, q.z - z) > q.r + r + 5);   // a truck must fit between any two
    const clear = (x, z, m) => L.offWay(x, z) > m && L.DECOYS.every(l => L.offLine(x, z, l) > m - .8);
    for (let i = 0; i < 1500; i++) {                              // loose stones on the dry parts
      const x = (R() - .5) * 60, z = -25 + R() * 360, h = L.height(x, z); if (h < -.25 || h > 3 || !clear(x, z, 2) || Math.hypot(L.SAND[0] - x, L.SAND[1] - z) < L.SAND[2]) continue;
      const w = h < .2 ? .62 : .95; put(R() < .45 ? 'slate_slab_mid' : 'slate_shard_mid', x, z, h - .05, .7 + R() * 1.3, undefined, w * (.85 + R() * .3));
    }
    for (let i = 0; i < 330; i++) {                               // boulders: dry banks, and a few standing in deep water
      const x = (R() - .5) * 58, z = -20 + R() * 350, h = L.height(x, z); if (!clear(x, z, 5.2) || h > -.5 && h < 0 || h < -.6 && R() < .55) continue;
      const k = h < 0 ? 1.5 + R() * 1.3 : .7 + R() * R() * 2.2; if (k > .85 && !roomy(x, z, .55 * k)) continue; put('slate_boulder_mid', x, z, h - .12 * k, k, undefined, (h < .1 ? .6 : .95) * (.85 + R() * .3)); if (k > .85) rocks.push({ x, z, r: .55 * k });
    }
    for (let z = -20; z < 330; z += 5.2) for (const side of [-1, 1]) {   // stony patches along the water's edge
      const edge = L.riverX(z) + side * 12.6 * Math.sqrt(1 + L.riverSlope(z) ** 2), x = edge + (R() - .5) * 2, h = L.height(x, z); if (Math.abs(x) > 29 || h < -.1 || h > .8 || !clear(x, z, 5)) continue;
      put('slate_bank_far', x, z, h - .13, [1, .8, 1], Math.floor(R() * 4) * Math.PI / 2 + .3, .8);
    }
    for (let i = 0; i < 9; i++) { const z = 5 + i * 34 + R() * 12, x = (R() - .5) * 44, h = L.height(x, z); if (h > .2 && clear(x, z, 5.5) && roomy(x, z, .7)) { put('driftwood_mid', x, z, h - .05, .9 + R() * .6); rocks.push({ x, z, r: .7 }); } }
    for (const side of [-1, 1]) {
      for (let z = -40; z < 345; z += 12.5) { const near = Math.abs(L.riverX(z)) > 13 && Math.sign(L.riverX(z)) === side; if (near || R() < .22) put(near ? 'slate_cliff_mid' : 'slate_cliff_far', side * (36.5 + R() * 1.5), z, near ? -1.2 : .6, [1.05, .9 + R() * .35, .8], -side * Math.PI / 2 + (R() - .5) * .3, .85); }
      for (let i = 0; i < 6; i++) put('forest_slope_mid', side * (47 + R() * 3), -20 + i * 74, 1, [1, .9 + R() * .25, 1], -side * Math.PI / 2 + (R() - .5) * .16, .72);
      for (let i = 0; i < 105; i++) { const z = -35 + R() * 385, x = side * (33 + R() * 13), h = L.height(x, z), k = .75 + R() * .65; put((R() < .5 ? 'tree_broadleaf_tall' : 'tree_broadleaf_wide') + (Math.abs(x) > 37 ? '_far' : '_mid'), x, z, h - .15, k, undefined, .62 + R() * .3); }
      for (let i = 0; i < 230; i++) { const z = -30 + R() * 370, x = side * (27 + R() * 13), h = L.height(x, z); if (h < .55 || !clear(x, z, 4.5)) continue; if (R() < .5) put('shrub_broadleaf_mid', x, z, h - .1, .7 + R() * .8, undefined, .7 + R() * .3); else put('silvergrass_mid', x, z, h - .05, .8 + R() * .5, undefined, .75 + R() * .3); }
    }
    for (let i = 0; i < 200; i++) { const z = -15 + R() * 340, x = (R() - .5) * 54, h = L.height(x, z); if (h > .62 && clear(x, z, 4.2)) put('silvergrass_mid', x, z, h - .05, .6 + R() * .6, undefined, .75 + R() * .3); }
    for (const e of [[-52, 372, 2.75, 1.1], [48, 376, 3.6, 1.2], [4, 412, 3.2, .95], [0, -75, 0, 1]]) put('forest_slope_mid', e[0], e[1], 0, [1.35, e[3], 1], e[2], .72);
    for (let i = 0; i < 40; i++) { const x = (R() - .5) * 90, z = 335 + R() * 40; put(R() < .5 ? 'tree_broadleaf_tall_mid' : 'tree_broadleaf_wide_far', x, z, L.height(x, z) - .15, .8 + R() * .6, undefined, .62 + R() * .3); }
    return rocks;
  }

  const WHEELS = [[.8, 1.2], [-.8, 1.2], [.8, -1.15], [-.8, -1.15]];
  /** One truck. inside = the player's own: cockpit instead of cabin. */
  function truck(THREE, m, { paint, inside = false }) {
    const g = new THREE.Group(), body = m.offroad_body.clone(true), wheels = [], seen = new Map(); g.rotation.order = 'YXZ';
    body.traverse(q => { if (!q.isMesh) return; const n = q.material.name; if (!seen.has(n)) { const c = q.material.clone(); if (n === 'Paint') { c.color.set(paint).convertSRGBToLinear(); c.roughness = .42; } if (n === 'Taillight') { c.emissive.set('#ff1808'); c.emissiveIntensity = 1.3; } if (n === 'Headlight') { c.emissive.set('#fff1d0'); c.emissiveIntensity = .9; } seen.set(n, c); } q.material = seen.get(n); });
    g.add(body);
    for (const [x, z] of WHEELS) { const turn = new THREE.Group(), w = m.offroad_wheel_mid.clone(true); turn.position.set(x, .44, z); if (x < 0) w.rotation.y = Math.PI; const spin = new THREE.Group(); spin.add(w); turn.add(spin); g.add(turn); wheels.push({ turn, spin, front: z > 0 }); }
    const out = { group: g, body, wheels, tail: seen.get('Taillight') };
    if (inside) {
      for (const n of ['cabin', 'windshield']) { const q = body.getObjectByName(n); if (q) q.visible = false; }
      const c = m.offroad_cockpit; g.add(c); out.cockpit = c; out.outside = on => { c.visible = !on; for (const n of ['cabin', 'windshield']) { const q = body.getObjectByName(n); if (q) q.visible = on; } }; for (const n of ['wiper_l', 'wiper_r', 'steering_wheel', 'mirror', 'glass']) out[n] = c.getObjectByName(n);
      const r = m.radio_mobile_mid; r.position.set(-.02, 1.185, .36); r.rotation.y = Math.PI + .25; g.add(r); out.radio = r;
    } else { const k = m.offroad_roof_rack_mid; k.position.set(0, 1.846, -.68); g.add(k); }
    return out;
  }
  G.World = { FILES, LATER, DROWNED, openModels, parts, ground, plant, truck };
})(globalThis);
