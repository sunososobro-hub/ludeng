/* Level 1-2: the pickup has slid into the pool. You go in after it, the cold takes you, and a rope gets you out.
 * Beats: bank -> water -> door -> frozen -> under -> rope -> out -> end. main.js owns the page, the scene and the frame loop. */
(function (G) {
  const L = G.Level, { clamp, mix, smooth } = L;
  const START = { x: -14.5, z: 247, yaw: Math.PI - .12 }, CAR = { x: -12.5, y: -1.12, z: 228, yaw: -Math.PI / 2, pitch: .15, roll: -.07 };
  const DOOR = { x: -13, z: 229.6 };              // where you hang on to the driver's door
  const EYE = 1.62, FLOAT = .16, SWIM_DEPTH = 1.42; // eye height on foot, above the water when swimming, and where your feet leave the ground
  const WALK = 3.6, SWIM = 1.55, DRIFT = .42;
  const COLD_TIME = 34;                             // seconds in deep water until the cold wins even if you never reach the door
  const PULLS = 7, BREATH = 24, GRAB_ANGLE = .24, ROPE_PULLS = 13, HANG_DEPTH = -2.15;
  // Where they stand, [x, z]. The first is the one you see; the rest only ever turn up behind your back. They exist under water only.
  const BELOW = [[-13.4, 224.9], [-11.7, 225.2], [-15.2, 225.9], [-12.7, 223.2], [-14.6, 223.4], [-15.8, 224.4], [-11.1, 223.9], [-14.9, 233.9], [-12.2, 234.1]];
  const NEAREST = 3.6, FARTHEST = 5.6;                 // metres. Closer than this and you could tell what they are
  const LOOK_BACK = { x: -14.4, z: 224.6 };
  const SHORE = { x: -18.6, z: 234.5 };             // where they haul you out

  /** Colours and poses one person. The model's bones rest with no rotation, so x tips forward, y turns, z swings sideways. */
  function dress(THREE, root, { shirt, pants, skin, hair }, pose) {
    const bone = {}; root.traverse(q => { if (q.isBone) bone[q.name] = q; if (q.isMesh) { q.frustumCulled = false; const paint = m => { const c = m.clone(), n = m.name; if (n === 'Shirt') c.color.set(shirt); else if (n === 'Pants' || n === 'Socks' || n === 'Leather') c.color.set(pants); else if (n === 'Skin') c.color.set(skin); else if (n === 'Hair') c.color.set(hair); if (['Shirt', 'Pants', 'Socks', 'Leather', 'Skin', 'Hair'].includes(n)) c.color.convertSRGBToLinear(); c.roughness = .55; return c; }; q.material = Array.isArray(q.material) ? q.material.map(paint) : paint(q.material); } });
    for (const n in pose) if (bone[n]) bone[n].rotation.set(...pose[n]);
    const m = new THREE.MeshStandardMaterial({ color: hair, roughness: .5 }); m.color.convertSRGBToLinear(); const ball = new THREE.SphereGeometry(1, 22, 16);
    const lock = (x, y, z, a, b, c) => { const q = new THREE.Mesh(ball, m); q.position.set(x, y, z); q.scale.set(a, b, c); bone.head.add(q); };
    lock(0, .115, -.035, .092, .085, .115);
    return bone;
  }
  /** The man at the wheel: heavy brows and stubble painted on the skin, a worn cap, broad shoulders. */
  function rugged(THREE, root, bone) {
    const skins = {}, v = new THREE.Vector3(), box = new THREE.Box3(); root.traverse(q => { if (q.isSkinnedMesh) skins[(Array.isArray(q.material) ? q.material[0] : q.material).name] = q; });
    const iris = skins.Iris.geometry, ids = iris.index; for (let i = 0; i < ids.count; i++) box.expandByPoint(readPoint(iris.attributes.position, ids.getX(i), v));   // all parts share one list of points, so go by this part's own triangles
    const eyeY = (box.min.y + box.max.y) / 2, eyeX = (box.max.x - box.min.x) / 2 - .006, front = box.max.z;
    const g = skins.Skin.geometry = skins.Skin.geometry.clone(), P = g.attributes.position, C = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) {
      readPoint(P, i, v); const x = Math.abs(v.x), face = smooth(front - .11, front - .06, v.z) * smooth(eyeY - .20, eyeY - .13, v.y);
      const brow = face * (1 - smooth(.004, .010, Math.abs(v.y - eyeY - .021 + Math.max(0, x - eyeX) * .35))) * smooth(.008, .014, x) * (1 - smooth(eyeX + .020, eyeX + .030, x));
      const jaw = face * (1 - smooth(eyeY - .058, eyeY - .042, v.y + (x > .035 ? (x - .035) * -.9 : 0))) * (.8 + L.noise(v.x * 260, v.y * 260) * .25);
      const k = 1 - Math.min(.9, Math.max(brow * .85, jaw * .80)); C.set([k, k, k], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); skins.Skin.material.vertexColors = true; skins.Skin.material.needsUpdate = true;
    const cap = new THREE.MeshStandardMaterial({ color: '#1f2a2e', roughness: .85, side: THREE.DoubleSide }); cap.color.convertSRGBToLinear();
    const crown = new THREE.Mesh(new THREE.SphereGeometry(1, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2), cap); crown.position.set(0, .098, .004); crown.scale.set(.094, .108, .122); crown.rotation.x = -.05; bone.head.add(crown);
    const brim = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 6, 0, Math.PI, 0, Math.PI / 2), cap); brim.position.set(0, .096, .075); brim.scale.set(.078, .016, .125); brim.rotation.x = .16; bone.head.add(brim);
    const hair = new THREE.MeshStandardMaterial({ color: '#0d0b0a', roughness: .9 }); hair.color.convertSRGBToLinear(); const rest = new THREE.Vector3(); for (let b = bone.head; b && b.isBone; b = b.parent) rest.add(b.position);
    const back = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), hair); back.position.set(0, .072, -.034); back.scale.set(.0885, .105, .108); bone.head.add(back);
    for (const side of [-1, 1]) { const b = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.010, .017, .008], [.024, .024, .006], [.042, .015, -.010]].map(([x, y, z]) => new THREE.Vector3(side * (eyeX - .024 + x), eyeY + y - rest.y, front + z - rest.z))), 10, .0042, 6), hair); b.scale.set(1, 1, 1); bone.head.add(b); }
    root.scale.x *= 1.07;
  }


  G.createSink = function ({ THREE, scene, camera, mist, lead, mine, water, spray, sound, say, look, rocks, glow, ui, onEnd, onLost }) {
    const s = { beat: 'off', t: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, cold: 0, breath: 1, pulls: 0, rope: 0, black: 0, muffle: 0, stride: 0, bot: null, tries: 0 };
    let car = null, door = null, lamps = [], rope = null, crowd = [], faces = null, driver = null, head = null, bubbles = null,  clock = 0, beatHeart = 0, gasp = 0, spoken = new Set(), doorTurn = 0, hold = { x: 0, z: 0 }, lampOn = true;
    const once = (k, ...a) => { if (!spoken.has(k)) { spoken.add(k); say(...a); } }, set = b => { s.beat = b; s.t = 0; ui.act(''); };

    /** Needs the pickup model; called while 1-1 is being played. */
    function build(models) {
      car = new THREE.Group(); car.rotation.order = 'YXZ'; const body = models.pickup_body.clone(true); car.add(body); door = body.getObjectByName('door_fl');
      body.traverse(q => { if (!q.isMesh) return; const n = q.material.name; if (n === 'Headlight' || n === 'Indicator' || n === 'Taillight') { q.material = q.material.clone(); q.material.emissive.set(n === 'Headlight' ? '#ffe9b8' : n === 'Indicator' ? '#ff8a1c' : '#ff1808'); lamps.push([q.material, n]); } });
      for (const [x, z] of [[.85, 1.62], [-.85, 1.62], [.85, -1.68], [-.85, -1.68]]) { const w = models.offroad_wheel_mid.clone(true); w.position.set(x, .44, z); if (x < 0) w.rotation.y = Math.PI; car.add(w); }
      car.position.set(CAR.x, CAR.y, CAR.z); car.rotation.set(CAR.pitch, CAR.yaw, CAR.roll); scene.add(car);
      driver = models.driver; const bone = dress(THREE, driver, { shirt: '#39423a', pants: '#23282c', skin: '#c9b3a6', hair: '#15110e' }, { thL: [-1.45, 0, 0], thR: [-1.45, 0, 0], knL: [.55, 0, 0], knR: [.55, 0, 0], spine: [.10, 0, 0], shL: [-.75, 0, .35], shR: [-.75, 0, -.35], elL: [-.35, 0, 0], elR: [-.35, 0, 0] }); head = bone.head;
      driver.scale.setScalar(.88); rugged(THREE, driver, bone); driver.position.set(.40, .02, .13); car.add(driver);
      faces = createFaces(THREE, models.figure); for (let i = 0; i < BELOW.length; i++) { const g = faces.make(i); scene.add(g); crowd.push(g); }
      rope = new THREE.Group(); const mat = new THREE.MeshStandardMaterial({ color: '#d9a514', roughness: .8, emissive: '#5a4204', emissiveIntensity: .5 }), pts = Array.from({ length: 14 }, (_, i) => new THREE.Vector3(Math.sin(i * .55) * .05, i * .42, Math.cos(i * .4) * .05));
      rope.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, .017, 7), mat)); const loop = new THREE.Mesh(new THREE.TorusGeometry(.12, .018, 10, 36), mat); loop.scale.y = 1.35; loop.position.y = -.16; rope.add(loop); scene.add(rope);
      const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < p.length; i++) p[i] = (Math.random() - .5) * 7; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      bubbles = new THREE.Points(g, new THREE.PointsMaterial({ color: '#b9d6c8', size: .045, map: glow, transparent: true, opacity: .55, depthWrite: false })); bubbles.frustumCulled = false; scene.add(bubbles); hide();
    }
    function hide() { for (const o of [car, rope, bubbles, ...crowd]) if (o) o.visible = false; }
    function begin() {
      Object.assign(s, { x: START.x, z: START.z, y: L.height(START.x, START.z) + EYE, yaw: START.yaw, pitch: -.03, cold: 0, breath: 1, pulls: 0, rope: 0, black: 1, muffle: 0 }); spoken = new Set(); doorTurn = 0; car.visible = driver.visible = true; rope.visible = bubbles.visible = false; for (const g of crowd) g.visible = false; look.x = look.y = 0; set('bank');
      say('皮卡滑下去了！人還在車上！', false, 5, '後車');
    }
    /** Second try: straight back under water, no need to run there again. */
    function again() { spoken.delete('hint'); spoken.delete('rope'); s.black = 1; s.muffle = 1; s.x = hold.x; s.z = hold.z; s.y = -.4; sinkDown(); }
    function sinkDown() { set('under'); crowd.forEach((g, i) => { g.visible = false; if (BELOW[i]) g.userData.at = [...BELOW[i]]; }); s.breath = 1; s.rope = 0; rope.visible = false; bubbles.visible = true; hold = { x: s.x, z: s.z }; s.ropeYaw = s.tries % 2 ? .75 : -.75;  /* upstream: you have to turn your back on whatever is under the truck */ }

    const facing = () => { const c = Math.cos(s.pitch); return [Math.sin(s.yaw) * c, Math.sin(s.pitch), Math.cos(s.yaw) * c]; };
    function ropeAngle() { const dx = rope.position.x - s.x, dy = rope.position.y + .15 - s.y, dz = rope.position.z - s.z, n = Math.hypot(dx, dy, dz) || 1, f = facing(); return Math.acos(clamp((dx * f[0] + dy * f[1] + dz * f[2]) / n, -1, 1)); }
    const atDoor = () => Math.hypot(s.x - DOOR.x, s.z - DOOR.z) < 1.2;

    /** The one action button: Space, E, a tap or a click. */
    function act() {
      if (s.beat === 'door') {
        s.pulls++; sound.burst(.35, 330, .18); doorTurn = Math.min(.16, s.pulls * .02); s.cold = Math.min(1, s.cold + .06);
        if (s.pulls === 3) say('卡住了……再拉！', false, 2.5, '我'); if (s.pulls >= PULLS) { doorTurn = .2; set('frozen'); $say(); }
      } else if (s.beat === 'under' && rope.visible && ropeAngle() < GRAB_ANGLE) { set('rope'); s.pulls = 0; sound.burst(.3, 900, .15); s.fromX = s.x; s.fromY = s.y; s.fromZ = s.z; }
      else if (s.beat === 'rope') { s.pulls++; s.rope = Math.min(1, s.rope + 1 / ROPE_PULLS); sound.burst(.16, 600, .2); }
    }
    const $say = () => say('', false, 0);

    function step(dt, move) {
      s.t += dt; clock += dt; if (s.bot) move = s.bot(s) || move;
      const depth = L.depth(s.x, s.z), swim = depth > SWIM_DEPTH;
      s.yaw -= look.dx; look.dx = 0; s.pitch = clamp(s.pitch - look.dy, -1.35, 1.35); look.dy = 0;
      if (s.beat === 'bank' || s.beat === 'door') {
        const slow = (swim ? SWIM : WALK * mix(1, .34, smooth(.12, 1.2, depth))) * mix(1, .55, s.cold), f = [Math.sin(s.yaw), Math.cos(s.yaw)];
        let vx = (f[0] * move.y - f[1] * move.x) * slow, vz = (f[1] * move.y + f[0] * move.x) * slow;
        if (depth > .3) { const k = L.riverSlope(s.z), n = Math.hypot(k, 1), d = DRIFT * smooth(.3, 1.3, depth); vx -= k / n * d * .5; vz -= d / n; }
        if (s.beat === 'door') { vx += (DOOR.x - s.x) * 3; vz += (DOOR.z - s.z) * 3; }     // hanging on to the handle
        s.x = clamp(s.x + vx * dt, -28, 20); s.z = clamp(s.z + vz * dt, 205, 275);
        for (const r of rocks) { const dx = s.x - r.x, dz = s.z - r.z, q = Math.hypot(dx, dz), m = r.r + .4; if (q < m && q > .01) { s.x = r.x + dx / q * m; s.z = r.z + dz / q * m; } }
        for (const c of [[CAR.x, CAR.z, 2.95, 1.1], [lead.group.position.x, lead.group.position.z, 1.4, 2.3], [mine.group.position.x, mine.group.position.z, 1.4, 2.3]]) {
          const dx = s.x - c[0], dz = s.z - c[1], a = c[2] + .3 - Math.abs(dx), b = c[3] + .3 - Math.abs(dz); if (a > 0 && b > 0) { if (a < b) s.x += Math.sign(dx) * a; else s.z += Math.sign(dz) * b; } }
        const ground = L.height(s.x, s.z) + EYE, want = swim ? Math.max(ground, FLOAT + Math.sin(clock * 2.3) * .045) : Math.max(ground, FLOAT); s.y += (want - s.y) * Math.min(1, dt * 7);
        const v = Math.hypot(vx, vz) * (Math.hypot(move.x, move.y) > .1 ? 1 : 0); s.stride += v * dt; if (!swim && s.stride > 1.5) { s.stride = 0; sound.burst(depth > .08 ? .22 : .10, depth > .08 ? 1300 : 480, depth > .08 ? .35 : .13); }
        if (depth > .05 && v > .3 && Math.random() < dt * 14) spray.add(s.x + f[0] * .5 + (Math.random() - .5), .03, s.z + f[1] * .5 + (Math.random() - .5), f[0] * .7, .8 + Math.random(), f[1] * .7, .06 + Math.random() * .08);
        if (depth > .6) { s.cold = Math.min(1, s.cold + dt / COLD_TIME); once('cold', '嘶——好冰！', false, 2.6, '我'); if ((gasp -= dt) < 0) { gasp = mix(2.4, 1, s.cold); sound.breath(.22, .5); } }
        if (s.beat === 'bank' && s.t > 6) once('go', '他在駕駛座，去拉車門！', false, 5, '岸上');
        if (s.beat === 'bank' && swim) once('push', '水在推你，往上游一點游！', false, 4, '岸上');
        if (s.beat === 'bank' && atDoor()) { set('door'); s.pulls = 0; spoken.add('go'); $say(); } else if (s.beat === 'door') ui.act('拉車門');
        if (s.beat === 'bank' && s.cold >= 1) set('frozen');
      } else if (s.beat === 'frozen') {                                                    // nothing you press does anything any more
        s.muffle = smooth(0, .35, s.t); s.cold = 1; s.y += (mix(FLOAT - .02, -.42, smooth(1.4, 3.4, s.t)) - s.y) * Math.min(1, dt * 3); s.z += dt * .12; s.pitch += (.12 - s.pitch) * dt;
        if (s.t > 3.6) sinkDown();
      } else if (s.beat === 'under') {
        s.y += (HANG_DEPTH - s.y) * Math.min(1, dt * .55); s.x += Math.sin(clock * .7) * .03 * dt; s.breath = Math.max(0, s.breath - dt / BREATH); s.muffle = 1;
        const a = s.ropeYaw, drop = smooth(4.2, 7, s.t); if (s.t > 4.2) { if (!rope.visible) { rope.visible = true; sound.burst(.5, 420, .5); } rope.rotation.y = a; rope.position.set(s.x + Math.sin(a) * 1.25 + Math.sin(clock * .9) * .10, mix(.3, s.y + .12, drop), s.z + Math.cos(a) * 1.25 + Math.cos(clock * .7) * .10); }
        if (s.t > 5) once('rope', '抓……繩……子……', false, 3.5, '上面'); if (s.t > 10) once('hint', ui.touch() ? '滑動看旁邊，找黃色的繩子。' : '拖曳滑鼠看旁邊，找黃色的繩子。', false, 5, '提示');
        if (rope.visible) ui.act(ropeAngle() < GRAB_ANGLE ? '抓住繩子' : ''); if (s.breath <= 0) { s.tries++; set('lost'); onLost(); }
      } else if (s.beat === 'rope') {
        s.rope = Math.max(0, s.rope - dt * .035); const e = smooth(0, 1, s.rope), up = smooth(0, .55, s.rope), gx = mix(s.fromX, SHORE.x, smooth(.3, 1, e)), gz = mix(s.fromZ, SHORE.z, smooth(.3, 1, e)), k = Math.min(1, dt * 5);
        s.x += (gx - s.x) * k; s.z += (gz - s.z) * k; s.y += (Math.max(mix(s.fromY, FLOAT, up), L.height(s.x, s.z) + .85) - s.y) * k; s.pitch += (.08 - s.pitch) * dt * 1.5; rope.rotation.y = s.yaw;
        rope.position.set(s.x + Math.sin(s.yaw) * .8, s.y - .2, s.z + Math.cos(s.yaw) * .8); const was = s.muffle; s.muffle = s.y < .02 ? 1 : Math.max(0, s.muffle - dt * 2.5); if (was === 1 && s.muffle < 1) { sound.burst(.8, 1500, .9); sound.breath(.6, 1.1); say('拉！繼續拉！', false, 3, '岸上'); }
        ui.act('拉繩子'); s.breath = Math.min(1, s.breath + (s.muffle < 1 ? dt * .3 : 0)); s.cold = s.muffle < 1 ? Math.max(.45, s.cold - dt * .1) : s.cold; if (s.rope >= .995) { set('out'); rope.visible = bubbles.visible = driver.visible = false; }
      } else if (s.beat === 'out') {
        s.muffle = 0; const y = L.height(s.x, s.z) + .46; s.y += (y - s.y) * Math.min(1, dt * 3); s.cold = Math.max(.25, s.cold - dt * .05);
        if (s.t < 9 && (gasp -= dt) < 0) { gasp = 1.25; sound.breath(.5, .7); }
        const to = Math.atan2(LOOK_BACK.x + .9 - s.x, LOOK_BACK.z - s.z), d = Math.atan2(Math.sin(to - s.yaw), Math.cos(to - s.yaw)); s.yaw += d * Math.min(1, dt * 1.1); s.pitch += (.02 - s.pitch) * Math.min(1, dt * 1.1);   // you look back at the water
        if (s.t > 1) once('o1', '他沒事！車上的都上來了！', false, 3.6, '岸上'); if (s.t > 5.6) once('o2', '……水裡有東西。', false, 2.4, '我'); if (s.t > 8.6) once('o3', '什麼東西？沒有啊。', false, 2.8, '岸上'); if (s.t > 13) { set('end'); onEnd(); }
      }
      s.black = s.beat === 'end' ? 0 : Math.max(0, s.black - dt * .7);
    }

    /** Pictures and sound for this frame. Returns the eye, and how the air or the water looks. */
    function show(dt, time) {
      const shiver = s.cold * .006 * (s.beat === 'under' ? .4 : 1), bob = s.beat === 'bank' && L.depth(s.x, s.z) < SWIM_DEPTH ? Math.sin(s.stride / 1.5 * Math.PI * 2) * .025 : 0;
      camera.position.set(s.x, s.y + bob, s.z); camera.rotation.set(s.pitch + (Math.random() - .5) * shiver, s.yaw + Math.PI + (Math.random() - .5) * shiver, s.beat === 'under' ? Math.sin(time * .5) * .09 : s.beat === 'out' ? .10 * (1 - smooth(1, 6, s.t)) : 0, 'YXZ');
      car.position.y = CAR.y + Math.sin(time * 1.1) * .025; car.rotation.z = CAR.roll + Math.sin(time * .8) * .012; if (door) door.rotation.y = -doorTurn; if (head) head.rotation.y += ((s.beat === 'door' ? 1.15 : s.beat === 'bank' ? .5 + Math.sin(time * 1.7) * .4 : .2) - head.rotation.y) * Math.min(1, dt * 4);
      const blink = time % .9 < .5, flicker = s.beat === 'out' ? (s.t < 5 ? 1 : s.t < 5.3 ? 0 : s.t < 8 ? 1 : 0) : 1; if (lampOn !== !!flicker && s.beat === 'out') sound.burst(.05, 3000, .06); lampOn = !!flicker;
      for (const [m, n] of lamps) m.emissiveIntensity = flicker * (n === 'Indicator' ? (blink ? 2.2 : .05) : n === 'Headlight' ? 1.6 : 1.2);
      // it stands there only while nobody could be sure of it
      faces.turn(time);
      if (s.beat === 'under' || s.beat === 'rope' && s.y < -.1) crowd.forEach((g, i) => {      // closer, and more of them, only while you look away; stare at one and it backs off into the murk
        const at = g.userData.at, dx = at[0] - s.x, dz = at[1] - s.z, n = Math.hypot(dx, dz), look = Math.cos(s.yaw - Math.atan2(dx, dz)), seen = look > .30;
        if (s.beat === 'under') {
          if (i ? !seen && s.t > 3.5 + i * .55 : s.t > 1.6) g.visible = true;
          const go = !g.visible || s.t < 4 ? 0 : !seen && n > NEAREST + i % 4 * .3 ? -.7 : look > .93 && n < FARTHEST ? .45 : 0; if (go) { const x = at[0] + dx / n * dt * go, z = at[1] + dz / n * dt * go; if (go < 0 || L.height(x, z) < -2.6) { at[0] = x; at[1] = z; } }
        }
        g.position.set(at[0], Math.max(L.height(at[0], at[1]), HANG_DEPTH - 1.36) + (i % 3 === 2 ? .18 + Math.sin(time * .5 + i) * .08 : 0), at[1]); g.rotation.set(0, Math.atan2(-dx, -dz) + (faces.turned[i] ? 2.7 : 0) + Math.sin(time * .3 + i) * .06, Math.sin(time * .6 + i * 2) * .04);
      });
      else if (s.beat !== 'lost') for (const g of crowd) g.visible = false;
      if (bubbles.visible) { const p = bubbles.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * (.12 + i % 7 * .03); if (y > 3.5) y -= 7; p.setY(i, y); } p.needsUpdate = true; bubbles.position.set(s.x, Math.min(s.y, -3.6), s.z); }
      if (s.muffle > .3 && s.beat !== 'rope' && (beatHeart -= dt) < 0) { beatHeart = s.beat === 'under' ? mix(1.25, .8, s.breath) : .8; sound.heart(); }
      sound.muffle(s.muffle); const depth = L.depth(s.x, s.z); sound.update({ speed: 0, gas: 0, depth: Math.max(.25, depth), riffle: .5, flood: 0, dead: true });
      ui.veil(clamp(Math.max(s.cold * .55 * (s.beat === 'end' ? .4 : 1), s.beat === 'under' ? 1 - s.breath * .75 : 0), 0, 1), Math.max(s.black, s.beat === 'under' ? smooth(.12, 0, s.breath) : 0));
      return s.y < -.03 ? 'water' : 'air';
    }
    return { state: s, crowd, build, begin, again, act, step, show, hide, ready: () => !!car };
  };
})(globalThis);
