// node test/sand.js : plays the rules of level 1-3 without a screen. Listening to the strap must get you out; keeping the gas down must bury you.
require('../js/level.js'); require('./tune.js'); require('../js/sand.js'); let bad = 0; const DT = 1 / 60;
function play(name, press, { first = false, want, max = 90 }) {
  const s = createSandRules(); s.begin(); if (!first) { s.leave(); for (let i = 0; i < 4; i++) for (let k = 0; k < Sand.DIGS; k++) s.dig(i); s.strap = 2; if (!s.ready()) { bad++; console.log('not ready after digging'); } s.enter(); }
  let t = 0, seen = []; while (t < max && !s.lost && s.beat !== 'free') { seen.push(s.pulling); const n = seen.length; s.step(DT, press(s, t, n > 15 ? seen[n - 15] : false) ? 1 : 0); t += DT; }   // the player sees everything a quarter of a second late
  const got = s.lost ? 'buried' : s.beat === 'free' ? 'out' : 'still there'; if (!want.includes(got)) bad++; console.log(`${name.padEnd(38)} ${got} after ${t.toFixed(0)}s, sink ${s.sink.toFixed(2)}, out ${s.out.toFixed(2)}${want.includes(got) ? '' : '   <- WRONG, want ' + want}`);
}
play('stuck: floor it', () => true, { first: true, want: ['buried'] });
play('stuck: leave the gas alone', () => false, { first: true, want: ['still there'] });
play('listens to the strap', (s, t, p) => p && s.pedal < .44, { want: ['out'], max: 40 });
play('clumsy: bigger swings, half a second late', (s, t, p) => p && Math.floor(t / .5) % 2 === 0, { want: ['out'], max: 60 });
play('steady light gas, ignores the strap', s => s.pedal < .44, { want: ['buried'] });
play('floor it on every pull', (s, t, p) => p, { want: ['buried'] });
play('floor it all the time', () => true, { want: ['buried'], max: 12 });
play('never touches the gas', () => false, { want: ['still there'] });
console.log(bad ? 'FAILED ' + bad : 'OK'); process.exit(bad ? 1 : 0);
