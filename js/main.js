/* Ties the level together: loading, the frame loop, the radio lines, stalling and trying again. */
(async function () {
  const L = Level, D = Drive, W = Water, P = Partmoor, $ = s => document.querySelector(s), { clamp, mix, smooth } = L;
  const GAME = 'ludeng';                    // meshmoor's games/ludeng/version.json decides which models players get
  const ONLINE = 'https://raw.githubusercontent.com/sunososobro-hub/ludeng/main/tuning.json';   // see README: change it without a deploy
  const EYE = [.36, 1.50, -.21], FOG_CLEAR = [8, 360], REACH = [190, 150, 115], VIEW = [1, .8, .6], FOG_LOST = [2, 34], FINISH_Z = 290, ZONE = 40;
  const q = new URLSearchParams(location.search), canvas = $('#view');

  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) {   // no 3D on this device: say so, or the loading screen would wait forever
    loading.fail(); const line = $('.pm-load .m'), tell = t => { if (line) line.textContent = t; }; tell('這個瀏覽器開不了 3D 畫面，換 Chrome 或 Safari 試試。');
    if (q.has('info')) { window.createImageBitmap = undefined; const models = await World.openModels(THREE, { game: GAME }); await Promise.allSettled(Object.keys(World.FILES).map(n => models.load(n))); tell(`沒有 3D。模型：R2 ${models.count.r2} 個，內建 ${models.count.local} 個`); }
    return;
  }
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMappingExposure = .92;
  P.filmColor(THREE, renderer, { saturation: .92, curve: .28 }); P.layeredHaze(THREE);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .06, 520);
  const mist = new THREE.Color('#b3bfbf'), zenith = new THREE.Color('#99a6a8');   // three.js mixes fog in after the colour grade, so these are plain screen colours
  scene.fog = new THREE.Fog(mist.getHex(), ...FOG_CLEAR);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(480, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: mist }, b: { value: zenith }, k: { value: 0 } },
    vertexShader: 'varying float y; void main(){ y=normalize(position).y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b; uniform float k; varying float y; void main(){ gl_FragColor=vec4(mix(a,b,smoothstep(.12,.8,y)*(1.-k)),1.); }' }));
  sky.renderOrder = -5; scene.add(sky);
  scene.add(new THREE.HemisphereLight(0xdfe8ea, 0x4c5247, .95)); const sun = new THREE.DirectionalLight(0xfff6e8, .62); sun.position.set(-30, 80, -25); scene.add(sun);
  { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying float y; void main(){ y=normalize(position).y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float y; void main(){ gl_FragColor=vec4(mix(vec3(.05,.07,.055),vec3(.55,.61,.62),smoothstep(-.05,.45,y)),1.);\n#include <encodings_fragment>\n}' })));
    const pm = new THREE.PMREMGenerator(renderer), tone = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; scene.environment = pm.fromScene(s).texture; renderer.toneMapping = tone; pm.dispose(); }

  // --- models
  loading.step('models'); window.createImageBitmap = undefined;   // makes the loader use plain <img>, which strict pages allow
  const models = await World.openModels(THREE, { game: GAME, base: q.get('models') || undefined }), m = {}, pics = new THREE.TextureLoader();
  const picture = f => new Promise((ok, bad) => pics.load('models/base/textures/ground/' + f, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; ok(t); }, undefined, bad)), tex = {};
  const tuning = P.loadConfig({ files: ['tuning.json', q.has('test') && !q.has('online') ? null : ONLINE], section: 'feel', limits: TuneLimits, timeoutMs: 4000 });   // the online file wins; tests stay with the local one
  try {
    await Promise.all([...Object.keys(World.FILES).filter(n => !World.LATER.includes(n)).map(async n => { m[n] = await models.load(n); }), picture('gravel_1024_c.webp').then(t => { t.encoding = THREE.sRGBEncoding; tex.c = t; }), picture('gravel_1024_n.webp').then(t => { tex.n = t; })]);
  } catch (e) { console.error(e); loading.fail(); return; }
  Object.assign(Tune, await tuning); loading.step('build'); await new Promise(r => setTimeout(r, 30));

  // --- valley
  scene.add(World.ground(THREE, tex));
  const zones = new Map(), zoneOf = z => { const k = Math.floor(z / ZONE); if (!zones.has(k)) { const g = new THREE.Group(); g.userData.z = (k + .5) * ZONE; zones.set(k, g); scene.add(g); } return zones.get(k); };
  const slopes = new Map(), slopeOf = z => { if (!slopes.has(z)) { const g = new THREE.Group(); g.userData.z = z; slopes.set(z, g); scene.add(g); } return slopes.get(z); };
  const batch = P.createBatch(THREE, { light: i => i.tint }), rocks = World.plant({ add: (n, o) => batch.add(n, /^forest/.test(n) ? { ...o, parent: slopeOf(o.z) } : o) }, zoneOf);
  for (const n of batch.names()) batch.build(n, World.parts(m[n]).map(p => { p.material.envMapIntensity = .5; if (p.material.alphaTest) p.material.side = THREE.DoubleSide; return p; }));
  const noise = W.noiseTexture(THREE), water = W.createWater(THREE, noise), rain = W.createRain(THREE), spray = W.createSpray(THREE); scene.add(water.mesh, rain.mesh, spray.mesh);

  // --- trucks
  const lead = World.truck(THREE, m, { paint: '#e0a512' }), mine = World.truck(THREE, m, { paint: '#34474a', inside: true }); scene.add(lead.group, mine.group);
  const drops = W.dropMaterial(THREE); mine.glass.traverse(o => { if (o.isMesh) { o.material = drops.material; o.renderOrder = 5; } });
  mine.cockpit.traverse(o => { if (o.isMesh && o.material.name === 'GaugeLight') { o.material.emissive.set('#ffb45a'); o.material.emissiveIntensity = .8; } });
  const seat = new THREE.Group(); seat.rotation.order = 'YXZ'; seat.position.set(...EYE); seat.add(camera); mine.group.add(seat); camera.rotation.order = 'YXZ';
  const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.25, '#ffffff88'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const tails = [-.6, .6].map(x => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#e01406', depthWrite: false, fog: false, transparent: true })); s.position.set(x, 1.03, -1.86); s.scale.setScalar(.6); s.renderOrder = 1; lead.group.add(s); return s; });
  const shade = [lead, mine].map(() => { const s = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 5.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glow, color: 0, transparent: true, opacity: .75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); s.renderOrder = -2; scene.add(s); return s; });

  // --- state
  const me = D.createPlayer(), him = D.createLead(), sound = createSound(), pause = P.createPause({ audio: () => sound.context, onChange: p => { if (p && mode === 'drive') { timing?.frame(null); panel('pause'); } } });
  const tell = (name, label) => window.gameStats?.event(name, label);   // 匿名統計，沒載到就算了
  let part = 1, level = 0, mode = 'start', time = 0, lost = 0, tries = 0, crossing = -1, stallT = 0, splash = 0, look = { x: 0, y: 0, idle: 9, dx: 0, dy: 0 }, shake = 0, wetBefore = false, zoneShown = '';
  const said = new Set(), body = { a: { y: 0, p: 0, r: 0, vy: 0, vp: 0, vr: 0 }, b: { y: 0, p: 0, r: 0, vy: 0, vp: 0, vr: 0 } };

  // --- words
  const TEXT = {
    start: { h: '跟緊前車，別開進深水', p: '黃色越野車認得路，水面看不出深淺，照它開過的地方走。跟丟了會起霧。', go: '出發', keys: 1 },
    stall: { h: '熄火了', p: '開進深水，引擎淹了。照前車開過的地方走。', go: '再過一次' },
    pause: { h: '暫停', p: '', go: '繼續', keys: 1 },
    end: { h: '過溪了', p: '', go: '下車' },
    under: { h: '沒抓到', p: '繩子從旁邊下來。轉頭找黃色的，看著它再抓。', go: '再一次' },
    end2: { h: '上岸了', p: '要不是那條繩子，先沉下去的會是你。', go: '繼續' },
    dug: { h: '陷到底了', p: '輪子整個埋進沙裡。輕輕踩就好，空轉只會越挖越深。', go: '再一次' },
    end3: { h: '出來了', p: '', go: '從頭再來' } };
  const device = P.createScreen({ onChange() { resize(); thumb(); } });   // computer, upright phone or sideways phone; also told when the phone is turned
  const button = P.placeAction($('#act'), { side: 'center', right: Tune.buttonRight, bottom: Tune.buttonUp, avoid: [$('#gauge'), $('#say')] }), thumb = () => { button.side = part === 3 || part === 2 && device.touch ? 'right' : 'center'; };
  function panel(name) { const t = TEXT[name]; $('#panel').hidden = !t; $('#hud').classList.toggle('on', !t); if (!t) return; $('#panel h1').textContent = t.h; $('#text').textContent = t.p; $('#text').hidden = !t.p; $('.go').textContent = t.go; $('#back').hidden = name !== 'pause' || part > 1; $('#skip').hidden = name !== 'start' || !seen('1-2'); $('#skip3').hidden = name !== 'start' || !seen('1-3');
    $('#keys').textContent = !t.keys ? '' : part > 1 ? (device.touch ? '左手滑動走路，在車上往前推是油門。右手滑動看旁邊，黃色按鈕是動作。' : 'W A S D 走路，在車上 W 是油門。拖曳滑鼠看旁邊，空白鍵是動作。') : device.touch ? '左手拇指按住滑動：往前是油門，往後倒車，左右轉彎。右手滑動看旁邊。' : 'W 油門、S 倒車、A D 轉彎，方向鍵也可以，R 回到溪邊。按住滑鼠拖曳看旁邊。'; $('.go').focus({ preventScroll: true }); }
  const save = P.createSave(GAME), seen = n => save.get(n, false), reached = n => save.set(n, true);
  let sayTimer = 0, idle = 0;
  function say(text, warn = false, sec = 4.2, who = '前車') { if (!text) { $('#say').className = ''; sayTimer = 0; return; } $('#say b').textContent = warn ? '危險' : who; $('#say span').textContent = text; $('#say').className = warn ? 'on warn' : 'on'; sayTimer = sec; if (!warn && (who === '前車' || who === '後車')) sound.radio(); }
  const once = (key, ...a) => { if (!said.has(key)) { said.add(key); say(...a); } };

  function begin(n) { crossing = n; D.restart(me, him, n); lost = 0; stallT = 0; splash = 0; look.x = look.y = 0; spray.clear(); for (const k of ['a', 'b']) Object.assign(body[k], { vy: 0, vp: 0, vr: 0, fresh: true }); for (const k of [...said]) if (/^(deep|lost)/.test(k)) said.delete(k); }
  function press() {
    sound.start();
    if (mode === 'drive' && pause.paused) { pause.resume(); panel(); return; }
    if (mode === 'end') { toPart2(); return; }
    if (mode === 'under') { mode = 'drive'; sink.again(); panel(); return; }
    if (mode === 'end2') { toPart3(); return; }
    if (mode === 'dug') { mode = 'drive'; sand.again(); panel(); return; }
    if (mode === 'end3') toPart1();
    if (mode === 'stall') { mode = 'drive'; begin(crossing); say('慢慢來，看我車尾。'); }
    else if (mode === 'start' || mode === 'end3') { mode = 'drive'; said.clear(); tries = 0; time = 0; begin(-1); once('go', '水太濁，看不出深淺，跟著我的水痕走。'); }
    panel();
  }
  function setAct(t) { const b = $('#act'); if (b.textContent !== t) b.textContent = t; if (b.hidden !== !t) b.hidden = !t; }
  // --- level 1-2
  const sink = createSink({ THREE, scene, camera, mist, lead, mine, water, spray, sound, say, look, rocks, glow, onEnd() { mode = 'end2'; tell('level', '上岸'); panel('end2'); }, onLost() { mode = 'under'; panel('under'); },
    ui: { touch: () => device.touch, act: setAct, veil(v, b) { $('#veil').style.opacity = v.toFixed(2); $('#black').style.opacity = b.toFixed(2); } } });
  const later = Promise.all(World.LATER.map(async n => { m[n] = await models.load(n); })).then(() => { sink.build(m); });
  async function toPart2() {
    reached('1-2');
    $('#black').style.opacity = 1; panel(); $('#hud').classList.add('foot'); try { await later; await warmup.run(); } catch (e) { console.error(e); $('#black').style.opacity = 0; mode = 'end'; TEXT.end.p = '下一關載不到，可能斷線了。重新整理再試一次。'; panel('end'); return; }
    part = 2; mode = 'drive'; thumb(); mine.outside(true); scene.add(camera); spray.clear(); lost = 0;
    for (const [o, v, b, sh, x, z, yaw] of [[him, lead, body.a, shade[0], -9.5, 257, .5], [me, mine, body.b, shade[1], -17, 254, .15]]) { Object.assign(o, { x, z, yaw, v: 0, steer: 0 }); Object.assign(b, { vy: 0, vp: 0, vr: 0, fresh: true }); settle(o, b, v, sh, 1 / 60); }
    him.s = 0; sink.begin();
  }
  // --- level 1-3
  const settleBoth = () => { settle(him, body.a, lead, shade[0], show.dt || 1 / 60); settle(me, body.b, mine, shade[1], show.dt || 1 / 60); };
  const sand = createSand({ THREE, scene, camera, lead, mine, me, him, bodyMe: body.b, bodyHim: body.a, sound, say, look, rocks, onEnd() { mode = 'end3'; tell('end', 'win'); TEXT.end3.p = `第一章，完。${digs ? `陷到底 ${digs} 次，最後還是出來了。` : '一次都沒陷到底。'}`; panel('end3'); }, onLost() { mode = 'dug'; digs++; panel('dug'); },
    ui: { act: setAct, touch: () => device.touch, black(b) { $('#black').style.opacity = b.toFixed(2); },
      cab(on) { mine.outside(!on); if (on) seat.add(camera); else scene.add(camera); },
      gauge(g) { const e = $('#gauge'); if (e.hidden !== !g) e.hidden = !g; if (!g) return; $('#needle').style.left = (g.pedal * 100).toFixed(1) + '%'; $('#done').style.width = (g.out * 100).toFixed(1) + '%'; const t = g.zone === 'over' ? '太重，放掉！' : g.wait ? '等繩子拉緊' : g.pulling ? '拉！輕踩' : '放掉，等一下', c = g.zone === 'over' ? 'over' : g.pulling && !g.wait ? 'now' : ''; const w = $('#cue'); if (w.textContent !== t) w.textContent = t; if (e.className !== c) e.className = c; },
      todo(a) { const e = $('#todo'), t = a ? `${a[0] === 4 ? '✓' : ''}挖輪子 ${a[0]}/4　${a[1] === 2 ? '✓繩子掛好了' : a[1] ? '繩子拿到了，掛到自己車頭' : '掛繩子'}` : ''; if (e.textContent !== t) e.textContent = t; if (e.hidden !== !a) e.hidden = !a; } } });
  let digs = 0;
  function toPart3() {
    reached('1-3'); part = 3; mode = 'drive'; digs = 0; thumb(); sink.hide(); sound.muffle(0); setAct(''); $('#veil').style.opacity = 0; $('#hud').classList.add('foot'); lost = 0; splash = 0; spray.clear(); water.u.uTrailOn.value = 0; sand.begin(); panel();
  }
  function toPart1() { part = 1; thumb(); sand.hide(); $('#gauge').hidden = $('#todo').hidden = true; sink.hide(); sound.muffle(0); mine.outside(false); seat.add(camera); $('#veil').style.opacity = $('#black').style.opacity = 0; $('#hud').classList.remove('foot'); $('#act').hidden = true; }
  $('#skip').onclick = () => { sound.start(); toPart2(); }; $('#skip3').onclick = () => { sound.start(); toPart3(); }; $('#act').onpointerdown = e => { e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ } if (mode === 'drive' && !pause.paused) (part === 3 ? sand : sink).act(); };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) $('#act').addEventListener(n, () => sand.release()); addEventListener('blur', () => sand.release());
  addEventListener('keydown', e => { if (part > 1 && mode === 'drive' && !pause.paused && !e.repeat && (e.code === 'Space' || e.code === 'KeyE')) { e.preventDefault(); (part === 3 ? sand : sink).act(); } });
  function goBack() { if (mode !== 'drive' || part > 1) return; sound.start(); if (pause.paused) pause.resume(); begin(crossing); idle = 0; panel(); say('好，從這裡再來。'); }
  $('#back').onclick = goBack; $('.go').onclick = press; $('#pause').onclick = () => pause.add('menu');
  addEventListener('blur', () => { if (!device.touch && mode === 'drive' && !q.has('test')) pause.add('blur'); });   // keys go elsewhere now: say so instead of ignoring them
  addEventListener('keydown', e => { if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey) goBack(); else if (e.code === 'Escape' || e.code === 'KeyP') { if (mode !== 'drive') return; pause.paused ? press() : pause.add('menu'); } });
  const input = P.createInput(canvas, { pointerLock: false, leftFrac: .5, touchLook: Tune.lookTouch, mouseLook: Tune.lookMouse, onTap(x, y) { if (part === 2 && mode === 'drive' && !pause.paused) sink.tap(x, y, device.width, device.height); }, onLook(dx, dy) { if (part === 2 || part === 3 && sand.onFoot()) { look.dx += dx; look.dy += dy; return; } look.x = clamp(look.x - dx, -1.9, 1.9); look.y = clamp(look.y - dy, -.5, .45); look.idle = 0; } });

  // --- placing a truck on the ground, on springs
  const bump = (x, z) => L.height(x, z) + L.noise(x * 1.7, z * 1.7) * .035 + L.noise(x * .8 + 5, z * .8) * .04;
  function settle(o, s, view, shadow, dt) {
    const f = [Math.sin(o.yaw), Math.cos(o.yaw)], at = (a, b) => bump(o.x + f[0] * b + f[1] * a, o.z + f[1] * b - f[0] * a), h = [at(.8, 1.2), at(-.8, 1.2), at(.8, -1.15), at(-.8, -1.15)];
    const mean = (h[0] + h[1] + h[2] + h[3]) / 4, y = Math.max(-1.1, mean + Math.max(0, -mean - .8) * .6), p = -Math.atan((h[0] + h[1] - h[2] - h[3]) / 4.7), r = Math.atan((h[0] + h[2] - h[1] - h[3]) / 3.2);
    if (s.fresh || s.fresh === undefined) { Object.assign(s, { y, p, r, fresh: false }); }
    for (const [k, v, to] of [['y', 'vy', y], ['p', 'vp', p], ['r', 'vr', r]]) { s[v] += ((to - s[k]) * 95 - s[v] * 11) * dt; s[k] += s[v] * dt; }
    view.group.position.set(o.x, s.y, o.z); view.group.rotation.set(s.p, o.yaw, s.r);
    for (const w of view.wheels) { w.spin.rotation.x = o.rolled / .44; if (w.front) w.turn.rotation.y = -(o.steer || 0); }
    shadow.position.set(o.x, mean + .04, o.z); shadow.rotation.set(p, o.yaw, r, 'YXZ'); shadow.visible = mean > .02;
  }
  function wheelsSpray(o, dt, rate) {
    const v = Math.abs(o.v); if (v < .8) return; const fx = Math.sin(o.yaw), fz = Math.cos(o.yaw);
    for (const [a, b] of [[.95, 1.25], [-.95, 1.25], [.95, -1.2], [-.95, -1.2]]) { const x = o.x + fx * b + fz * a, z = o.z + fz * b - fx * a, d = L.depth(x, z); if (d < .04 || Math.random() > rate * dt * v) continue;
      const out = Math.sign(a) * (.5 + Math.random() * 1.1), up = 1 + Math.random() * (.5 + v * .38); spray.add(x, .05, z, fz * out - fx * v * .2, up, -fx * out - fz * v * .2, .10 + Math.random() * .22); }
  }

  function step(dt) {                                              // one fixed step of the game
    if (part === 2) { if (mode === 'drive') sink.step(dt, input.move); return; }
    if (part === 3) { if (mode === 'drive') sand.step(dt, input.move); return; }
    const mv = input.move, driving = mode === 'drive', drive = { turn: driving ? clamp(mv.x * 1.4, -1, 1) : 0, gas: driving ? clamp(mv.y * 1.4, -1, 1) : 0 };
    if (G_bot && driving) Object.assign(drive, G_bot(me, him));
    time += driving ? dt : 0; if (driving || mode === 'stall') D.stepPlayer(me, drive, dt, rocks, him); if (driving) D.stepLead(him, me, dt, time > .8 || crossing >= 0);
    if (mode === 'end') { me.v *= Math.pow(.2, dt); me.x += Math.sin(me.yaw) * me.v * dt; me.z += Math.cos(me.yaw) * me.v * dt; }
    lost += clamp((driving ? D.lostTarget(him.gap) : lost) - lost, -.45 * dt, .3 * dt);
    step.gas = Math.abs(drive.gas);
    if (me.hit > .8) { sound.burst(.5, 260, .3); shake = Math.min(1, me.hit * .2); }
    const wet = me.depth > .06; if (wet && !wetBefore) { sound.burst(.3, 1100, .7); splash = Math.max(splash, Math.abs(me.v) * .09); } wetBefore = wet;
    if (me.depth > .5 && Math.abs(me.v) > 1) splash = Math.max(splash, .55); splash = Math.max(0, splash - dt * .55); shake = Math.max(0, shake - dt * 2.5);
    if (!driving) { if (mode === 'stall' && (stallT += dt) > 1.7 && $('#panel').hidden) panel('stall'); return; }
    const g = L.CROSSINGS.findLastIndex ? L.CROSSINGS.findLastIndex(c => him.gate >= c + 0 && me.z > L.GATES[c] - 16) : 0; if (g > crossing) crossing = g;
    if (g >= 0) once('c' + g, ['要下水了，油門穩住，別停在水裡。', '兩邊都很深，別偏出去。', '這段要彎兩次，照我的路線。'][g]);
    if (lost > .45) once('lost', him.passed ? '你開過頭了，我在後面。' : '看不到你了，往前找我的尾燈。'); else if (lost < .08) said.delete('lost');
    if (him.blocked > .4) once('block', '你擋到我了，讓一下。'); else if (!him.blocked) said.delete('block');
    idle = Math.abs(me.v) > .4 ? 0 : idle + dt; if (idle > 9) { idle = 0; say(device.touch ? '左手拇指往上推就會走。卡住就按暫停，選「回到溪邊」。' : '按 W 往前開。卡住就按 R，回到溪邊重來。', false, 6); }
    if (me.flood > .1 && !me.dead) once('deep', '太深了，快倒車！', true, 2.5); else if (me.flood === 0) said.delete('deep');
    if (me.dead) { mode = 'stall'; tries++; stallT = 0; sound.burst(.6, 500, 1.2); $('#say').className = ''; }
    else if (me.z > FINISH_Z) { mode = 'end'; tell('level', '過溪'); TEXT.end.p = `三段水都過了，花了 ${Math.round(time)} 秒${tries ? `，熄火 ${tries} 次` : '，一次都沒熄火'}。`; say('好，都過來了。'); setTimeout(() => mode === 'end' && panel('end'), 1800); }
  }
  let G_bot = null;

  const nGlass = new THREE.Vector3(0, .386, .923), nWheel = new THREE.Vector3(0, -.49, .87); let clock = 0;
  const UNDER = { fog: new THREE.Color('#12302a'), near: .1, far: 6 }, DUSK = new THREE.Color('#93a0a2');
  function ambience(eye, reach) {                                  // sky, rain, water and what is worth drawing around the eye
    sky.position.copy(eye); rain.u.uC.value.copy(eye); rain.u.uT.value = clock; water.u.uT.value = clock;
    for (const g of slopes.values()) g.visible = part > 1 || g.userData.z > eye.z - 62; for (const g of zones.values()) g.visible = part > 1 ? Math.abs(g.userData.z - eye.z) < 130 : g.userData.z > eye.z - 60 && g.userData.z < eye.z + reach;
    if (sayTimer > 0 && (sayTimer -= ambience.dt) <= 0) $('#say').className = '';
  }
  function show2(dt) {
    clock += dt; ambience.dt = dt; const where = sink.show(dt, clock), wet = where === 'water'; spray.step(dt); scene.fog.color.copy(wet ? UNDER.fog : DUSK); scene.fog.near = wet ? UNDER.near : 4; scene.fog.far = wet ? UNDER.far : 170 * mix(1, .8, level / 2);
    sky.material.uniforms.a.value = scene.fog.color; sky.material.uniforms.k.value = 1; rain.mesh.visible = !wet; renderer.toneMappingExposure = wet ? .55 : .76;
    const p = sink.state; water.u.uCarA.value.set(-12.5, 228, -1, 0); water.u.uCarB.value.set(p.x, -999, 0, 1); water.u.uWake.value.set(.35, 0); water.u.uTrailOn.value = 0;
    for (const t of tails) t.material.opacity = .5; ambience(show.v.copy(camera.position), 130);
  }
  function cabView(dt, buzz) {                                     // the driver's eye, the wheel and the wipers
    look.idle += dt; if (look.idle > .9 && Math.abs(me.v) > .6) { const k = Math.exp(-dt * 2.6); look.x *= k; look.y *= k; }
    seat.rotation.set(0, Math.PI, 0); camera.rotation.set(-.10 + look.y - body.b.vp * .02 + (Math.random() - .5) * shake * .05, look.x - .05 + clamp(me.steer * .32, -.2, .2), -body.b.r * .25); camera.position.set((Math.random() - .5) * buzz, (Math.random() - .5) * buzz - body.b.vy * .018, 0);
    mine.steering_wheel.quaternion.setFromAxisAngle(nWheel, me.steer * 5); const wa = -W.wiperAngle(clock); if (!me.dead) { mine.wiper_l.quaternion.setFromAxisAngle(nGlass, wa); mine.wiper_r.quaternion.setFromAxisAngle(nGlass, wa); drops.u.uT.value = clock; } drops.u.uSplash.value = Math.min(1, splash);
  }
  function show3(dt) {
    clock += dt; ambience.dt = show.dt = dt; settleBoth(); if (!sand.onFoot()) cabView(dt, .0012 + sand.state.spin * .0006); sand.show(dt, clock); spray.step(dt); sand.grit.u.uH.value = renderer.domElement.height;
    scene.fog.color.copy(DUSK); scene.fog.near = 5; scene.fog.far = 190 * mix(1, .8, level / 2); sky.material.uniforms.a.value = DUSK; sky.material.uniforms.k.value = .8; rain.mesh.visible = true; renderer.toneMappingExposure = .82;
    water.u.uCarA.value.set(him.x, -999, 0, 1); water.u.uCarB.value.set(me.x, -999, 0, 1); water.u.uWake.value.set(0, 0); lead.tail.emissiveIntensity = him.v < .05 ? 2.6 : 1.4; for (const t of tails) { t.scale.setScalar(.6); t.material.opacity = him.v < .05 ? .7 : .4; }
    scene.updateMatrixWorld(); ambience(camera.getWorldPosition(show.v), 130);
  }
  function show(dt) {                                              // everything that is only for the eye
    if (part === 2) { show2(dt); return; } if (part === 3) { show3(dt); return; } ambience.dt = dt; if (!rain.mesh.visible || water.u.uTrailOn.value === 0) { rain.mesh.visible = true; water.u.uTrailOn.value = 1; }
    scene.fog.color.copy(mist); sky.material.uniforms.a.value = mist; renderer.toneMappingExposure = .92;
    clock += dt; settle(him, body.a, lead, shade[0], dt); settle(me, body.b, mine, shade[1], dt); wheelsSpray(him, dt, 15); wheelsSpray(me, dt, 11); spray.step(dt);
    cabView(dt, me.dead ? 0 : .0012 + Math.abs(me.v) * .0003);
    lead.tail.emissiveIntensity = him.waiting ? 3 : 1.4; const br = him.waiting ? 1 : .62; for (const t of tails) { t.scale.setScalar(.45 + him.gap * .016 + lost * .35); t.material.opacity = br * mix(.55, .8, lost); }
    mine.group.updateMatrixWorld(true); const eye = camera.getWorldPosition(show.v);
    water.u.uCarA.value.set(him.x, him.z, Math.sin(him.yaw), Math.cos(him.yaw)); water.u.uCarB.value.set(me.x, me.z, Math.sin(me.yaw), Math.cos(me.yaw)); for (let i = 0; i < 10; i++) { const w = L.wayAt(him.s - i * 2); water.u.uTrail.value[i].set(w.x, w.z); }
    water.u.uWake.value.set(Math.min(1, him.v * .3), Math.min(1, Math.abs(me.v) * .25));
    scene.fog.near = mix(FOG_CLEAR[0], FOG_LOST[0], lost); { const clear = FOG_CLEAR[1] * VIEW[level]; scene.fog.far = clear * Math.pow(FOG_LOST[1] / clear, lost); }; sky.material.uniforms.k.value = lost;
    ambience(eye, mix(REACH[level], 70, lost));
    const gm = Math.round(him.gap), key = gm + (him.gap > 21 ? 'f' : ''); if (key !== zoneShown) { zoneShown = key; $('#gap b').textContent = gm; $('#gap').className = him.gap > 21 ? 'far' : ''; }
    sound.update({ speed: Math.abs(me.v), gas: step.gas || 0, depth: me.depth, riffle: L.riffle(me.x, me.z), flood: me.flood, dead: me.dead || mode === 'end' && me.v < .1 });
  }
  show.v = new THREE.Vector3();

  function resize() { const { width: w, height: h } = device; renderer.setPixelRatio(Math.min(devicePixelRatio, [2, 1.35, 1][level])); renderer.setSize(w, h, false); camera.aspect = device.aspect; camera.fov = device.fov({ across: 75.63, min: 60, max: 80 }); camera.updateProjectionMatrix(); spray.u.uH.value = renderer.domElement.height; }
  const quality = P.createQuality({ storageKey: 'stream-quality', apply(l) { level = l; rain.mesh.geometry.setDrawRange(0, [2200, 1400, 800][l]); resize(); } });
  begin(-1); D.stepLead(him, me, 0, false); show(1 / 60);
  resize();
  const warmup = P.createWarmup(THREE, { renderer, scene, camera }); sand.build(); await warmup.run();   // still behind the loading screen; what level 1-2 adds is done in toPart2, behind the black
  const timing = q.has('info') ? P.createTiming({ title: '路燈', renderer, label: () => mode === 'drive' ? '1-' + part : mode, extra: () => `畫質 ${level}` }) : null;   // ?info: why it stutters on this phone, see the pause screen
  const part_ = (name, work) => (timing ? timing.part(name, work) : work());
  const loop = P.createLoop({ longest: .05, paused: () => mode === 'drive' && pause.paused || document.hidden,
    update(dt) { part_('遊戲', () => step(dt)); },
    draw(dt, _, ms) { part_('擺放', () => show(dt)); quality.tick(ms); part_('繪圖', () => renderer.render(scene, camera)); } });
  if (timing) { const turn = ms => { requestAnimationFrame(turn); if (!(mode === 'drive' && pause.paused)) timing.frame(ms); }; requestAnimationFrame(turn);
    const b = $('#perf'); b.hidden = false; b.onclick = async () => { b.textContent = await P.copyText(timing.text()) ? '已複製' : '複製失敗'; setTimeout(() => { b.textContent = '複製效能紀錄'; }, 2000); }; }
  if (q.has('test')) window.test = { sink, sand, toPart3, input, toPart2, toPart1, clock: () => clock, me, him, step, show, begin, press, models, renderer, scene, camera, rocks, look, body, say, get mode() { return mode; }, get lost() { return lost; }, set lost(v) { lost = v; }, set bot(f) { G_bot = f; }, draw() { renderer.render(scene, camera); return renderer.info.render; } }; else loop.start();
  show(1 / 60); renderer.render(scene, camera); loading.done(); panel('start');
  if (q.has('info')) later.finally(() => { $('#text').textContent = `模型：R2 ${models.count.r2} 個，內建 ${models.count.local} 個`; });   // ?info shows where the models came from
})();
