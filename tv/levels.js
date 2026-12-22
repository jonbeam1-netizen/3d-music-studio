// The boards of LOOSE SPARK, drawn by hand, twelve blocks wide. After the last one they are made up for ever, each a little quicker.
//   s speaker  k knob  p key  f fader  r reel  m meter   one hit
//   A amp      two hits            # steel   never breaks
//   1 to 6     plugs: the two with the same number hang on one cable. Hit one and a spark runs along to the other
import { rng } from '../core/util.js';

export const COLS = 12, ROWS = 11, AMP = 7, CRACKED = 8, STEEL = 9, PLUG = 10;
const CODE = { '.': 0, s: 1, k: 2, p: 3, f: 4, r: 5, m: 6, A: AMP, '#': STEEL, 1: 10, 2: 11, 3: 12, 4: 13, 5: 14, 6: 15 };
export const BOARDS = [
  ['HELLO ROBOT', `
..1......1..
...m....m...
..ffffffff..
.ffffffffff.
rfss.ff.ssfr
rfss.ff.ssfr
.ffffffffff.
..fppppppf..
...kkkkkk...`],
  ['PATCH BAY', `
1.mm..2..mm3
m.mm..m..mm.
mmmmmmmmmmmm
............
ffffffffffff
............
3..rr.2.rr.1
...rr...rr..`],
  ['BIG SPEAKER', `
ssssssssssss
s....AA....s
s..AA..AA..s
s.A..11..A.s
s..AA..AA..s
s....AA....s
ssssssssssss
.2........2.`],
  ['SIDE B', `
ffffffffffff
f1........1f
f.rrr..rrr.f
f.r#r..r#r.f
f.rrr..rrr.f
f..........f
ffAAA22AAAff
...ffffff...`],
  ['OFF KEY', `
pppppppppppp
pA#pApApA#pA
pApp.p.pApp.
p.p1p.p1p.p.
p.p.p.p.p.p.
pppppppppppp
....2..2....`],
  ['MIX IT DOWN', `
m.m.1.m.m.1.
m.m.A.m.m.A.
A.m.f.A.m.f.
f.A.f.f.m.f.
f.f.f.f.A.f.
f.f.f.f.f.f.
f.2.f.f.2.f.
#...#...#...`],
  ['ONE LONG NOTE', `
.....A......
.....k....A.
..k..k.1..k.
.kk.kkkk.kk.
kkkkkk2kkkkk
.kk.kkkk.kk.
2.k..k.1..k.
.....k....k.
.....A......`],
  ['SPAGHETTI', `
1.2.3..4.5.6
.A.A....A.A.
ss.ss..ss.ss
.r..rrrr..r.
ss.ss##ss.ss
.A.A....A.A.
6.4.5..2.3.1`],
].map(([name, map]) => { const rows = map.trim().split('\n'), cells = new Uint8Array(COLS * ROWS); rows.forEach((row, y) => { for (let x = 0; x < COLS; x++) cells[y * COLS + x] = CODE[row[x]] ?? 0; }); return { name, cells }; });

const NAMES = ['LOOSE ENDS', 'NIGHT SHIFT', 'ONE MORE TAKE', 'FEEDBACK', 'HOT WIRES', 'LOW END', 'DEEP CUTS', 'STILL HUMMING'];
/** Board n, from 0. The same number always gives the same board, on every PC. */
export function board(n) {
  if (n < BOARDS.length) return { name: BOARDS[n].name, cells: BOARDS[n].cells.slice() };
  const r = rng(n * 7919 + 13), cells = new Uint8Array(COLS * ROWS), rows = 6 + Math.floor(r() * 3), half = COLS / 2, look = [r.pick([1, 2, 3]), r.pick([4, 5, 6])], fill = 0.62 + r() * 0.2, wave = r() < 0.5, turned = r() < 0.35;
  for (let y = 0; y < rows; y++) for (let x = 0; x < half; x++) {
    const v = r(), gap = wave ? Math.abs((x * 1.7 + y * (turned ? 2 : 1)) % 4 - 2) < 0.6 : (x + y * 2) % 5 === 4; let c = gap || v > fill ? 0 : look[(turned ? x : y) >> 1 & 1];
    if (c && r() < Math.min(0.10 + 0.01 * (n - BOARDS.length), 0.26)) c = AMP; cells[y * COLS + x] = cells[y * COLS + COLS - 1 - x] = c;
  }
  for (let i = 0, y = 2 + Math.floor(r() * 2), many = 1 + Math.floor(r() * 2); i < many; i++, y += 3) { const x = 1 + Math.floor(r() * 4); if (y < rows - 1) cells[y * COLS + x] = cells[y * COLS + COLS - 1 - x] = STEEL; } // single ones only, so nothing is ever walled in
  const free = []; for (let i = 0; i < rows * COLS; i++) if (cells[i] !== STEEL) free.push(i); const pairs = 2 + Math.floor(r() * 2); for (let p = 0; p < pairs; p++) for (let k = 0; k < 2; k++) cells[free.splice(Math.floor(r() * free.length), 1)[0]] = PLUG + p;
  return { name: NAMES[n % NAMES.length], cells };
}
