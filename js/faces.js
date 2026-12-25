/* The ones in the water: drenched, long wet hair, and a face that turns in on itself. Built once from one model, then copied as still
 * figures, so a crowd costs little. */
(function (G) {
  const L = G.Level, TAU = Math.PI * 2;
  /** A face wound into a spiral: pale skin dragged round and round into a dark hole. */
  function spiralPicture(THREE, N = 256) {
    const d = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x + .5) / N * 2 - 1, v = (y + .5) / N * 2 - 1, r = Math.hypot(u, v), a = Math.atan2(v, u), k = (y * N + x) * 4, wind = a * 2 + Math.log(r + .035) * 7.5;
      const fold = Math.pow(.5 + .5 * Math.sin(wind), 1.7), smear = L.noise(Math.cos(a + Math.log(r + .035) * 3.75) * 5 + 9, Math.sin(a + Math.log(r + .035) * 3.75) * 5) * .16, hole = L.smooth(.04, .30, r), rim = 1 - L.smooth(.86, 1, r) * .35;
      const s = (.24 + .60 * fold + smear * 1.3) * hole * rim, red = (1 - fold) * .13 * hole;
      d[k] = L.clamp((s * .80 + red) * 255, 0, 255); d[k + 1] = L.clamp(s * .84 * 255, 0, 255); d[k + 2] = L.clamp(s * .78 * 255, 0, 255); d[k + 3] = 255;
    }
    const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.center.set(.5, .5); t.needsUpdate = true; return t;
  }
  function faceShape(THREE, rx = .088, ry = .125, out = .098) {      // a dome over the face, sucked in towards the middle
    const R = 18, A = 48, P = [], U = [], I = [];
    for (let i = 0; i <= R; i++) for (let j = 0; j <= A; j++) { const r = i / R, a = j / A * TAU; P.push(Math.cos(a) * r * rx, Math.sin(a) * r * ry, Math.sqrt(Math.max(0, 1 - r * r * .97)) * out - Math.exp(-r * r * 9) * .05); U.push(.5 + Math.cos(a) * r * .5, .5 + Math.sin(a) * r * .5); }
    for (let i = 0; i < R; i++) for (let j = 0; j < A; j++) { const k = i * (A + 1) + j; I.push(k, k + A + 1, k + 1, k + 1, k + A + 1, k + A + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  function hairShape(THREE, seed) {                                  // wet strands from the parting down over the shoulders
    const P = [], I = [], R = n => L.hash(n, seed), S = 9;
    for (let n = 0; n < 230; n++) {
      let a = -Math.PI / 2 + (R(n * 5) - .5) * TAU * .86;            // all round, thin over the face (front is +z = a of +90 degrees)
      const front = Math.sin(a) > .45, len = .34 + R(n * 5 + 1) * .30, wide = .010 + R(n * 5 + 2) * .012, sway = (R(n * 5 + 3) - .5) * .05, base = P.length / 3; if (front && R(n * 5 + 4) < .45) a = a > Math.PI / 2 ? 2.75 : .4;
      for (let i = 0; i <= S; i++) {
        const t = i / S, over = Math.min(1, t * 3.2), rad = .012 + Math.sin(over * Math.PI / 2) * (.098 + (n % 5) * .004) + Math.max(0, t - .35) * .05, y = .205 - (1 - Math.cos(over * Math.PI / 2)) * .13 - Math.max(0, t - .31) * len * 1.25;
        const aa = a + sway * t * 6, x = Math.cos(aa) * rad * .92, z = Math.sin(aa) * rad * 1.08 - .015, w = wide * (1 - t * .75), tx = -Math.sin(aa), tz = Math.cos(aa); P.push(x + tx * w, y, z + tz * w, x - tx * w, y, z - tz * w);
        if (i) { const k = base + i * 2; I.push(k - 2, k, k - 1, k - 1, k, k + 1); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  const HANG = { shL: [.22, 0, .60], shR: [.22, 0, -.60], elL: [.8, 0, .2], elR: [.8, 0, -.2], thL: [0, 0, .07], thR: [0, 0, -.07] };
  const POSES = [{ ...HANG, neck: [.10, 0, 0], head: [.08, 0, .05] }, { ...HANG, neck: [.05, 0, .14], head: [.05, 0, .18], spine: [.05, 0, .04] }, { ...HANG, shR: [-1.05, 0, -.45], elR: [.2, 0, -.1], neck: [.12, 0, -.08], head: [.10, 0, -.14] }];

  /** Where one point of a jointed model ends up. three.js r128 reads whole-number data without scaling it, so its own boneTransform() cannot be used here. */
  const FULL = { Int8Array: 127, Uint8Array: 255, Int16Array: 32767, Uint16Array: 65535 };
  function read(attribute, i, out, raw) { out.fromBufferAttribute(attribute, i); const a = attribute.data || attribute, k = FULL[(attribute.array || a.array).constructor.name], n = attribute.normalized ?? a.normalized; if (n && k && !raw) out.multiplyScalar(1 / k); return out; }
  let tmp = null;
  function posed(mesh, i, out) {
    const T = G.THREE; tmp = tmp || { i: new T.Vector4(), w: new T.Vector4(), p: new T.Vector3(), q: new T.Vector3(), m: new T.Matrix4() }; const at = mesh.geometry.attributes;
    read(at.skinIndex, i, tmp.i, true); read(at.skinWeight, i, tmp.w); read(at.position, i, tmp.p).applyMatrix4(mesh.bindMatrix); out.set(0, 0, 0); let sum = 0;
    for (let k = 0; k < 4; k++) { const w = tmp.w.getComponent(k), b = tmp.i.getComponent(k); if (!w) continue; sum += w; out.addScaledVector(tmp.q.copy(tmp.p).applyMatrix4(tmp.m.multiplyMatrices(mesh.skeleton.bones[b].matrixWorld, mesh.skeleton.boneInverses[b])), w); }
    return out.multiplyScalar(1 / (sum || 1)).applyMatrix4(mesh.bindMatrixInverse);
  }

  /** Turns the jointed model into three still poses and returns {make(i), turn(time)}. */
  G.createFaces = function (THREE, model) {
    const bone = {}, skins = []; model.traverse(q => { if (q.isBone) bone[q.name] = q; if (q.isSkinnedMesh) skins.push(q); });
    const spiral = spiralPicture(THREE), face = new THREE.MeshStandardMaterial({ map: spiral, roughness: .45, emissive: '#ffffff', emissiveMap: spiral, emissiveIntensity: .10 }), faceGeo = faceShape(THREE);
    const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42 }), hair = new THREE.MeshStandardMaterial({ color: 0x050707, roughness: .28, side: THREE.DoubleSide }), v = new THREE.Vector3(), c = new THREE.Color(), skull = new THREE.SphereGeometry(1, 28, 20);
    const kinds = POSES.map((pose, n) => {
      for (const k in bone) bone[k].rotation.set(...(pose[k] || [0, 0, 0])); model.updateMatrixWorld(true); const g = new THREE.Group();
      for (const s of skins) {
        s.skeleton.update(); const src = s.geometry, count = src.attributes.position.count, p = new Float32Array(count * 3), col = new Float32Array(count * 3), name = (Array.isArray(s.material) ? s.material[0] : s.material).name;
        for (let i = 0; i < count; i++) {
          posed(s, i, v); v.applyMatrix4(s.matrixWorld); p.set([v.x, v.y, v.z], i * 3);
          const dirt = .62 + L.noise(v.x * 9 + n * 7, v.y * 5 + v.z * 6) * .30 + L.noise(v.x * 31, v.y * 17) * .14, low = L.mix(.42, 1, L.smooth(.1, 1.35, v.y));
          c.set(name === 'Skin' ? '#6f7f78' : name === 'Shirt' ? '#8b958c' : name === 'Pants' ? '#59625c' : '#23292a').convertSRGBToLinear(); const k = name === 'Skin' ? .8 : dirt * low; col.set([c.r * k, c.g * k, c.b * k], i * 3);
        }
        const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (src.index) o.setIndex(src.index); o.computeVertexNormals(); if (!/Eye|Iris|Hair/.test(name)) g.add(new THREE.Mesh(o, cloth));
      }
      const h = new THREE.Group(); h.applyMatrix4(bone.head.matrixWorld); const f = new THREE.Mesh(faceGeo, face); f.position.set(0, .055, .045); const k = new THREE.Mesh(skull, hair); k.position.set(0, .095, -.03); k.scale.set(.092, .112, .108); h.add(f, k, new THREE.Mesh(hairShape(THREE, n + 3), hair)); g.add(h); return g;
    });
    return { make: i => { const g = new THREE.Group(); g.add(kinds[i % kinds.length].clone(true)); g.scale.setScalar(.86 + (i * 37 % 10) * .014); return g; }, turn(t) { spiral.rotation = t * .35; } };
  };
})(globalThis);
