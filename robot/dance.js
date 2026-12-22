// THE ROBOT. Our own eight bars, danced by somebody who really is one. How it is written: robot/emotes.js. Numbers in degrees and metres.
const arm = { out: 9, around: 0, twist: 0, el: 88, wrist: 0, curl: 0.08, loose: 0, hang: 0 }, foot = { x: 0, z: 0, yaw: 0, pitch: 0 };
const home = { hip: { drop: 0.02, x: 0, z: 0, yaw: 0, roll: 0 }, chest: { bend: 0, yaw: 0, side: 0 }, head: { yaw: 0, pitch: 0, roll: 0 }, face: { open: 1, glow: 1 }, go: { x: 0, z: 0 }, L: arm, R: arm, fL: foot, fR: foot };
const HANG = { out: 88, around: 14, twist: -88, el: 88, loose: 1, curl: 0.3 }, UP = { twist: 88, el: 90, loose: 0, curl: 0.05, wrist: 0 }, DOWN = { twist: -88, el: 88, loose: 0, curl: 0.05, wrist: 0 };
const BACK = { out: 38, around: -90, twist: -90, el: 116, curl: 0.5 }, FRONT = { out: 86, around: 90, twist: 90, el: 3, curl: 0.05 }; // a piston: the whole arm turns in one plane
// one step on the spot: up and down again, there exactly on the beat
const stamp = (beat, high = 0.05) => [beat, 0.45, { up: high }];

