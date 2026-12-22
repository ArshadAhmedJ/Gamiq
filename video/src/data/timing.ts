export const FPS = 30;
export const sec = (n: number) => Math.round(n * FPS);

// Beat windows follow the binding 7-beat script (0:00 to 3:50, including the 10 s real-or-noise beat).
export const BEATS = {
  b1: {from: sec(0), dur: sec(25)},
  b2: {from: sec(25), dur: sec(35)},
  b3: {from: sec(60), dur: sec(30)},
  b4: {from: sec(90), dur: sec(50)},
  b4r: {from: sec(140), dur: sec(10)},
  b5: {from: sec(150), dur: sec(25)},
  b6: {from: sec(175), dur: sec(35)},
  b7: {from: sec(210), dur: sec(20)},
} as const;

export const TOTAL = sec(230);
export const TEASER_TOTAL = sec(20);

// Where the real screen recordings sit inside each beat (beat-local seconds).
export const SLOTS = {
  beat2: {at: sec(14), dur: sec(21)},
  beat3: {at: sec(10), dur: sec(20)},
  beat4a: {at: sec(4), dur: sec(12)},
  beat4b: {at: sec(21), dur: sec(19)},
  beat5: {at: sec(0), dur: sec(12)},
  beat6: {at: sec(0), dur: sec(14)},
} as const;
