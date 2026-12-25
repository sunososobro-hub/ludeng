/* How the trucks move. No three.js here: the same code runs in the game and in test/bots.js. */
(function (G) {
  const L = G.Level, { clamp, smooth, mix } = L;
  const WHEELBASE = 2.35, MAX_STEER = .56;
  const DRY_SPEED = 8, WADE_SPEED = 5, SWIM_SPEED = 2, REVERSE = 3;
  const INTAKE = .62;            // water this deep around the engine starts to get in
  const DRAIN = .45;             // how fast it dries again, per second
  const CURRENT = .55;           // sideways push of the river, m/s per metre of depth
  const LOST_NEAR = 21, LOST_FAR = 40;   // the mist starts when the yellow truck is this far away, and is thickest here

  function createPlayer() {
    return { x: 0, z: 0, yaw: 0, v: 0, steer: 0, flood: 0, dead: false, rolled: 0, hit: 0, depth: 0,
      place(s) { const p = L.wayAt(s); Object.assign(this, { x: p.x, z: p.z, yaw: L.wayYaw(s), v: 0, steer: 0, flood: 0, dead: false, hit: 0, depth: 0 }); } };
  }
  /** drive: {turn: -1 left .. 1 right, gas: -1..1}; rocks: [{x, z, r}]; other: the truck in front */
  function stepPlayer(p, drive, dt, rocks, other) {
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), nose = L.depth(p.x + fx * 1.2, p.z + fz * 1.2), mid = L.depth(p.x, p.z), d = p.depth = Math.max(mid, nose * .9);
    const gas = p.dead ? 0 : drive.gas, top = d < .02 ? DRY_SPEED : d < .45 ? WADE_SPEED : mix(WADE_SPEED, SWIM_SPEED, smooth(.45, 1.1, d));
    const want = gas >= 0 ? gas * top : gas * REVERSE, braking = want * p.v < 0 || Math.abs(want) < Math.abs(p.v) && gas * p.v < 0;
    const rate = p.dead ? 2.5 : braking ? 8 : Math.abs(want) > Math.abs(p.v) ? 3 : 2 + d * 3;
    p.v += clamp(want - p.v, -rate * dt, rate * dt);
    const slope = L.height(p.x + fx, p.z + fz) - L.height(p.x - fx, p.z - fz); if (Math.abs(p.v) > .3) p.v -= slope * .9 * dt;
    const reach = MAX_STEER * mix(1, .5, smooth(3, 8, Math.abs(p.v)));
    p.steer += clamp((p.dead ? 0 : drive.turn) * reach - p.steer, -1.6 * dt, 1.6 * dt);
    p.yaw -= p.v / WHEELBASE * Math.tan(p.steer) * dt;
    p.x += fx * p.v * dt; p.z += fz * p.v * dt; p.rolled += p.v * dt;
    if (mid > .1) { const s = L.riverSlope(p.z), n = Math.hypot(s, 1), push = CURRENT * Math.min(1, mid) * dt; p.x -= s / n * push; p.z -= 1 / n * push; }
    p.hit = 0;
    const bump = (x, z, r) => { const dx = p.x - x, dz = p.z - z, q = Math.hypot(dx, dz); if (q < r && q > 1e-3) { p.x = x + dx / q * r; p.z = z + dz / q * r; if ((dx * fx + dz * fz) * p.v < 0) { p.hit = Math.max(p.hit, Math.abs(p.v)); p.v *= -.12; } } };
    for (const r of rocks) if (Math.abs(r.x - p.x) < 5 && Math.abs(r.z - p.z) < 5) { bump(r.x, r.z, r.r + 1.15); }
    if (other) bump(other.x, other.z, 4.1);
    const side = L.WALL - 1.5; if (Math.abs(p.x) > side) { p.x = clamp(p.x, -side, side); p.v *= Math.pow(.2, dt); }
    p.z = clamp(p.z, -14, 318);
    if (!p.dead) {
      p.flood = d > INTAKE ? p.flood + (d - INTAKE + .12) * 1.7 * dt : Math.max(0, p.flood - DRAIN * dt);
      if (p.flood >= 1) { p.dead = true; p.flood = 1; }
    }
  }

  function createLead() { return { s: 0, x: 0, z: 0, yaw: 0, v: 0, gate: 0, waiting: true, rolled: 0, gap: 0, blocked: 0, passed: false,
    place(s, gate) { Object.assign(this, { s, gate, v: 0, waiting: true, blocked: 0, passed: false }, L.wayAt(s), { yaw: L.wayYaw(s) }); } }; }
  const gateS = L.GATES.map(L.sAtZ);
  /** Follows the way, and waits on dry ground until you have caught up. */
  function stepLead(q, p, dt, go) {
    q.gap = Math.hypot(q.x - p.x, q.z - p.z);
    const wet = L.depth(q.x, q.z) > .08 || L.depth(q.x + Math.sin(q.yaw) * 3, q.z + Math.cos(q.yaw) * 3) > .08;
    let want = wet ? 3.3 : 6; if (q.gap > 24) want *= .72;
    const fx = Math.sin(q.yaw), fz = Math.cos(q.yaw), ahead = (p.x - q.x) * fx + (p.z - q.z) * fz, side = Math.abs((p.x - q.x) * fz - (p.z - q.z) * fx);
    q.passed = ahead > 3;                                          // you are in front of him: he comes after you instead of waiting
    const left = gateS[q.gate] - q.s, near = (q.gap < 14 || q.passed) && go;
    if (q.gate < gateS.length - 1 && near && left < 6) q.gate++;
    else if (left < 9) want = Math.min(want, Math.max(0, left * .8));
    q.blocked = go && ahead > 0 && ahead < 6.5 && side < 2.6 ? q.blocked + dt : 0;
    if (q.blocked) want = q.blocked < 2.5 ? 0 : 1.2;               // waits a moment, then nudges you out of the way, so nobody waits forever
    if (!go) want = 0;
    q.v += clamp(want - q.v, -4 * dt, 2 * dt); if (q.v < .02) q.v = 0;
    q.waiting = q.v < .3; q.s = Math.min(L.wayLength, q.s + q.v * dt); q.rolled += q.v * dt;
    Object.assign(q, L.wayAt(q.s)); q.yaw = L.wayYaw(q.s);
  }
  const lostTarget = gap => smooth(LOST_NEAR, LOST_FAR, gap);
  /** Start of a try: behind the yellow truck at the last dry stop. try 0 is the very beginning. */
  function restart(p, q, n) { if (n < 0) { q.place(L.sAtZ(12), 0); p.place(L.sAtZ(12) - 10); } else { const g = L.CROSSINGS[n]; q.place(gateS[g], g); p.place(gateS[g] - 10); } }
  G.Drive = { createPlayer, stepPlayer, createLead, stepLead, lostTarget, restart, gateS, INTAKE };
})(globalThis);
