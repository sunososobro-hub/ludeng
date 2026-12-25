// node test/stuck.js : from many places and headings, can the truck still get away (or at least stall, which starts it over)? And does the yellow truck always move on?
require('../js/level.js'); require('./tune.js'); globalThis.Partmoor = {}; require('../js/drive.js'); require('../js/world.js'); const L = Level, D = Drive;
const rocks = World.plant({ add() {} }, () => null); let bad = [], n = 0;
for (let z = -8; z < 300; z += 3) for (let x = -27; x <= 27; x += 3) { if (L.depth(x, z) > .55) continue;
  for (let k = 0; k < 4; k++) { n++; let best = 0; for (const gas of [1, -1]) for (const turn of [-1, 0, 1]) { const p = D.createPlayer(); Object.assign(p, { x, z, yaw: k * Math.PI / 2 }); D.stepPlayer(p, { turn: 0, gas: 0 }, 1 / 60, rocks, null); const a = { x: p.x, z: p.z }; for (let i = 0; i < 240; i++) { D.stepPlayer(p, { turn, gas }, 1 / 60, rocks, null); best = Math.max(best, p.dead ? 9 : Math.hypot(p.x - a.x, p.z - a.z)); } } if (best < 3) bad.push([x, z, k, best.toFixed(1)]); } }
console.log(`${n} places tried, stuck in ${bad.length}`, JSON.stringify(bad.slice(0, 12)));
let ok = !bad.length;
for (const [name, dx, dz] of [['ahead 5 m', 0, 5], ['ahead 20 m', 0, 20], ['beside', 5, 2]]) for (const g of [0, 1, 3]) { const p = D.createPlayer(), q = D.createLead(); q.place(D.gateS[g], g); p.place(q.s); p.x += dx; p.z += dz; const s = q.s; for (let i = 0; i < 900; i++) D.stepLead(q, p, 1 / 60, true); const moved = q.s - s; if (moved < 3) { ok = name === 'ahead 5 m' && ok; console.log('yellow truck never leaves:', name, 'gate', g); } }
console.log(ok ? 'OK' : 'FAILED'); process.exit(ok ? 0 : 1);
