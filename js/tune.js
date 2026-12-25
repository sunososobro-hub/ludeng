/* The numbers that make the game feel right, all in one place. They can be changed without a deploy: main.js reads tuning.json from GitHub when
 * the game opens. Here are the values used when that file cannot be read, and how far each may go. A name not listed here is ignored. */
(function (G) {
  const N = {                              // value, lowest, highest
    drySpeed: [8, 4, 14], wadeSpeed: [5, 2, 9],                  // 1-1: top speed on dry ground and in shallow water, m/s
    lostNear: [21, 14, 30], lostFar: [40, 32, 80],               // 1-1: metres to the yellow truck where the mist starts, and where it is thickest
    walk: [3.6, 2, 6], swim: [1.55, .8, 3],                      // 1-2: m/s
    doorPulls: [7, 2, 15], ropePulls: [13, 4, 30],               // 1-2: how often you pull at the door, and at the rope
    grab: [.24, .1, .8], phoneGrab: [.44, .1, 1],                // 1-2: how far beside the rope you may look and still grab it, radians
    breath: [24, 10, 90], phoneBreath: [32, 10, 90],             // 1-2: seconds under water
    phoneTurn: [1.5, .3, 4], phoneToward: [1.7, 1, 3], phoneTap: [90, 30, 200],   // 1-2: left thumb turning, help when you swipe towards the rope, how close to the rope a tap must be (pixels)
    sandWalk: [2.9, 2, 5], phoneReach: [1.35, 1, 2],             // 1-3: m/s; how much farther away a phone lets you reach things
    pedalDown: [.75, .3, 2], pullTime: [3.2, 2, 6], restTime: [1.9, 1, 4], pullNeed: [6.6, 3, 15],   // 1-3: how fast the pedal follows; seconds of one pull, of the pause, and of good pulling to get out
    lookTouch: [.004, .001, .01], lookMouse: [.003, .001, .01],  // looking around: radians per pixel
    buttonRight: [28, 0, 120], buttonUp: [92, 40, 200],          // the action button: pixels from the corner
  };
  G.Tune = Object.fromEntries(Object.entries(N).map(([k, v]) => [k, v[0]]));
  G.TuneLimits = Object.fromEntries(Object.entries(N).map(([k, v]) => [k, [v[1], v[2]]]));
})(globalThis);
