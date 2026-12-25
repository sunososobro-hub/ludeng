/* partmoor 0.5.0 loop | Apache-2.0 | https://github.com/sunososobro-hub/partmoor | built from src/, do not edit */
(() => {
'use strict';
/* The main loop. The game moves in equal small steps whatever the screen does, so a 120 Hz phone is not faster than a 60 Hz one and a jump
 * is equally high on both; the picture is drawn once per frame. A hitch or a hidden tab never becomes one giant step. */

const LOOP_DEFAULTS = {
  step: 1 / 60,      // seconds of one step; 0 = one step per frame, as long as the frame took
  longest: .1,       // a frame longer than this is cut: the game slows down instead of leaping
};

/**
 * @param {object} opts  LOOP_DEFAULTS, plus
 *   update(dt)            one step of the game
 *   draw(dt, part, ms)    once per frame. dt = seconds since the last picture; part 0..1 = how far into the next step we are, to smooth
 *                         movement on fast screens: shown = before + (now - before) * part
 *   paused()              true: no steps
 *   drawPaused            true to keep drawing while paused (a menu over a living scene); dt is 0 then
 *   onError(error)        a mistake in update or draw. Without it the loop stops and the error goes to the console as usual
 * @returns loop  {start(), stop(), frame(ms), running, time (seconds of game played), steps}
 */
function createLoop(opts = {}) {
  const o = { ...LOOP_DEFAULTS, ...opts }, later = o.request || (f => requestAnimationFrame(f)), never = o.cancel || (i => cancelAnimationFrame(i));
  let last = null, pool = 0, ticket = 0, round = 0, running = false, time = 0, steps = 0;
  const once = dt => { o.update?.(dt); time += dt; steps++; };
  const loop = {
    get running() { return running; }, get time() { return time; }, get steps() { return steps; },
    start() { if (running) return; running = true; last = null; again(++round); },
    stop() { running = false; never(ticket); },
    /** One frame by hand, for tests or a game with its own requestAnimationFrame. ms = the browser's timestamp. */
    frame(ms) {
      const dt = last === null ? 0 : Math.min(o.longest, Math.max(0, (ms - last) / 1000)); last = ms;
      if (o.paused?.()) { if (o.drawPaused) o.draw?.(0, o.step ? Math.min(1, pool / o.step) : 1, ms); return; }
      if (!o.step) { if (dt) once(dt); o.draw?.(dt, 1, ms); return; }
      pool += dt;
      while (pool >= o.step - 1e-9) { pool = Math.max(0, pool - o.step); once(o.step); if (o.paused?.()) { pool = 0; break; } }   // a step may end the round
      o.draw?.(dt, pool / o.step, ms);
    },
  };
  // `mine`: stopping and starting again from inside a step must not leave two loops running
  function again(mine) {
    ticket = later(ms => {
      if (!running || mine !== round) return;
      try { loop.frame(ms); } catch (e) { if (!o.onError) { running = false; throw e; } o.onError(e); }
      if (running && mine === round) again(mine);
    });
  }
  return loop;
}

const P = globalThis.Partmoor ??= { parts: {} };
Object.assign(P, { LOOP_DEFAULTS, createLoop });
P.parts.loop = '0.5.0';
})();
