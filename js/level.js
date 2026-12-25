/* Level 1-1: the shape of the valley, the river and the only safe way across. No three.js here, so it can be tested in node.
 * Metres. +z is up the valley (the way we drive), +x is the driver's left, the water surface is y = 0. */
(function (G) {
  const RIVER_HALF = 11, SWING = 22, FORD_HALF = 2.5, FORD_EDGE = 1.9, FORD_BED = -0.30, DEEPEST = 1.55, WALL = 30;
  const X0 = -60, Z0 = -60, NX = 121, NZ = 461;              // height grid, one point per metre
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;

  const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1; }

  // The river swings from one valley wall to the other, so nobody can stay on one bank.
  const riverPhase = z => Math.PI * (clamp(z, 15, 270) - 15) / 85;
  const riverX = z => -SWING * Math.cos(riverPhase(z));
  const riverSlope = z => z < 15 || z > 270 ? 0 : SWING * Math.PI / 85 * Math.sin(riverPhase(z));

  // The way the yellow truck takes: [z, x]. The bends inside the river are the point of the level.
  const WAY = [[-14, 9], [0, 9], [18, 10], [34, 11], [44, 10], [50, 8], [56, 5], [61, 0], [66, -5], [72, -9], [80, -12], [100, -13], [120, -12.5], [130, -11.5], [137, -8.5], [143, -3.5], [148, 2.5], [154, 8.5], [168, 13], [190, 13], [205, 11], [212, 7], [219, 1], [225, -3], [231, -2.6], [236, .6], [242, 0], [249, -6.5], [256, -12], [275, -12], [310, -10]];
  // White water that leads nowhere: from the ford towards the bank, ending in a deep channel. [x0, z0, x1, z1]
  const DECOYS = [[8, 50, 2.5, 49.5], [-9, 135, -1.5, 135.5], [-4, 226, -10, 228.5]];
  // Every one of them ends in a hole. [x0, z0, x1, z1]
  const HOLES = [[0.5, 51, 0.5, 55], [4, 133, 4, 138]];
  const POOL = [-13.5, 224, -13.5, 232], KEEP_CLEAR = [[-14, 229, 9], [-17, 240, 6], [-13, 251, 9], [-12.6, 265.6, 7.5]];   // no big rocks or trees in these circles
  const SAND = [-12.6, 265.6, 6.5];                            // level 1-3: soft sand, no loose stones either
  const GATES = [36, 84, 122, 162, 203, 254, 300];             // z where the yellow truck waits for you (dry ground)
  const CROSSINGS = [0, 2, 4];                                 // gates that stand right before the water

  function wayX(z) {
    let i = 0; while (i < WAY.length - 2 && z > WAY[i + 1][0]) i++;
    const [z1, x1] = WAY[i], [z2, x2] = WAY[i + 1], [z0, x0] = WAY[Math.max(0, i - 1)], [z3, x3] = WAY[Math.min(WAY.length - 1, i + 2)];
    const h = z2 - z1, t = clamp((z - z1) / h, 0, 1), m1 = (x2 - x0) / (z2 - z0) * h, m2 = (x3 - x1) / (z3 - z1) * h, a = t * t, b = a * t;
    return (2 * b - 3 * a + 1) * x1 + (b - 2 * a + t) * m1 + (3 * a - 2 * b) * x2 + (b - a) * m2;
  }
  const way = [];                                              // {x, z, s}, s = metres driven
  for (let z = WAY[0][0], s = 0, p = null; z <= WAY[WAY.length - 1][0]; z += .25) { const q = { x: wayX(z), z, s: 0 }; if (p) s += Math.hypot(q.x - p.x, q.z - p.z); q.s = s; way.push(p = q); }
  const wayLength = way[way.length - 1].s, sAtZ = z => way[clamp(Math.round((z - WAY[0][0]) * 4), 0, way.length - 1)].s;
  function wayAt(s) {
    s = clamp(s, 0, wayLength); let a = 0, b = way.length - 1;
    while (b - a > 1) { const m = a + b >> 1; if (way[m].s <= s) a = m; else b = m; }
    const A = way[a], B = way[b], t = (s - A.s) / (B.s - A.s || 1); return { x: mix(A.x, B.x, t), z: mix(A.z, B.z, t) };
  }
  function wayYaw(s) { const a = wayAt(s - 1.2), b = wayAt(s + 1.2); return Math.atan2(b.x - a.x, b.z - a.z); }
  function offWay(x, z) {                                      // distance to the safe way
    let d = 1e9; const c = Math.round((z - WAY[0][0]) * 4);
    for (let i = Math.max(0, c - 60); i <= Math.min(way.length - 1, c + 60); i++) d = Math.min(d, (way[i].x - x) ** 2 + (way[i].z - z) ** 2);
    return Math.sqrt(d);
  }
  const offLine = (x, z, [a, b, c, d]) => { const u = c - a, v = d - b, t = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v), 0, 1); return Math.hypot(a + u * t - x, b + v * t - z); };

  const H = new Float32Array(NX * NZ), RIFFLE = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = X0 + i, z = Z0 + j, sl = riverSlope(z), d = Math.max(0, Math.abs(x - riverX(z)) / Math.sqrt(1 + sl * sl) + noise(x * .13, z * .13) * .9), u = d / RIVER_HALF;
    let h = u < 1 ? -DEEPEST * (1 - Math.pow(u, 2.4)) : Math.min(1.0, (d - RIVER_HALF) * .15) + noise(x * .22 + 9, z * .22) * .16 * Math.min(1, (d - RIVER_HALF) / 3);
    const w = offWay(x, z), fake = Math.min(...DECOYS.map(l => offLine(x, z, l) + .9)), ford = Math.min(w, fake), bed = FORD_BED + noise(x * .5, z * .5) * .06;
    const f = 1 - smooth(FORD_HALF, FORD_HALF + FORD_EDGE, ford);
    if (h < bed) h = mix(h, bed, f);
    const hole = Math.min(...HOLES.map(l => offLine(x, z, l)));
    h = Math.min(h, mix(h, -1.35, (1 - smooth(1.6, 3.6, hole)) * smooth(3.4, 4.8, w) * (1 - smooth(0, .25, h))));
    // Level 1-2 happens here: the third hole is over your head, with a steep edge.
    const pool = offLine(x, z, POOL); h = Math.min(h, mix(h, -3.3, (1 - smooth(1.8, 5.2, pool)) * smooth(3.6, 5.4, w)));
    if (h > 0) h = mix(h, h * .8, 1 - smooth(2, 4, w));        // a slightly worn track on the dry parts
    const wall = Math.abs(x) - WALL - noise(z * .07, x > 0 ? 3 : 7) * 1.5;
    if (wall > 0) h = Math.min(15, h + Math.pow(wall, 1.5) * .42);
    H[j * NX + i] = h;
    const depth = -h;
    RIFFLE[j * NX + i] = depth <= -.1 ? 0 : (1 - smooth(.42, .85, depth)) * (.3 + .7 * f * (1 - smooth(.86, 1.02, u)));
  }
  function sample(A, x, z) {
    const u = clamp(x - X0, 0, NX - 1.001), v = clamp(z - Z0, 0, NZ - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i;
    return (A[k] * (1 - a) + A[k + 1] * a) * (1 - b) + (A[k + NX] * (1 - a) + A[k + NX + 1] * a) * b;
  }
  G.Level = { X0, Z0, NX, NZ, H, RIFFLE, WALL, SWING, FORD_HALF, GATES, CROSSINGS, DECOYS, POOL, KEEP_CLEAR, SAND, way, wayLength, wayAt, wayYaw, sAtZ, offWay, offLine, riverX, riverSlope, noise, hash, clamp, smooth, mix,
    height: (x, z) => sample(H, x, z), riffle: (x, z) => sample(RIFFLE, x, z), depth: (x, z) => Math.max(0, -sample(H, x, z)) };
})(globalThis);
