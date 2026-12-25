/* The ones in the water. Nine different people, men and women, every one with a face that turns in on itself. All are shaped from one
 * model (build, clothes, hair, stance) and frozen as still figures. They are meant to be guessed at through the murk, never seen clearly. */
(function (G) {
  const L = G.Level, TAU = Math.PI * 2;
  /** A face wound into a spiral: pale skin dragged round and round into a dark hole. */
  function spiralPicture(THREE, turns, tight, N = 128) {
    const d = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x + .5) / N * 2 - 1, v = (y + .5) / N * 2 - 1, r = Math.hypot(u, v), a = Math.atan2(v, u), k = (y * N + x) * 4, wind = a * turns + Math.log(r + .035) * tight;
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
  /** Wet strands from the parting down. cut = how much of the full length is left (1 = over the chest, .3 = cropped), loose = how far they stand off. */
  function hairShape(THREE, seed, { cut = 1, loose = 0, fringe = .5 }) {
    const P = [], I = [], R = n => L.hash(n, seed), S = 9;
    for (let n = 0; n < 200; n++) {
      let a = -Math.PI / 2 + (R(n * 5) - .5) * TAU * .86;            // all round, thin over the face (front is +z = a of +90 degrees)
      const front = Math.sin(a) > .45, len = .34 + R(n * 5 + 1) * .30, wide = .010 + R(n * 5 + 2) * .012, sway = (R(n * 5 + 3) - .5) * (.05 + loose * .5), base = P.length / 3, end = cut * (.8 + R(n * 7) * .3); if (front && R(n * 5 + 4) > fringe) a = a > Math.PI / 2 ? 2.75 : .4;
      for (let i = 0; i <= S; i++) {
        const t = i / S * end, over = Math.min(1, t * 3.2), rad = .012 + Math.sin(over * Math.PI / 2) * (.098 + (n % 5) * (.004 + loose * .03)) + Math.max(0, t - .35) * .05, y = .205 + loose * .03 - (1 - Math.cos(over * Math.PI / 2)) * .13 - Math.max(0, t - .31) * len * 1.25;
        const aa = a + sway * t * 6, x = Math.cos(aa) * rad * .92, z = Math.sin(aa) * rad * 1.08 - .015, w = wide * (1 - i / S * .75), tx = -Math.sin(aa), tz = Math.cos(aa); P.push(x + tx * w, y, z + tz * w, x - tx * w, y, z - tz * w);
        if (i) { const k = base + i * 2; I.push(k - 2, k, k - 1, k - 1, k, k + 1); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  /** Skirt, dress or coat: a wet cloth tube. rows = [height, half width, half depth] from top to hem. */
  function clothTube(THREE, rows, seed) {
    const A = 40, P = [], I = []; rows.forEach(([y, w, d], i) => { for (let j = 0; j <= A; j++) { const a = j / A * TAU, f = 1 + Math.sin(a * 7 + seed) * .05 * i / rows.length + L.noise(Math.cos(a) * 3 + seed, Math.sin(a) * 3 + i) * .07 * i / rows.length; P.push(Math.cos(a) * w * f, y + L.noise(Math.cos(a) * 4, Math.sin(a) * 4 + seed) * (i === rows.length - 1 ? .05 : 0), Math.sin(a) * d * f - .01); } });
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < A; j++) { const k = i * (A + 1) + j; I.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  const HANG = { shL: [.22, 0, .60], shR: [.22, 0, -.60], elL: [.8, 0, .2], elR: [.8, 0, -.2], thL: [0, 0, .07], thR: [0, 0, -.07] }, STOOP = { spine: [.28, 0, 0], chest: [.18, 0, 0], neck: [-.05, 0, 0] };
  const SKIRT = [[1.06, .155, .125], [.94, .205, .165], [.75, .225, .185], [.52, .245, .20]], DRESS = [[1.40, .165, .11], [1.24, .185, .14], [1.08, .165, .13], [.92, .215, .175], [.6, .235, .19], [.22, .275, .23]], COAT = [[1.46, .15, .10], [1.38, .235, .14], [1.1, .235, .165], [.8, .25, .19], [.42, .275, .21]];
  // size, shoulders / waist / hips (1 = the model's own), belly in metres, clothes, hair, stance, turned = faces away from you
  const PEOPLE = [
    { size: .86, build: [.80, .84, 1.06], belly: 0, top: '#8d958c', legs: '#59625c', tube: DRESS, dye: '#8f978f', hair: { cut: 1 }, pose: { head: [.12, 0, .06] } },
    { size: .98, build: [1.08, 1.04, 1], belly: 0, top: '#4a5358', legs: '#2f3638', hair: { cut: .30 }, pose: { head: [.05, 0, -.10] } },
    { size: .85, build: [.80, .84, 1.08], belly: 0, top: '#6e4a44', legs: '#6d7a74', tube: SKIRT, dye: '#2d3436', hair: { cut: .52 }, pose: { head: [0, 0, .20], neck: [0, 0, .12] } },
    { size: .88, build: [.86, .92, .92], belly: .02, top: '#77756a', legs: '#4c4a42', hair: null, pose: { ...STOOP, head: [.15, 0, 0] } },
    { size: .95, build: [1.10, 1.30, 1.18], belly: .11, top: '#858d88', legs: '#3b4240', hair: { cut: .26 }, pose: { shL: [.1, 0, .42], shR: [.1, 0, -.42] } },
    { size: .87, build: [.82, .86, 1.04], belly: 0, top: '#3e4744', legs: '#2a2f2f', tube: COAT, dye: '#4b4438', hair: { cut: .40 }, bun: true, pose: { head: [.02, 0, 0] }, turned: true },
    { size: .97, build: [.96, .92, .92], belly: 0, top: '#39465a', legs: '#4a5257', hair: { cut: .42, loose: .5 }, pose: { shR: [-.85, 0, -.45], elR: [.2, 0, -.1], head: [.1, 0, -.16] } },
    { size: .80, build: [.84, 1.06, 1.14], belly: .05, top: '#6b5a6a', legs: '#4d5650', hair: { cut: .34, loose: 1 }, grey: true, pose: { ...STOOP, head: [.05, 0, .10] } },
    { size: .94, build: [1.02, 1, 1], belly: .01, top: '#6f6b3c', legs: '#30383a', tube: COAT, dye: '#77723f', hood: true, hair: { cut: .28 }, pose: { head: [.2, 0, 0] }, turned: true },
  ];

  /** Where one point of a jointed model ends up. three.js r128 reads whole-number data without scaling it, so its own boneTransform() cannot be used here. */
  const FULL = { Int8Array: 127, Uint8Array: 255, Int16Array: 32767, Uint16Array: 65535 };
  function read(attribute, i, out, raw) { out.fromBufferAttribute(attribute, i); const a = attribute.data || attribute, k = FULL[(attribute.array || a.array).constructor.name], n = attribute.normalized ?? a.normalized; if (n && k && !raw) out.multiplyScalar(1 / k); return out; }
  G.readPoint = read;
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
    const spirals = [[2, 7.5], [-1, 9], [3, 6]].map(k => spiralPicture(THREE, ...k)), skin = spirals.map(t => new THREE.MeshStandardMaterial({ map: t, roughness: .5, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .05 })), faceGeo = faceShape(THREE);
    const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), dark = new THREE.MeshStandardMaterial({ color: 0x050707, roughness: .3, side: THREE.DoubleSide }), grey = new THREE.MeshStandardMaterial({ color: 0x59605c, roughness: .4, side: THREE.DoubleSide }), v = new THREE.Vector3(), c = new THREE.Color(), skull = new THREE.SphereGeometry(1, 24, 16), bald = '#6f7f78';
    const dyed = h => { const q = new THREE.MeshStandardMaterial({ color: h, roughness: .5, side: THREE.DoubleSide }); q.color.convertSRGBToLinear(); return q; };
    return { turned: PEOPLE.map(p => !!p.turned), count: PEOPLE.length, turn(t) { spirals.forEach((q, i) => { q.rotation = t * [.35, -.22, .28][i]; }); },
      make(n) {
        const who = PEOPLE[n], pose = { ...HANG, ...who.pose }, g = new THREE.Group(); for (const k in bone) bone[k].rotation.set(...(pose[k] || [0, 0, 0])); model.updateMatrixWorld(true);
        const wide = y => y > 1.56 ? 1 : y > 1.38 ? who.build[0] : y > 1.10 ? L.mix(who.build[1], who.build[0], L.smooth(1.12, 1.38, y)) : y > .92 ? L.mix(who.build[2], who.build[1], L.smooth(.94, 1.10, y)) : L.mix(1, who.build[2], L.smooth(.45, .9, y));
        for (const s of skins) {
          s.skeleton.update(); const src = s.geometry, count = src.attributes.position.count, p = new Float32Array(count * 3), col = new Float32Array(count * 3), name = (Array.isArray(s.material) ? s.material[0] : s.material).name; if (/Eye|Iris|Hair/.test(name)) continue;
          for (let i = 0; i < count; i++) {
            posed(s, i, v); v.applyMatrix4(s.matrixWorld); const w = wide(v.y); v.x *= w; if (Math.abs(v.x) < .22) { v.z = (v.z + .02) * L.mix(1, w, .6) - .02; if (v.z > .02) v.z += who.belly * Math.max(0, 1 - ((v.y - 1.08) / .22) ** 2); } p.set([v.x, v.y, v.z], i * 3);
            const dirt = .62 + L.noise(v.x * 9 + n * 7, v.y * 5 + v.z * 6) * .30 + L.noise(v.x * 31, v.y * 17) * .14, low = L.mix(.42, 1, L.smooth(.1, 1.35, v.y));
            c.set(name === 'Skin' ? bald : name === 'Shirt' ? who.top : name === 'Pants' ? who.legs : '#23292a').convertSRGBToLinear(); const k = name === 'Skin' ? .8 : dirt * low; col.set([c.r * k, c.g * k, c.b * k], i * 3);
          }
          const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (src.index) o.setIndex(src.index); o.computeVertexNormals(); g.add(new THREE.Mesh(o, cloth));
        }
        if (who.tube) g.add(new THREE.Mesh(clothTube(THREE, who.tube, n), dyed(who.dye)));
        const h = new THREE.Group(), hairMat = who.grey ? grey : dark; h.applyMatrix4(bone.head.matrixWorld); const f = new THREE.Mesh(faceGeo, skin[n % skin.length]); f.position.set(0, .055, .045);
        const k = new THREE.Mesh(skull, who.hair ? hairMat : dyed(bald)); k.position.set(0, .095, -.03); k.scale.set(.092, .112, .108); h.add(f, k); if (who.hair) h.add(new THREE.Mesh(hairShape(THREE, n + 3, who.hair), hairMat));
        if (who.bun) { const b = new THREE.Mesh(skull, hairMat); b.position.set(0, .19, -.10); b.scale.set(.05, .048, .05); h.add(b); }
        if (who.hood) { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18, 0, TAU, 0, 1.9), dyed(who.dye)); b.position.set(0, .09, -.035); b.rotation.x = -.75; b.scale.set(.125, .16, .15); h.add(b); }
        g.add(h); g.scale.setScalar(who.size); const out = new THREE.Group(); out.add(g); return out;
      } };
  };
})(globalThis);
