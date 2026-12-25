// node test/phone.mjs <out folder> : levels 1-2 and 1-3 with real fingers (swipes, taps, a held button) on an upright and a sideways phone, and turning it halfway.
// The fingers come from partmoor (partmoor/fingers.mjs); this file only knows the game.
import path from 'node:path'; import { fingers } from '../partmoor/fingers.mjs';
const step = n => { for (let i = 0; i < n; i++) { test.step(1 / 60); test.show(1 / 60); } };
await fingers({ root: path.resolve(import.meta.dirname, '..'), out: process.argv[2], query: '?test', ready: '.go', frame: f => f.get(step, 1), async play(t) {
  const { get, check, W, H } = t, tick = n => get(step, n), beat = () => get(() => test.sink.state.beat), noButton = () => get(() => document.querySelector('#act').hidden), shot = async n => { await get(() => { test.draw(); }); await t.page.waitForTimeout(250); await t.shot(n); };
  await get(() => test.toPart2()); check(await beat() === 'bank', 'on the bank'); await tick(40); await shot('1bank');
  await get(() => { const s = test.sink.state; s.x = -13.1; s.z = 229.6; s.beat = 'door'; s.t = 0; s.pulls = Math.ceil(Tune.doorPulls) - 1; s.yaw = Math.PI; s.pitch = 0; }); await tick(2); await t.tapOn('#act'); await tick(60 * 9); await get(() => { const s = test.sink.state; if (s.ropeYaw > 0) s.ropeYaw *= -1; }); await tick(60 * 2.6);
  check(await beat() === 'under' && await noButton(), 'under water, looking away'); await shot('2under');
  // find the rope with one swipe on the right half, then tap the rope itself, not the button
  const turn = () => get(() => { const s = test.sink.state, a = s.ropeYaw - s.yaw; return Math.atan2(Math.sin(a), Math.cos(a)); }); let n = 0;
  while (await noButton() && n++ < 8) { const left = await turn() > 0; await t.swipe(W * (left ? .92 : .56), H * .5, W * (left ? -.33 : .33)); } check(n <= 5 && !await noButton(), `rope found after ${n} swipes`); await shot('3rope');
  const at = await get(() => { const v = test.camera.position.clone(), r = test.scene.children.find(o => o.getObjectByName && o.getObjectByName('loop')); v.copy(r.position); v.y += .2; v.project(test.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; });
  await t.tap(Math.min(W - 5, Math.max(25, at[0])), Math.min(H - 5, Math.max(5, at[1]))); await tick(1); check(await beat() === 'rope', `tapped the rope at ${at.map(Math.round)}`);
  for (let i = 0; i < 24 && await beat() === 'rope'; i++) { await t.tap(W * .3, H * .4); await tick(14); if (i === 8) await shot('4pull'); } check(await beat() === 'out', 'pulled out by tapping anywhere');
  // the left thumb must turn you under water too
  await get(() => { test.sink.again(); }); await tick(60 * 7); const y0 = await get(() => test.sink.state.yaw); await t.down(W * .25, H * .6); await t.move(W * .25 + 45, H * .6); await tick(30); await t.up(); check(Math.abs(await get(() => test.sink.state.yaw) - y0) > .3, 'left thumb turns');
  // level 1-3
  await get(() => { test.toPart3(); }); await tick(60 * 7); await shot('5stuck'); await t.tapOn('#act'); await tick(30); await shot('6foot'); check(await get(() => test.sand.onFoot()), 'out of the truck');
  await get(() => { const s = test.sand.state; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) s.dig(i); s.strap = 2; const e = s.eye, m = test.me, f = Math.sin(m.yaw), q = Math.cos(m.yaw); e.x = m.x + q * 1.9; e.z = m.z - f * 1.9; }); await tick(3); await t.tapOn('#act'); await tick(30); check(await get(() => test.sand.state.beat) === 'pull', 'back in the truck'); await shot('7wait');
  await t.clear('#act', ['#gauge', '#say']); const fov = () => get(() => test.camera.fov), was = await fov();
  await t.turn(); check(await fov() === (was === 80 ? 60 : 80), 'turned: the view fits'); await t.clear('#act', ['#gauge', '#say']); await shot('7turned'); await t.turn(); check(await fov() === was, 'turned back');
  let hold = false, done = false; for (let i = 0; i < 400 && await get(() => test.sand.state.beat === 'pull' && test.mode === 'drive'); i++) { const s = await get(() => { const s = test.sand.state; return { p: s.pulling, k: s.pedal, tight: s.tight }; }), want = s.p && s.tight > .5 && s.k < .42; if (want !== hold) { hold = want; await (hold ? t.down(...await t.middle('#act')) : t.up()); } await tick(6); if (hold && s.k > .3 && !done) { done = true; await shot('8pull'); } } if (hold) await t.up();
  check(await get(() => test.sand.state.beat) === 'free', 'out of the sand by holding the button');
} });