export const theRobot = {
  name: 'The robot', beats: 32, mirror: true, home,
  tracks: {
    // bar 1: it wakes up piece by piece, head first, then the shoulders, and the forearms chop
    // bar 2: one elbow up, the forearm swings under it; then the other
    // bar 3: both elbows up, forearms flip like switches, the waist turns against the shoulders
    // bar 4: the battery goes flat... and comes back in three jerks
    // bar 5: it winds itself up: one hand cranks, the other arm climbs with every click
    // bar 6: glides to the side and back while the head looks the other way
    // bar 7: both arms are the hands of a clock
    // bar 8: pistons to the front, arms shut like a door, nod, home
    head: [
      [1, 0.16, { yaw: 32 }], [1.5, 0.16, { yaw: 60 }], [3, 0.22, { yaw: 0 }], [3.5, 0.14, { roll: 14 }],
      [4, 0.18, { roll: 0 }], [4.5, 0.2, { yaw: 50, pitch: 16 }], [6.5, 0.26, { yaw: -50 }], [7.5, 0.2, { yaw: 0, pitch: 0 }],
      [8, 0.16, { yaw: 24 }], [9, 0.16, { yaw: -24 }], [10, 0.16, { yaw: 24 }], [10.5, 0.14, { yaw: 0 }], [11.5, 0.16, { pitch: -14 }],
      [14.7, 2.6, { pitch: 34, roll: 12 }, 'tick', 5], [15, 0.1, { pitch: 14, roll: 0 }], [15.35, 0.1, { pitch: 26 }], [15.7, 0.1, { pitch: -6 }], [16, 0.12, { pitch: 0 }],
      [16.5, 0.2, { yaw: 38, pitch: 14 }], [19, 2.4, { pitch: -30 }, 'tick', 7], [19.6, 0.14, { roll: -14 }],
      [20, 0.18, { yaw: -58, pitch: 0, roll: 0 }], [22, 0.2, { yaw: 58 }], [24, 0.2, { yaw: 0 }],
      [26.5, 2.5, { roll: 24 }, 'tick', 5], [27.5, 0.18, { roll: 0 }], [28, 0.14, { pitch: 6 }], [30.5, 0.16, { pitch: 0 }],
      [31, 0.14, { pitch: 26 }], [31.4, 0.14, { pitch: 0 }], [32, 0.2, {}],
    ],
    chest: [
      [2, 0.26, { yaw: 30 }], [3.5, 0.24, { yaw: 0 }], [4, 0.26, { side: -8, yaw: -8 }], [6, 0.26, { side: 0, yaw: 0 }],
      [8, 0.2, { yaw: 22 }], [9, 0.2, { yaw: -22 }], [10, 0.2, { yaw: 22 }], [10.5, 0.18, { yaw: -22 }], [11.5, 0.2, { yaw: 0 }],
      [14.6, 2.6, { bend: 62, side: 5 }, 'tick', 5], [15, 0.12, { bend: 40, side: 0 }], [15.35, 0.12, { bend: 46 }], [15.7, 0.12, { bend: 8 }], [16, 0.14, { bend: -4 }], [16.5, 0.2, { bend: 0 }],
      [19, 2.45, { side: -11 }, 'tick', 8], [20, 0.2, { side: 0 }], [22, 0.2, { yaw: 0 }], [26.5, 2.5, { side: 13 }, 'tick', 5], [27.5, 0.2, { side: 0 }],
      [28, 0.16, { yaw: 20 }], [29, 0.16, { yaw: -20 }], [29.5, 0.16, { yaw: 20 }], [30, 0.16, { yaw: -20 }], [30.5, 0.18, { yaw: 0, bend: 6 }], [31, 0.16, { bend: 12 }], [31.4, 0.16, { bend: 0 }], [32, 0.2, {}],
    ],
    hip: [
      [2, 0.26, { yaw: -10 }], [3.5, 0.24, { yaw: 0 }], [4, 0.24, { x: -0.03, drop: 0.045, roll: 3 }], [6, 0.24, { x: 0.03, roll: -3 }], [7.5, 0.2, { x: 0, drop: 0.02, roll: 0 }],
      [8, 0.2, { yaw: -20, drop: 0.035 }], [9, 0.2, { yaw: 20 }], [10, 0.2, { yaw: -20 }], [10.5, 0.18, { yaw: 20 }], [11.5, 0.2, { yaw: 0, drop: 0.015 }],
      [14.6, 2.6, { drop: 0.13 }, 'tick', 5], [15, 0.12, { drop: 0.085 }], [15.35, 0.12, { drop: 0.10 }], [15.7, 0.12, { drop: 0.03 }], [16, 0.14, { drop: 0.01 }],
      [19, 2.6, { x: -0.025 }, 'tick', 8], [20, 0.3, { drop: 0.05, x: 0 }], [24, 0.24, { drop: 0.015 }], [26.5, 2.5, { x: 0.03 }, 'tick', 5], [27.5, 0.2, { x: 0 }],
      [28, 0.16, { yaw: 10, drop: 0.05 }], [29, 0.16, { yaw: -10 }], [29.5, 0.16, { yaw: 10 }], [30, 0.16, { yaw: -10 }], [30.5, 0.18, { yaw: 0, drop: 0.03 }], [32, 0.4, { drop: 0.02 }],
    ],
    L: [
      [0.5, 0.18, { el: 60 }], [1, 0.18, { el: 88 }], [2.5, 0.18, { el: 60 }], [3, 0.18, { el: 118 }],
      [4, 0.26, HANG], [8, 0.18, UP], [9, 0.18, DOWN], [10, 0.18, UP], [10.5, 0.16, DOWN], [11, 0.16, UP],
      [14.4, 2.2, { out: 5, around: 0, twist: 0, el: 10, loose: 1, curl: 0.45, hang: 1 }, 'slow'], [15.7, 0.2, { el: 24 }], [16, 0.16, { out: 7, el: 3, loose: 0, curl: 0.05, hang: 0 }],
      [19, 2.6, { out: 166 }, 'tick', 8], [19.6, 0.16, { wrist: 62, curl: 0.4 }], [20, 0.22, { out: 38, around: 88, twist: 0, el: 86, wrist: 0, curl: 0.05 }], [22, 0.24, { out: 9, around: 0, twist: 0, el: 88 }],
      [24, 0.26, { out: 172, el: 3 }], [26.5, 2.5, { out: 97 }, 'tick', 5], [27.5, 0.22, BACK],
      [29, 0.16, FRONT], [29.5, 0.16, BACK], [30, 0.16, FRONT],
      [30.5, 0.2, { out: 58, around: 72, twist: 4, el: 98, curl: 0.05 }], [31.4, 0.2, { out: 58, around: 20 }], [32, 0.24, arm],
    ],
    R: [
      [0.5, 0.18, { el: 118 }], [1, 0.18, { el: 88 }], [2.5, 0.18, { el: 118 }], [3, 0.18, { el: 60 }], [3.5, 0.18, { el: 88 }],
      [6, 0.26, HANG], [8, 0.18, DOWN], [9, 0.18, UP], [10, 0.18, DOWN], [10.5, 0.16, UP],
      [14.6, 2.4, { out: 5, around: 0, twist: 0, el: 10, loose: 1, curl: 0.45, hang: 1 }, 'slow'], [15.7, 0.2, { el: 24 }], [16, 0.16, { out: 34, around: 74, twist: 24, el: 78, loose: 0, curl: 0.62, hang: 0 }],
      // the crank goes round
      ...Array.from({ length: 11 }, (_, i) => { const a = i / 4 * Math.PI * 2; return [16.5 + i * 0.25, 0.13, { twist: 14 + 26 * Math.cos(a), out: 36 + 15 * Math.sin(a), el: 80 - 13 * Math.sin(a) }]; }),
      [20, 0.22, { out: 9, around: 0, twist: 0, el: 88, curl: 0.05 }], [22, 0.24, { out: 38, around: 88, twist: 0, el: 86 }],
      [24, 0.26, { out: 6, around: 0, twist: 0, el: 3 }], [26.5, 2.5, { out: 81 }, 'tick', 5], [27.5, 0.2, BACK],
      [28, 0.16, FRONT], [29, 0.16, BACK], [29.5, 0.16, FRONT], [30, 0.16, BACK],
      [30.5, 0.2, { out: 42, around: 72, twist: 4, el: 98, curl: 0.05 }], [31.4, 0.2, { out: 58, around: 20 }], [32, 0.24, arm],
    ],
    go: [[21, 1, { x: 0.13 }, 'slow'], [22, 1, { x: 0.26 }, 'slow'], [23, 1, { x: 0.13 }, 'slow'], [24, 1, { x: 0 }, 'slow'], [28, 0.4, { z: 0.09 }, 'slow'], [31.8, 0.9, { z: 0 }, 'slow']],
    // gliding: the foot that carries is on its ball, the flat one slides
    fL: [stamp(4), stamp(8), stamp(10), stamp(11.5, 0.035), [14, 1.6, { pitch: 0, yaw: -6 }, 'slow'], [16, 0.3, { yaw: 0, up: 0.04 }], [20.9, 0.85, { x: 0.26 }, 'slow'], [21.2, 0.2, { pitch: 30 }], [22, 0.2, { pitch: 0 }], [22.2, 0.18, { pitch: 30 }], [23, 0.18, { pitch: 0 }], [23.9, 0.8, { x: 0 }, 'slow'], stamp(29, 0.04), stamp(30, 0.04)],
    fR: [stamp(6), stamp(9), stamp(10.5, 0.035), [14.4, 1.6, { yaw: -6 }, 'slow'], [15.7, 0.3, { yaw: 0, up: 0.04 }], [20.2, 0.2, { pitch: 30 }], [21, 0.18, { pitch: 0 }], [21.9, 0.8, { x: 0.26 }, 'slow'], [22.95, 0.85, { x: 0 }, 'slow'], [23.2, 0.2, { pitch: 30 }], [24, 0.2, { pitch: 0 }], [28, 0.4, { z: 0.18, up: 0.06 }], [31.8, 0.9, { z: 0 }, 'slow']],
    face: [[14.6, 2.6, { open: 0.22, glow: 0.22 }, 'tick', 5], [15, 0.06, { glow: 1.1, open: 0.8 }], [15.2, 0.06, { glow: 0.3 }], [15.35, 0.06, { glow: 1.2 }], [15.5, 0.06, { glow: 0.4 }], [15.7, 0.06, { glow: 1.3, open: 1.12 }], [16.5, 0.3, { glow: 1, open: 1 }], [30.5, 0.1, { open: 0.35 }], [31.4, 0.1, { open: 1 }], [32, 0.1, {}]],
  },
  pumps: { L: [[4, 44], [5, 22], [6, 26], [7, 20], [13, 14], [15, 30]], R: [[6, 44], [7, 26], [13, 12], [15, 26]] },
};
