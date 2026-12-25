// node test/bots.js : drives the level without a screen. Following the truck must work; guessing must not.
require('../js/level.js'); require('./tune.js'); require('../js/drive.js'); const L = Level, D = Drive;
function run(name, aim, max = 260) {
  const p = D.createPlayer(), q = D.createLead(); D.restart(p, q, -1); let t = 0, tries = 0, lost = 0, peak = 0, wet = 0;
  for (; t < max; t += 1 / 60) {
    const a = aim(p, q), yaw = Math.atan2(a.x - p.x, a.z - p.z), e = Math.atan2(Math.sin(p.yaw - yaw), Math.cos(p.yaw - yaw));
    D.stepPlayer(p, { turn: L.clamp(e * 2.2, -1, 1), gas: a.gas ?? 1 }, 1 / 60, [], q); D.stepLead(q, p, 1 / 60, true);
    lost += (D.lostTarget(q.gap) - lost) * .01; peak = Math.max(peak, lost); if (p.depth > .02) wet += 1 / 60;
    if (p.dead) { console.log(name.padEnd(34), `stalled at z=${p.z.toFixed(0)} x=${p.x.toFixed(1)} after ${t.toFixed(0)}s`); return false; }
    if (p.z > 292) { console.log(name.padEnd(34), `finished in ${t.toFixed(0)}s, ${wet.toFixed(0)}s in water, mist peak ${peak.toFixed(2)}`); return true; }
  }
  console.log(name.padEnd(34), `not finished, z=${p.z.toFixed(0)}`); return false;
}
const trail = []; let ok = true;
const follow = (gapWanted, wobble = 0) => (p, q) => { let s = 0, b = 1e9; for (const w of L.way) { const d = (w.x - p.x) ** 2 + (w.z - p.z) ** 2; if (d < b) { b = d; s = w.s; } } const a = L.wayAt(s + 4.5); return { x: a.x + Math.sin(p.z * .5) * wobble, z: a.z, gas: q.gap < gapWanted ? .25 : 1 }; };
ok &= run('follow exactly', follow(9)); ok &= run('follow, 1.5 m sloppy', follow(9, 1.5));
ok &= run('aim at the truck itself, close', (p, q) => ({ x: q.x, z: q.z, gas: q.gap < 7.5 ? 0 : 1 }));
ok &= !run('straight at the next gate', (p, q) => { const g = L.GATES.find(z => z > p.z + 4) ?? 300, a = L.wayAt(L.sAtZ(g)); return a; });
ok &= !run('straight up the valley', p => ({ x: p.x, z: p.z + 10 }));
for (const [n, c] of L.DECOYS.entries()) { const m = (c[0] + c[2]) / 2; ok &= !run('takes false ford ' + (n + 1), (p, q) => { if (p.z > c[1] - 6 && p.z < c[3] + 14 || p.gone) { const at = Math.hypot(p.x - c[0], p.z - c[1]) < 2.5; if (at) p.gone = 1; if (p.gone) { const k = 3; return { x: c[2] + (c[2] - c[0]) * k, z: c[3] + (c[3] - c[1]) * k }; } return { x: c[0], z: c[1] }; } return follow(9)(p, q); }); }
let worst = 0; for (const w of L.way) worst = Math.max(worst, L.depth(w.x, w.z)); console.log('deepest water on the safe way', worst.toFixed(2), 'length', L.wayLength.toFixed(0));
console.log(ok ? 'OK' : 'FAILED'); process.exit(ok ? 0 : 1);
