/* Level 1-3: your truck sits in soft sand. The harder you press, the deeper it goes.
 * Beats: stuck (at the wheel) -> foot (dig four wheels, hook up the strap) -> pull (light gas, together with the yellow truck) -> free -> end.
 * createSandRules has no three.js in it, so test/sand.js can play it in node. main.js owns the page and the frame loop. */
(function (G) {
  const L = G.Level, { clamp, mix, smooth } = L;
  const Z_ME = 265, GAP_FAR = 18, GAP_NEAR = 11, BACKING = 1.7;  // where you are stuck; the yellow truck starts this far ahead and backs up to this
  const WHEEL = [[.8, 1.2], [-.8, 1.2], [.8, -1.15], [-.8, -1.15]], DIGS = 4;
  const PEDAL_DOWN = .75, PEDAL_UP = 1.5;                        // the pedal follows your key or thumb this fast, per second: that is what makes "a little gas" possible on a keyboard
  const GREEN = [.26, .62];                                      // grips. Below: nothing happens. Above: the wheels spin
  const START_SINK = .35, DUG_SINK = .25, SINK_FIRST = .13, SINK_SPIN = .15, SINK_SPIN_MORE = .55, SINK_LONELY = .21;   // 1 = down to the axles
  const LEAD_IN = 3.2, PULL = 3.2, REST = 1.9, NEED = 6.6;       // seconds: before the first pull, one pull, the pause, and how much good pulling gets you out
  const OUT_METRES = 3.4, FREE_TIME = 5;
  const WALK = 2.9, EYE = 1.62, REACH_WHEEL = 1.4, REACH_HOOK = 1.7, REACH_DOOR = 1.5, TOUCH_REACH = 1.35;   // thumbs are less exact: everything can be reached from this much farther on a phone

  G.createSandRules = function () {
    const s = { beat: 'off', t: 0, pedal: 0, sink: START_SINK, out: 0, dug: [0, 0, 0, 0], strap: 0, pulling: false, tight: 0, spin: 0, pulls: 0, floored: 0, lost: false };   // strap: 0 on the yellow truck, 1 in your hand, 2 on your bumper
    const set = b => { s.beat = b; s.t = 0; };
    s.begin = () => { Object.assign(s, { pedal: 0, sink: START_SINK, out: 0, dug: [0, 0, 0, 0], strap: 0, pulls: 0, floored: 0, lost: false, tight: 0, pulling: false }); set('stuck'); };
    /** Second try: what you dug stays dug. */
    s.again = () => { s.lost = false; s.pedal = s.spin = s.floored = 0; if (s.beat === 'pull') { s.sink = DUG_SINK; s.out = 0; s.tight = 0; s.pulls = 0; set('pull'); } else { s.sink = START_SINK; set('stuck'); } };
    s.allDug = () => s.dug.every(d => d >= DIGS); s.ready = () => s.allDug() && s.strap === 2;
    s.leave = () => { s.pedal = s.spin = 0; set('foot'); }; s.enter = () => { s.pedal = 0; s.sink = DUG_SINK; set('pull'); };
    s.dig = i => { if (s.dug[i] < DIGS) { s.dug[i]++; s.sink = Math.max(DUG_SINK, s.sink - .012); } };
    s.step = (dt, gas) => {
      s.t += dt; const cab = s.beat === 'stuck' || s.beat === 'pull', to = cab ? clamp(gas, 0, 1) : 0; s.pedal += clamp(to - s.pedal, -PEDAL_UP * dt, PEDAL_DOWN * dt);
      if (s.beat === 'stuck') { s.spin = s.pedal > .08 ? s.pedal * 9 : 0; s.floored += s.pedal > .3 ? dt : 0; s.sink += Math.max(0, s.pedal - .1) * SINK_FIRST * dt; }
      else if (s.beat === 'pull') {
        const c = s.t - LEAD_IN, k = c < 0 ? -1 : Math.floor(c / (PULL + REST)), was = s.pulling; s.pulling = c >= 0 && c - k * (PULL + REST) < PULL; if (s.pulling && !was) s.pulls = k + 1;
        s.tight += clamp((s.pulling ? 1 : 0) - s.tight, -2.2 * dt, 2.8 * dt);
        const over = s.pedal - GREEN[1], grip = s.pedal >= GREEN[0] && over <= 0;
        if (over > 0) { s.spin = 5 + over * 16; s.sink += (SINK_SPIN + over * SINK_SPIN_MORE) * dt; s.out = Math.max(0, s.out - dt / NEED * .25); }
        else if (s.tight > .6) { s.spin = grip ? .9 : 0; if (grip) { s.out += dt / NEED; s.sink = Math.max(.05, s.sink - .05 * dt); } }
        else { s.spin = grip ? 2.5 : 0; if (grip) s.sink += SINK_LONELY * dt; }
        if (s.out >= 1) { s.out = 1; s.spin = 0; set('free'); }
      } else s.spin = 0;
      if (s.sink >= 1 && cab) { s.sink = 1; s.lost = true; s.spin = 0; }
    };
    s.zone = () => s.pedal > GREEN[1] ? 'over' : s.pedal >= GREEN[0] ? 'good' : 'low';
    return s;
  };

  G.createSand = function ({ THREE, scene, camera, lead, mine, me, him, bodyMe, bodyHim, sound, say, look, rocks, ui, onEnd, onLost }) {
    const s = G.createSandRules(), eye = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, stride: 0 }, spoken = new Set(); s.eye = eye; s.bot = null;
    let built = false, patch, heaps = [], pits = [], strapMesh, grit, baseMe = 0, baseHim = 0, gap = GAP_FAR, idle = 0, black = 0, freeV = 0, gritDebt = 0;
    const once = (k, ...a) => { if (!spoken.has(k)) { spoken.add(k); say(...a); return true; } };
    const at = (o, a, b) => { const f = Math.sin(o.yaw), c = Math.cos(o.yaw); return [o.x + f * b + c * a, o.z + c * b - f * a]; }, far = (o, a, b) => { const p = at(o, a, b); return Math.hypot(p[0] - eye.x, p[1] - eye.z); };
    const onFoot = () => s.beat === 'foot', near = (d, r) => d < r * (ui.touch() ? TOUCH_REACH : 1); s.held = false;

    function sandPicture() {
      const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {   // damp river sand: fine grain, a few pebbles, ripples
        const r = L.hash(i, j), w = L.noise(i * .05, j * .05) * 12 + L.noise(i * .16 + 7, j * .16) * 9 + Math.sin((j + L.noise(i * .03, j * .03) * 26) * .30) * 5, v = 84 + w + (r - .5) * 34 + (r > .985 ? 34 : r < .012 ? -40 : 0), k = (j * n + i) * 4; d.data[k] = v * 1.02; d.data[k + 1] = v * .985; d.data[k + 2] = v * .91; d.data[k + 3] = 255; }
      g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
    }
    function build() {
      if (built) return; built = true; const pic = sandPicture(), P = L.wayAt(L.sAtZ(Z_ME)), N = 44, W = 11, D = 15;
      // the sand: a sheet laid over the gravel, ragged at the edge
      const g = new THREE.PlaneGeometry(W, D, N, N).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv, a = new Float32Array(p.count * 4);
      for (let i = 0; i < p.count; i++) { const x = P.x + p.getX(i), z = P.z + .6 + p.getZ(i), e = Math.hypot(p.getX(i) / (W / 2), p.getZ(i) / (D / 2)) + L.noise(x * .55, z * .55) * .16; p.setXYZ(i, x, L.height(x, z) + .035 + L.noise(x * 1.3, z * 1.3) * .02, z); uv.setXY(i, x / 1.9, z / 1.9); a.set([1, 1, 1, 1 - smooth(.66, .94, e)], i * 4); }
      g.setAttribute('color', new THREE.BufferAttribute(a, 4)); g.computeVertexNormals();
      patch = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: pic, vertexColors: true, transparent: true, roughness: .82, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); patch.material.vertexAlphas = true; patch.renderOrder = -3; scene.add(patch);
      // in front of every wheel a heap that you dig away, and the hole it leaves
      const hg = new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), hp = hg.attributes.position; for (let i = 0; i < hp.count; i++) { const k = 1 + L.noise(hp.getX(i) * 2.3 + 4, hp.getZ(i) * 2.3) * .22; hp.setXYZ(i, hp.getX(i) * k, hp.getY(i) * k, hp.getZ(i) * k); } hg.computeVertexNormals();
      const hm = new THREE.MeshStandardMaterial({ map: pic, color: '#8f887b', roughness: .95 }), pm = new THREE.MeshBasicMaterial({ color: '#1c1a16', transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
      const soft = document.createElement('canvas'); soft.width = soft.height = 64; { const c = soft.getContext('2d'), r = c.createRadialGradient(32, 32, 4, 32, 32, 31); r.addColorStop(0, '#fff'); r.addColorStop(1, '#fff0'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); } pm.map = new THREE.CanvasTexture(soft);
      for (let i = 0; i < 4; i++) { const h = new THREE.Mesh(hg, hm), k = new THREE.Mesh(new THREE.PlaneGeometry(.95, 1.25).rotateX(-Math.PI / 2), pm.clone()); k.renderOrder = -2; heaps.push(h); pits.push(k); scene.add(h, k); }
      // the strap: a flat yellow ribbon
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(17 * 2 * 3), 3)); sg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(17 * 2 * 3).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); { const I = []; for (let i = 0; i < 16; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); sg.setIndex(I); }
      strapMesh = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: '#c99a1a', roughness: .85, side: THREE.DoubleSide })); strapMesh.frustumCulled = false; scene.add(strapMesh);
      grit = G.Water.createSpray(THREE, 360, '.30,.285,.25'); scene.add(grit.mesh); hide();
    }
    function hide() { for (const o of [patch, strapMesh, grit && grit.mesh, ...heaps, ...pits]) if (o) o.visible = false; }

    function place() {                                             // both trucks, from how far along things are
      const m = baseMe + s.out * OUT_METRES + s.freeRun, h = m + gap + (s.beat === 'pull' ? s.tight * .22 : s.beat === 'free' ? .22 : 0);
      const v = s.lastM === undefined ? 0 : m - s.lastM, w = s.lastH === undefined ? 0 : h - s.lastH; s.lastM = m; s.lastH = h;
      Object.assign(me, L.wayAt(m), { yaw: L.wayYaw(m), steer: 0 }); Object.assign(him, L.wayAt(h), { yaw: L.wayYaw(h) }); him.s = h; me.rolled += v; him.rolled += w; return [v, w];
    }
    function begin() {
      build(); spoken.clear(); s.held = false; s.begin(); s.freeRun = 0; s.lastM = s.lastH = undefined; baseMe = L.sAtZ(Z_ME); gap = GAP_FAR; freeV = 0; idle = 0; black = 1; look.x = look.y = look.dx = look.dy = 0; me.dead = false; me.flood = 0; me.depth = 0; me.v = him.v = 0; bodyMe.fresh = bodyHim.fresh = true;
      patch.visible = strapMesh.visible = grit.mesh.visible = true; for (const o of [...heaps, ...pits]) o.visible = true; grit.clear(); place(); toCab(); say('後面那台怎麼沒跟上？', false, 3.5);
    }
    function toCab() { ui.cab(true); look.x = look.y = 0; }
    function again() { s.held = false; s.again(); s.freeRun = 0; s.lastM = s.lastH = undefined; for (const k of ['over', 'lonely']) spoken.delete(k); black = 1; idle = 0; place(); if (s.beat === 'pull') say('再來一次。繩子拉緊才輕踩。', false, 3.5); }

    /** What the one action button would do now: [words, what]. */
    function offer() {
      if (s.beat === 'stuck') return s.t > 1.5 && (s.floored > .5 || s.t > 6) ? ['下車', () => { s.leave(); const p = at(me, 1.95, .1); Object.assign(eye, { x: p[0], z: p[1], y: L.height(p[0], p[1]) + EYE, yaw: me.yaw - .35, pitch: -.35 }); look.dx = look.dy = 0; ui.cab(false); sound.burst(.35, 300, .16); idle = 0; once('dig', '四個輪子前面的沙都挖開。我倒車過去，繩子在我車尾。', false, 6); }] : null;
      if (s.beat === 'pull' && ui.touch()) return ['按住輕踩', () => { s.held = true; }];   // hold the button: easier to dose than a stick
      if (!onFoot()) return null;
      if (s.strap === 1 && near(far(me, 0, 2.1), REACH_HOOK)) return ['掛上車頭', () => { s.strap = 2; sound.burst(.3, 1500, .12); idle = 0; }];
      if (s.strap === 0 && gap <= GAP_NEAR && near(far(him, 0, -2.1), REACH_HOOK)) return ['拿繩子', () => { s.strap = 1; sound.burst(.2, 700, .2); idle = 0; }];
      if (s.ready()) return near(far(me, 1.3, .2), REACH_DOOR) ? ['上車', () => { s.enter(); s.lastM = undefined; toCab(); sound.burst(.35, 300, .16); say('繩子拉緊你就輕踩，鬆了就放掉。', false, 4.2); }] : null;
      let best = -1, d = REACH_WHEEL * (ui.touch() ? TOUCH_REACH : 1); WHEEL.forEach(([a, b], i) => { const q = far(me, a * 1.55, b + .3); if (s.dug[i] < DIGS && q < d) { d = q; best = i; } });
      return best < 0 ? null : [`挖沙 ${s.dug[best]}/${DIGS}`, () => { s.dig(best); idle = 0; sound.burst(.28, 900, .22); const p = at(me, WHEEL[best][0] * 1.2, WHEEL[best][1] + .55), y = L.height(p[0], p[1]); for (let i = 0; i < 26; i++) grit.add(p[0], y + .08, p[1], (Math.random() - .5) * 1.6 + (eye.x - p[0]) * .5, 1 + Math.random() * 1.3, (Math.random() - .5) * 1.6, .015 + Math.random() * .03); if (s.allDug()) say(s.strap === 2 ? '好了，上車。' : '沙挖好了，再把我車尾的繩子掛到你車頭。', false, 4.5); }];
    }
    function act() { const o = offer(); if (o) o[1](); }

    function step(dt, move) {
      if (s.bot) move = s.bot(s) || move; black = Math.max(0, black - dt * .8); idle += dt;
      const beat = s.beat, pulls = s.pulls; s.step(dt, onFoot() ? 0 : move.y > .15 || s.held && beat === 'pull' ? 1 : 0);
      if (s.lost) { sound.burst(.5, 300, .6); ui.act(''); onLost(beat); return; }
      if (beat === 'stuck') {
        if (s.floored > .5) once('stop', '別踩了，越踩越陷！下車，用挖的。', false, 5); else if (s.t > 5) once('try', '我卡住了……', false, 3, '我');
      } else if (beat === 'foot') {
        eye.yaw -= look.dx; look.dx = 0; eye.pitch = clamp(eye.pitch - look.dy, -1.35, 1.2); look.dy = 0;
        const n = Math.max(1, Math.hypot(move.x, move.y)), fx = Math.sin(eye.yaw), fz = Math.cos(eye.yaw), vx = (fx * move.y - fz * move.x) / n * WALK, vz = (fz * move.y + fx * move.x) / n * WALK;
        eye.x = clamp(eye.x + vx * dt, -26, 4); eye.z = clamp(eye.z + vz * dt, Z_ME - 12, Z_ME + 26);
        for (const r of rocks) { const dx = eye.x - r.x, dz = eye.z - r.z, q = Math.hypot(dx, dz), m = r.r + .4; if (q < m && q > .01) { eye.x = r.x + dx / q * m; eye.z = r.z + dz / q * m; } }
        for (const o of [me, him]) { const f = Math.sin(o.yaw), c = Math.cos(o.yaw), dx = eye.x - o.x, dz = eye.z - o.z, a = dx * c - dz * f, b = dx * f + dz * c, A = 1.22 - Math.abs(a), B = 2.3 - Math.abs(b); if (A > 0 && B > 0) { const q = A < B ? at(o, a + Math.sign(a || 1) * A, b) : at(o, a, b + Math.sign(b) * B); eye.x = q[0]; eye.z = q[1]; } }
        eye.y += (L.height(eye.x, eye.z) + EYE - eye.y) * Math.min(1, dt * 9); const v = Math.hypot(vx, vz); if (v > .3) { eye.stride += v * dt; if (eye.stride > .75) { eye.stride = 0; sound.burst(.09, 520, .13); } }
        if (gap > GAP_NEAR && !(far(him, 0, -3.4) < 1.9)) { gap = Math.max(GAP_NEAR, gap - BACKING * dt * smooth(0, 1, s.t)); if (gap <= GAP_NEAR) say('繩子在我車尾，拿去掛你車頭。', false, 5); }
        if (idle > 14) { idle = 0; say(s.ready() ? '回駕駛座旁邊，上車。' : !s.allDug() ? '站到輪子旁邊，就會出現「挖沙」。' : s.strap ? '走到自己的車頭，把繩子掛上。' : '走到黃車車尾拿繩子。', false, 5, '提示'); }
      } else if (beat === 'pull') {
        if (s.pulls > pulls && s.pulls <= 2) say('拉！輕踩！', false, 1.8); if (s.pulls >= 1 && !s.pulling && s.pulls <= 2) once('rest' + s.pulls, '停，先放掉。', false, 1.5);
        if (s.zone() === 'over' && s.t > .5) once('over', '踩太重了，輪子在空轉，放掉！', true, 2.6); else if (s.pedal < .1) spoken.delete('over');
      } else if (beat === 'free') { if (s.t < .1) once('free', '出來了！', false, 3.5); freeV = Math.min(4.2, freeV + dt * 1.6); s.freeRun += freeV * dt; if (s.t > FREE_TIME) { s.beat = 'end'; onEnd(); } }
      const [v, w] = place(); me.v = v / dt; him.v = w / dt; me.rolled += s.spin * .44 * dt; him.rolled += s.beat === 'pull' && s.pulling ? .35 * dt : 0;
      gritDebt += dt * Math.min(70, s.spin * 11) * (s.beat === 'free' ? 0 : 1); while (gritDebt > 1) { gritDebt--; const q = WHEEL[Math.random() * 4 | 0], p = at(me, q[0], q[1] - .4), f = Math.sin(me.yaw), c = Math.cos(me.yaw), k = 1 + s.spin * .28; grit.add(p[0], L.height(p[0], p[1]) + .1, p[1], -f * k * Math.random() + (Math.random() - .5), .6 + Math.random() * k * .6, -c * k * Math.random() + (Math.random() - .5), .04 + Math.random() * .07); }
      const o = offer(); ui.act(o ? o[0] : '');
    }

    /** After the trucks have been put on the ground: sink yours, lay the strap, set the eye when on foot. */
    function show(dt, time) {
      const deep = (.10 + .30 * s.sink) * (1 - smooth(.70, 1, s.out)), shake = Math.min(1, s.spin * .12) + (s.beat === 'pull' && s.pulling ? .15 : 0), g = mine.group;
      g.position.y -= deep; g.rotation.x -= deep * .16; g.rotation.z += Math.sin(time * 31) * .003 * shake + deep * .07; g.position.y += Math.sin(time * 43) * .004 * shake;
      WHEEL.forEach(([a, b], i) => { const k = 1 - s.dug[i] / DIGS, gone = smooth(0, .3, s.out), p = at({ ...L.wayAt(baseMe), yaw: L.wayYaw(baseMe) }, a * 1.12, b + .56), y = L.height(p[0], p[1]), h = heaps[i], d = pits[i]; h.position.set(p[0], y - .02, p[1]); const q = Math.max(.001, k * (1 - gone * .8)); h.scale.set(.40 * mix(.6, 1, q), .40 * q, .46 * mix(.6, 1, q)); h.visible = q > .02; d.position.set(p[0], y + .055, p[1] - .12); d.material.opacity = (1 - k) * .62; });
      const A = at(him, 0, -2.02), ay = lead.group.position.y + .60; let B, by, slack = .55;
      if (s.strap === 0) { B = at(him, .28, -2.05); by = ay - .42; slack = .05; } else if (s.strap === 1) { const f = Math.sin(eye.yaw), c = Math.cos(eye.yaw); B = [eye.x + f * .5 - c * .24, eye.z + c * .5 + f * .24]; by = eye.y - .62; slack = .34; } else { B = at(me, 0, 2.08); by = g.position.y + .56; slack = s.beat === 'pull' ? mix(.36, .015, s.tight) : s.beat === 'free' ? .05 : .36; }
      const p = strapMesh.geometry.attributes.position, dx = B[0] - A[0], dz = B[1] - A[1], n = Math.hypot(dx, dz) || 1, wx = -dz / n * .035, wz = dx / n * .035; for (let i = 0; i <= 16; i++) { const t = i / 16, x = A[0] + dx * t, z = A[1] + dz * t, y = Math.max(L.height(x, z) + .06, mix(ay, by, t) - slack * 4 * t * (1 - t)), tw = Math.sin(t * 5 + 1) * .5; p.setXYZ(i * 2, x + wx, y + .02 * tw, z + wz); p.setXYZ(i * 2 + 1, x - wx, y - .02 * tw, z - wz); } p.needsUpdate = true;
      grit.step(dt);
      if (onFoot()) { const bob = Math.sin(eye.stride / .75 * Math.PI) * .02; camera.position.set(eye.x, eye.y + bob, eye.z); camera.rotation.set(eye.pitch, eye.yaw + Math.PI, 0, 'YXZ'); }
      ui.gauge(s.beat === 'pull' ? { pedal: s.pedal, zone: s.zone(), pulling: s.pulling, wait: s.t < LEAD_IN, out: s.out } : null); ui.todo(onFoot() ? [s.dug.filter(d => d >= DIGS).length, s.strap] : null); ui.black(black);
      sound.update({ speed: s.spin * .55 + Math.abs(me.v), gas: s.pedal, depth: .02, riffle: .1, flood: 0, dead: onFoot() });
    }
    return { state: s, build, begin, again, act, release() { s.held = false; }, step, show, hide, onFoot, get grit() { return grit; } };
  };
  G.Sand = { GREEN, DIGS, WHEEL, Z_ME };
})(globalThis);
