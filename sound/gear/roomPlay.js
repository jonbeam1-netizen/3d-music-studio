// What the three walk-up pieces play, worked out from their settings and nothing else: no clock, no luck of its own, no sound.
// The same numbers in give the same notes out on every computer. Used by the page (to plan notes) and by the engines (to know
// which pitch a note number means). How to use it: ROOM-GEAR.md.
import { BIG_DIE, CUPS, FACES, FLOOR, MOODS, ROOM_GEAR } from './roomGear.js';

/** Luck out of whole numbers: 0 up to 1, always the same for the same numbers. */
export function luck(...n) { let h = 0x9e3779b9; for (const x of n) { h = Math.imul(h ^ (x | 0), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; } return (h >>> 0) / 4294967296; }
const oneOf = (list, r) => list[Math.floor(r * list.length)], mod = (a, b) => ((a % b) + b) % b, homeOf = (key) => (key > 6 ? key - 12 : key);
/** The pitch of step `d` of a scale (list of semitones), counted from `low`. */
const pitchAt = (scale, d, low) => low + 12 * Math.floor(d / scale.length) + scale[mod(d, scale.length)];
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const noteName = (pitch) => NAMES[mod(Math.round(pitch), 12)] + (Math.floor(Math.round(pitch) / 12) - 1);
/** Long and short: moves the odd sixteenths later. */
const swung = (at, swing) => at + (Math.floor(at + 1e-6) % 2 ? 0.6 * swing : 0);
/** The events of a bar that start in step 0..15; a note sounds at time + (at - step) * seconds of a step. */
export const eventsAt = (events, step) => events.filter((e) => Math.floor(e.at + 1e-6) === step);

// ---- bowls ----
/** How well the stick rubs at this speed, 0..1, and how much it jumps. */
export const rubForce = (speed) => { const x = Math.max(0, Math.min(1, speed)), t = Math.max(0, Math.min(1, (x - 0.03) / 0.32)); return t * t * (3 - 2 * t); };
export const rubJumps = (speed, rattle) => Math.max(0, Math.min(1, (speed - 0.72) / 0.25)) * rattle;
/** Turns a second of the hand -> what to send as rub1..4. */
export const rubOf = (turns) => 1 - Math.exp(-0.55 * Math.abs(turns));
export const swellSeconds = (p) => 0.5 * Math.pow(12, p.swell);
const LONG = [1, 1.25, 0.5, 0.85, 0.28, 1.35, 1.2];
/** Seconds until a bowl left alone is gone: another set, another length, and water makes it shorter. */
export const ringSeconds = (p, water = 0) => 11 * Math.pow(5, 2 * p.ring - 1) * LONG[p.set] * (1 - 0.45 * water);
/** How much each bowl hums, for ripples, light and lines on the page: the same sums as the sound. levels[0..3] are 0..1. */
export class BowlGlow {
  constructor() { this.levels = new Float32Array(4); }
  strike(bowl, strength) { this.levels[bowl] = Math.min(1, this.levels[bowl] + 0.75 * strength); }
  step(dt, rubs, hands, params) {
    const swell = swellSeconds(params);
    for (let i = 0; i < 4; i++) { const f = rubForce(rubs[i] || 0); let v = this.levels[i]; if (f > v) v += (f - v) * (1 - Math.exp(-dt / swell)); else v *= Math.exp(-dt * (6.9 / ringSeconds(params, params['water' + (i + 1)]) + 9 * (hands[i] || 0))); this.levels[i] = v; }
    return this.levels;
  }
}

// ---- floor ----
/** Which step of the mood's five safe notes a tile is. */
export function tileStep(p, tile) {
  const x = tile % FLOOR.across, y = Math.floor(tile / FLOOR.across);
  if (p.layout === 1) { const right = x >= 4 ? 1 : 0, back = y >= 3 ? 1 : 0, i = (x % 4) + 2 * (y % 3); return 2 * i + [0, 3, 1, 4][right + 2 * back]; }
  if (p.layout === 2) return (x < 4 ? 3 - x : x - 4) + 2 * y;
  return x + 2 * y;
}
const floorLow = (p) => 36 + 12 * p.octave + homeOf(p.key) + p.tune;
/** The pitch (as a note number, 60 = middle C) of anything on the floor's wire: a tile, a bass or a chord note. */
export function floorPitch(p, note, robot = 0) {
  const safe = MOODS[p.mood].safe; if (note >= FLOOR.chords) return pitchAt(safe, note - FLOOR.chords, 48 + homeOf(p.key) + p.tune); if (note >= FLOOR.bass) return pitchAt(safe, note - FLOOR.bass, 24 + homeOf(p.key) + p.tune);
  let q = pitchAt(safe, tileStep(p, note - FLOOR.first), floorLow(p)) + (p.robots === 1 && robot > 0 ? [0, 0, 12, -12, 12][robot] : 0); while (q > 88) q -= 12; while (q < 33) q += 12; return q;
}
/** For writing on a tile: { pitch, name, home } (home = it is the key's home note). */
export const tileInfo = (p, tile) => { const pitch = floorPitch(p, FLOOR.first + tile); return { pitch, name: noteName(pitch), home: mod(pitch - p.tune - p.key, 12) === 0 }; };
/** 0 = asleep, 1 to 4 = how much of the band plays. robots: how many are on the floor. energy: from Dance. */
export function grooveLevel(p, robots, energy) { const need = p.wakes + 1; return p.groove === 0 || robots < need ? 0 : Math.max(1, Math.min(4, 1 + (robots - need) + (energy > 0.3 ? 1 : 0) + (energy > 0.65 ? 1 : 0) + (need === 4 || robots === 4 ? 1 : 0))); }
/** How wild the dancing is. step(strength) at every step of anyone, energy(dt) once a frame; send that as `energy`. */
export class Dance { constructor() { this.v = 0; } step(strength) { this.v = Math.min(1.3, this.v + 0.05 + 0.13 * strength); } energy(dt) { this.v *= Math.exp(-dt / 3.2); return Math.min(1, this.v); } }
/** Where a step should sound: position in steps now (with fraction) -> position to play it at. */
export function snapStep(p, now) { const g = [0, 1, 2, 4][p.snap]; if (!g) return now; const near = Math.round(now / g) * g; return now - near >= 0 && now - near < 0.35 * g ? now : Math.ceil(now / g) * g; } // a little late counts as in time

// drums of the floor: 0 kick 1 snare 2 clap 3 hat 4 open hat 5 tom 6 shaker 7 knock. Each: [from level, drum, sixteen steps, how they change every other bar]
const X = { X: 1, x: 0.72, o: 0.45 };
const BAND = [null,
  { name: 'HEARTBEAT', drums: [[1, 0, 'X..x............'], [2, 6, '..o...o...o...o.'], [3, 7, '........x.......'], [3, 0, '........x..o....'], [4, 3, 'o.o.o.o.o.o.o.oo']], bass: [[2, 'X...............', 'a'], [3, '........x.....o.', 'ae']], chords: [[2, 'X...............', 15], [4, '......o...o.....', 2]] },
  { name: 'DISCO', drums: [[1, 0, 'X...X...X...X...'], [2, 3, '..x...x...x...x.'], [3, 2, '....X.......X...'], [3, 4, '..x...x...x...x.'], [4, 6, 'oxoxoxoxoxoxoxox'], [4, 5, '..............xo']], bass: [[2, 'X..x..x...x.x...', 'aAaAae'], [4, '......o.......o.', 'A']], chords: [[3, '..x..x....x..x..', 1.4]] },
  { name: 'SLOW WALK', drums: [[1, 0, 'X.........x.....'], [2, 3, 'x..ox..ox..ox..o'], [2, 1, '....x.......x...'], [3, 7, '......o..o......'], [4, 6, 'o.o.o.o.o.o.o.o.']], bass: [[1, 'X...x...x...x...', 'abde'], [3, '..............o.', 'c']], chords: [[2, '......x.........', 6], [3, '..............o.', 2]] },
  { name: 'HAND DRUMS', drums: [[1, 5, 'X..x..x...x.x...'], [2, 0, 'X.......x.......'], [2, 7, '..x...x.x...x..x'], [3, 6, 'xoxoxoxoxoxoxoxo'], [4, 2, '....x.......x..o'], [4, 5, '.o...o...o.o...o']], bass: [[2, 'X.....x.....x...', 'aAe'], [4, '...x......o.....', 'da']], chords: [[3, 'X.....x.........', 4]] },
  { name: 'NIGHT DRIVE', drums: [[1, 0, 'X.......X.......'], [2, 1, '....X.......X...'], [2, 3, 'x.x.x.x.x.x.x.x.'], [3, 0, '..........x.....'], [4, 4, '......x.......x.'], [4, 5, '............x.xx']], bass: [[2, 'X.x.x.x.x.x.x.x.', 'aaaaaaAa']], chords: [[1, 'X...............', 15.5], [4, '......x.........', 2]] },
  { name: 'SKIPPING', drums: [[1, 0, 'X.......x.......'], [1, 7, '....x.......x...'], [2, 3, 'x..xx..xx..xx..x'], [3, 1, '....x.......x..o'], [4, 5, '.......o......xx']], bass: [[2, 'X...x..xx...x...', 'aeAae'], [4, '......o.......o.', 'd']], chords: [[2, '..x...x...x...x.', 1]] },
  { name: 'ROBOT MARCH', drums: [[1, 0, 'X...X...X...X...'], [1, 1, '..o...o...o.o.oo'], [2, 1, '....x.......x...'], [3, 4, '........x.......'], [3, 7, 'x..x..x.x..x..x.'], [4, 5, '....x..xx..x.xxx']], bass: [[2, 'X...x...X...x...', 'aeae'], [4, '......x.......x.', 'cd']], chords: [[3, 'X..x..x.........', 1.6]] },
];
const STEP_OF = { a: 0, A: 5, b: 1, c: 2, d: 3, e: 3 };
/** The chord the floor stands on: the step (0..4) of the lowest tile somebody holds, home when nobody does. */
export const floorRoot = (p, tiles) => (tiles.length ? mod(Math.min(...tiles.map((t) => tileStep(p, t))), 5) : 0);
/** One bar of the band under the floor: [{ at (steps, 0..16), length (steps), pitch (note on the wire), vel }], soonest first.
 *  tiles: the tiles somebody stands on when the bar is planned. */
export function grooveBar(p, level, bar, tiles = []) {
  const g = BAND[p.groove], out = []; if (!g || level <= 0) return out; const root = floorRoot(p, tiles), put = (at, length, pitch, vel) => out.push({ at: swung(at, p.swing), length, pitch, vel });
  for (const [from, drum, row] of g.drums) if (level >= from) for (let s = 0; s < 16; s++) { const v = X[row[s]]; if (v && !(drum === 5 && from === 4 && bar % 2 === 0)) put(s, 1, FLOOR.drums + drum, v * (0.9 + 0.1 * luck(bar, s, drum))); }
  if (level >= 3 && bar % 4 === 3) for (const s of [14, 15]) put(s, 1, FLOOR.drums + (level > 3 ? 1 : 5), 0.5 + 0.1 * (s - 14));
  for (const [from, row, steps] of g.bass) if (level >= from) { let i = 0; for (let s = 0; s < 16; s++) { const v = X[row[s]]; if (!v) continue; let end = s + 1; while (end < 16 && !X[row[end]]) end++; put(s, Math.min(end - s, 6) * 0.86, FLOOR.bass + mod(root + STEP_OF[steps[i++ % steps.length]], 16), v * 0.9); } }
  const top = [root, root + 2, root + 4].map((d) => (d > 8 ? d - 5 : d) + 5); for (const [from, row, length] of g.chords) if (level >= from) for (let s = 0; s < 16; s++) { const v = X[row[s]]; if (v) for (const d of top) put(s, length, FLOOR.chords + d, v * 0.75); }
  return out.sort((a, b) => a.at - b.at || a.pitch - b.pitch);
}

// ---- dice ----
const LOW = { tune: 48, bass: 24, chords: 48 }, CUP = Object.fromEntries(CUPS.map((c) => [c.id, c]));
export const cupOf = (note) => (note >= 96 ? -1 : note >= 64 ? 0 : note >= 40 ? 2 : note >= 16 ? 1 : 3);
/** The pitch (60 = middle C) of a note on the wire of the dice; drums and rolling dice give null. */
export function dicePitch(p, note) { const c = CUPS[cupOf(note)]; return !c || c.id === 'beat' ? null : pitchAt(MOODS[p.mood].full, note - c.from, LOW[c.id] + homeOf(p.key) + p.tune); }

/** A throw. cup: 0 tune, 1 bass, 2 chords, 3 beat, 4 the big die. held: the dice left lying, of ['notes', 'rhythm', 'sound'].
 *  number: any whole number the thrower picks (everybody gets the same one). Gives the settings that change, to send as usual. */
export function throwDice(cup, held, number) {
  if (cup === 4) return { chords: Math.floor(luck(number, 99) * BIG_DIE.length) }; const id = CUPS[cup].id, out = {}, left = ['notes', 'rhythm', 'sound'].filter((d) => !held.includes(d)); if (!left.length) return out;
  left.forEach((d) => { out[`${id}.${d}`] = Math.floor(luck(number, cup, d.length, d.charCodeAt(0)) * 6); }); if (left.some((d) => d !== 'sound')) out[`${id}.seed`] = Math.floor(luck(number, cup, 7) * 10000); return out;
}

const WAYS = [[0, 0, 3, 0], [0, 3, 4, 0], [0, 5, 3, 4], [3, 4, 5, 0], [0, 3, 0, 3], [5, 3, 2, 4]];
/** The chord of a bar as a step of the scale (0 = home). Chords that would sound sour in this mood move to a neighbour. */
export function chordOf(p, bar) { const full = MOODS[p.mood].full, fifth = (r) => pitchAt(full, r + 4, 0) - pitchAt(full, r, 0); let r = WAYS[p.chords][mod(bar, 4)]; for (let i = 0; i < 7 && fifth(r) !== 7; i++) r = mod(r + (r > 3 ? -2 : 2) + (i > 2 ? 1 : 0), 7); return r; }
export const CHORD_WORDS = Object.freeze(['HOME', 'SECOND', 'THIRD', 'FOURTH', 'FIFTH', 'SIXTH', 'SEVENTH']);
/** The step nearest to d that belongs to the chord on r. */
const nearest = (d, r) => { for (let i = 0; i < 4; i++) for (const q of [d + i, d - i]) if ([0, 2, 4].includes(mod(q - r, 7))) return q; return d; };
/** Puts a step into the window from w on. */
const into = (d, w) => w + mod(d - w, 7);

const TUNE_TIMES = [
  [[0, 8], [0, 6], [0, 10], [2, 8]], [[0, 2, 4, 6, 8, 12], [0, 4, 6, 8, 10, 12], [0, 2, 4, 8, 10, 12], [0, 4, 8, 10, 12, 14]], [[0, 3, 4, 7, 8, 12], [0, 3, 4, 8, 11, 12], [0, 4, 7, 8, 11, 12, 15]],
  [[2, 5, 7, 10], [0, 3, 6, 10, 14], [2, 6, 7, 11, 14]], [[0, 1, 2, 3, 6, 8, 12], [0, 2, 3, 4, 6, 7, 8, 12], [0, 4, 5, 6, 7, 10, 12, 14]], [[0, 3, 6], [0, 2, 4, 7], [2, 4, 6, 8]]];
const ANSWER = [[0, 2, 4, 6, 10], [2, 4, 6, 8], [0, 3, 6, 8]];
function tuneBar(p, bar, add) {
  const seed = p['tune.seed'], long = [1, 2, 4][p.lasts], at = mod(bar, long), round = Math.floor(bar / long), how = p['tune.rhythm'], way = p['tune.notes'], r = chordOf(p, bar), last = long > 1 && at === long - 1;
  let times = oneOf(TUNE_TIMES[how], luck(seed, 1)); if (how === 5 && at % 2 === 1) times = oneOf(ANSWER, luck(seed, 2)); else if (last && how !== 0) times = times.filter((t) => t < 10); else if (long === 4 && at === 2) times = oneOf(TUNE_TIMES[how], luck(seed, 3)); times = [...times];
  if (round > 0 && p.change > 0) { const l = luck(seed, round, 4); if (times.length > 3 && l < p.change * 0.6) times.splice(1 + Math.floor(luck(seed, round, 5) * (times.length - 2)), 1); else if (l > 1 - p.change * 0.5) { const t = 2 * Math.floor(luck(seed, round, 6) * 6) + 1; if (!times.includes(t)) times.push(t); times.sort((a, b) => a - b); } }
  const n = times.length, home = 10 + Math.floor(luck(seed, 8) * 3), side = luck(seed, 9) < 0.5 ? 1 : -1; let before = null, walk = 0;
  for (let i = 0; i < n; i++) {
    const t = times[i], x = n > 1 ? i / (n - 1) : 0, z = (x + luck(seed, 10)) % 1, tri = 1 - 4 * Math.abs(z - 0.5); walk += Math.floor(luck(seed, 11, at % 2, i) * 5) - 2; if (Math.abs(walk) > 5) walk = -Math.sign(walk) * 2;
    let d = home + [Math.round(-3 + 8 * x), Math.round(5 - 8 * x), Math.round(4 * tri), (i % 2 ? 4 : -1) * side + (at % 2), i % 3 === 1 ? side : 0, walk][way];
    if (t % 4 === 0 || i === n - 1) d = nearest(d, r); if (d === before && way !== 4) d = nearest(d + (luck(seed, 12, i) < 0.5 ? 1 : -1) * 2, r); if (last && i === n - 1) { const h = [d - 2, d - 1, d, d + 1, d + 2].find((q) => mod(q - r, 7) === 0); if (h !== undefined) d = h; }
    d = Math.max(3, Math.min(19, d)); before = d; const next = i < n - 1 ? times[i + 1] : 16; add(0, t, Math.min(next - t, how === 0 ? 9 : 5) * (how === 3 ? 0.6 : 0.88), 64 + d, 0.62 + (t % 4 === 0 ? 0.2 : t % 2 === 0 ? 0.08 : 0) + 0.1 * luck(seed, 13, i));
  }
}
const BASS_TIMES = [[0], [0, 2, 4, 6, 8, 10, 12, 14], [0, 4, 8, 12], [2, 6, 10, 14], [0, 3, 8, 11], [0, 3, 6, 8, 11, 14]];
function bassBar(p, bar, add) {
  const seed = p['bass.seed'], how = p['bass.rhythm'], way = p['bass.notes'], r = into(chordOf(p, bar), 4), next = into(chordOf(p, bar + 1), 4), times = [...BASS_TIMES[how]], round = Math.floor(bar / 4), n = times.length; if (how === 0 && bar % 2 && luck(seed, 1) < 0.6) times.push(12);
  times.forEach((t, i) => {
    let d = r + [0, i % 2 ? 7 : 0, [0, 2, 4, 7][i % 4], [7, 4, 2, 0][i % 4], i % 2 ? 4 : 0, i === 0 ? 0 : oneOf([0, 2, 4, 7, -3, 0], luck(seed, 2, i))][way]; if (n > 4 && (way === 2 || way === 3)) d = r + (way === 2 ? [0, 0, 2, 2, 4, 4, 7, 7] : [7, 7, 4, 4, 2, 2, 0, 0])[i % 8];
    if (t >= 12 && times.length > 1 && i === times.length - 1 && next !== r && (how === 2 || luck(seed, 3, bar % 4) < 0.3 + 0.5 * p.change)) d = next + (next > r ? -1 : 1); if (round > 0 && i > 0 && t % 4 && luck(seed, round, i) < 0.2 * p.change) return;
    add(1, t, how === 0 ? (times.length > 1 && i === 0 ? 11.5 : t ? 3.5 : 15) : Math.min((times[i + 1] ?? 16) - t, 4) * (how === 3 || how === 5 ? 0.6 : 0.85), 16 + Math.min(23, d < 4 ? d + 7 : d), 0.7 + (t === 0 ? 0.2 : t % 4 === 0 ? 0.1 : 0) + 0.06 * luck(seed, 4, i));
  });
}
const CHORD_TIMES = [[[0, 15.3]], [[0, 3], [4, 3], [8, 3], [12, 3]], [[2, 1.5], [6, 1.5], [10, 1.5], [14, 1.5]], [[0, 1.2], [3, 1.2], [10, 1.2]], null, [[0, 5.5], [6, 9]]];
function chordBar(p, bar, add) {
  const seed = p['chords.seed'], how = p['chords.rhythm'], r = chordOf(p, bar); let way = p['chords.notes']; if (way === 5) way = Math.floor(luck(seed, 1, bar % 4) * 5);
  const w = way === 3 ? 0 : way === 2 ? 11 : 6 + Math.floor(luck(seed, 2) * 2), tones = (way === 1 ? [into(r, 3), into(r, 3) + 4, into(r, 3) + 9] : way === 4 ? [into(r + 2, w), into(r + 4, w), into(r + 6, w), into(r + 8, w)] : [into(r, w), into(r + 2, w), into(r + 4, w)]).sort((a, b) => a - b);
  if (how === 4) { const list = [...tones, tones[0] + 7], up = luck(seed, 3), order = up < 0.4 ? [0, 1, 2, 3] : up < 0.7 ? [0, 2, 1, 3] : [3, 2, 1, 0], fast = luck(seed, 4) < 0.35 ? 1 : 2; for (let i = 0; i * fast < 16; i++) add(2, i * fast, fast * 2.2, 40 + list[order[i % 4] % list.length], 0.5 + (i % 4 === 0 ? 0.18 : 0) + 0.06 * luck(seed, 5, i)); return; }
  for (const [t, len] of CHORD_TIMES[how]) { if (bar >= 4 && t > 0 && luck(seed, Math.floor(bar / 4), t) < 0.25 * p.change) continue; tones.forEach((d) => add(2, t, len, 40 + Math.min(23, d), 0.62 + (t === 0 ? 0.12 : 0))); }
}
/** The drums of the beat cup: 0 kick 1 snare 2 clap 3 tick 4 open tick 5 low drum 6 high drum 7 shaker 8 ding 9 the odd one. */
export const DICE_DRUMS = Object.freeze(['KICK', 'SNARE', 'CLAP', 'TICK', 'LONG TICK', 'LOW DRUM', 'HIGH DRUM', 'SHAKER', 'DING', 'ODD ONE']);
const BEATS = [ // [kicks to choose from], snare, ticks
  [['X.....x.x.......', 'X.......x.x.....', 'X..x......x.....'], '....X.......X...', 'x.o.x.o.x.o.x.o.'], [['X.........x.....', 'X.....x.........'], '........X.......', 'x...o...x...o...'], [['X...X...X...X...'], '....x.......x...', '..x...x...x...x.'],
  [['X.....x.x.......', 'X.......X.x.....'], '....X.......X...', 'x.x.x.x.x.x.x.x.'], [['X.x.......x..x..', 'X..x..x...x.....', 'X.........xx....'], '....X..o.o..X..o', 'x.x.xxx.x.x.x.xx'], [['X...x...X...x...', 'X...X...X.x.X...'], 'o.oox.ooo.oox.oo', '....x.......x...']];
function beatBar(p, bar, add) {
  const seed = p['beat.seed'], way = p['beat.notes'], [kicks, snare, ticks] = BEATS[p['beat.rhythm']], hit = (row, drum, v = 1, keep = () => true) => { for (let s = 0; s < 16; s++) if (X[row[s]] && keep(s)) add(3, s, 1, drum, Math.min(1, X[row[s]] * v * (0.88 + 0.12 * luck(seed, s, drum)))); }, few = way === 4, end = bar % 4 === 3;
  hit(oneOf(kicks, luck(seed, 1)), 0, way === 0 ? 1 : 0.92, few ? (s) => s === 0 || s === 8 || s === 10 : undefined); hit(snare, way === 1 ? 2 : 1, 0.9, few ? (s) => X[snare[s]] > 0.9 || snare[s] === 'x' : undefined); if (way === 1) { hit(snare, 1, 0.5, (s) => snare[s] === 'X'); add(3, luck(seed, 2) < 0.5 ? 7 : 11, 1, 2, 0.5); add(3, 15, 1, 2, 0.4); }
  if (!few) hit(ticks, 3, way === 2 ? 0.85 : 0.75); if (way === 2 || way === 5) { hit('oooooooooooooooo', 7, 1, (s) => luck(seed, 3, s % 8) < 0.7); add(3, oneOf([2, 6, 10, 14], luck(seed, 4)), 2, 4, 0.6); if (way === 2) for (const s of [3, 6, 11, 14]) if (luck(seed, 5, s) < 0.5) add(3, s, 1, 8, 0.5); }
  if (way === 0) { add(3, oneOf([6, 7, 11], luck(seed, 6)), 1, 5, 0.65); if (luck(seed, 7) < 0.6) add(3, 14, 1, 5, 0.55); } if (way === 3 || way === 5) for (let s = 0; s < 16; s++) if (s % 4 && luck(seed, 8, s) < (way === 3 ? 0.42 : 0.2)) add(3, s, 1, luck(seed, 9, s) < 0.5 ? 5 : 6, 0.45 + 0.3 * luck(seed, 10, s));
  if (few) add(3, oneOf([4, 6, 12, 14], luck(seed, 11)), 2, 9, 0.55); else if (luck(seed, 12) < 0.6) add(3, oneOf([10, 13, 15], luck(seed, 13)), 1, 9, 0.45); if (end && !few) for (const s of [12, 13, 14, 15]) if (luck(seed, 14, s) < 0.65) add(3, s, 1, [6, 6, 5, 1][s - 12], 0.5 + 0.08 * (s - 12));
}
/** One bar of everything on the table: [{ cup, at (steps, 0..16), length (steps), pitch (note on the wire), vel }], soonest first.
 *  bar: counted from when the dice started playing. Cups turned upside down (level 0) are left out. */
export function diceBar(p, bar) {
  const out = [], roll = p['beat.rhythm'] === 3 && p['beat.level'] > 0.01, when = (t) => { const q = Math.floor(t / 4), x = t - 4 * q; return roll ? 4 * q + (x < 2 ? x * 4 / 3 : 8 / 3 + (x - 2) * 2 / 3) : swung(t, p.swing); }; // a shuffling beat takes the others along
  const add = (cup, at, length, pitch, vel) => { if (p[CUPS[cup].id + '.level'] > 0.01) out.push({ cup, at: when(at), length, pitch, vel }); }; tuneBar(p, bar, add); bassBar(p, bar, add); chordBar(p, bar, add); beatBar(p, bar, add);
  out.sort((a, b) => a.at - b.at || a.pitch - b.pitch); return out.filter((e, i) => !(i && out[i - 1].pitch === e.pitch && out[i - 1].at === e.at));
}
/** The name of the face a die shows, for signs and shouts. */
export const faceName = (p, cup, die) => (cup === 4 ? BIG_DIE[p.chords] : FACES[CUPS[cup].id][die][p[`${CUPS[cup].id}.${die}`]]);
export const startOf = (kind) => ({ ...ROOM_GEAR[kind].sounds[0].params });
