// The ten drum kits on both drum machines: which one is on, its own drum names, settings kept for each
// kit, and the beat that was made for it. The kits themselves are in sound/kits.js.
import { DEAF, KIT_IDS, KIT_KNOB, KIT_MAP, KIT_TITLES, MACHINES, kitDrums, kitOf, kitStart } from '../sound/kits.js';
import { BLANK, semiLetter } from './patterns.js';
import { same } from './parts.js';

export { KIT_KNOB };
export const TITLES = Object.freeze(['OWN SOUND', ...KIT_IDS.map((k) => KIT_TITLES[k].toUpperCase())]);
/** Our own beats for the kits, up to four bars, by the note of the drum in the kit. */
const KICK_TUNE = [[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0], [-2, 0, 0, -2, 0, 0, 0, 0, 0, 0, -4, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 7, 0, 0, 0, 0, 0], [5, 0, 0, 3, 0, 0, 0, 0, 0, 0, -2, 0, 0, 0, -4, 0]]; // the long bass plays the tune, in half steps
const MADE = {
  singing: { bpm: 142, swing: 0.0, kick: KICK_TUNE, rows: { 36: ['X.....x...X.....', 'x..x......x.....', 'X.....x...X.....', 'x..x......X...x.'], 38: ['........X.......', '........X.......', '........X.......', '........X.....x.'], 39: ['........x.......', '........x.......', '........x.......', '........x.......'], 42: ['x.x.x.x.x.f.x.x.', 'x.x.f.x.x.x.f.f.', 'x.x.x.x.x.f.x.x.', 'x.f.x.x.f.f.ff..'], 46: ['................', '......x.........', '................', '..............x.'], 37: ['...x......x..x..', '..x..........x..', '...x......x..x..', '..x.............'], 49: ['x...............', '................', '................', '................'] } },
  robot: { bpm: 126, swing: 0.0, rows: { 36: ['X..x....X.x.....', 'X..x....X....x..', 'X..x....X.x.....', 'X..x..x.X.x..x..'], 38: ['....X.......X..x', '....X..x....X...', '....X.......X..x', '....X..x....X.xx'], 42: ['x.x.x.x.x.x.x.x.', 'x.x.xxx.x.x.x.x.', 'x.x.x.x.x.x.x.x.', 'x.x.xxx.x.x.x.x.'], 46: ['..............x.', '..........x.....', '..............x.', '..........x.....'], 56: ['x..x..x.........', '......x..x..x...', 'x..x..x.........', '......x..x......'], 45: ['................', '..............x.', '................', '............x...'], 47: ['.........x......', '................', '.........x......', '..............x.'], 37: ['.x...x....x..x..', '.x...x......x...', '.x...x....x..x..', '.x...x..........'] } },
  dusty: { bpm: 87, swing: 0.71, rows: { 36: ['X.....xX..x.....', 'X..x...X.x......', 'X.....xX..x..x..'], 38: ['....X.......X...', '....X.......X...', '....X.......X.x.'], 42: ['x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x...', 'x.x.x.x.x.x.x.x.'], 46: ['................', '..............x.', '................'], 37: ['..........x.....', '.x..............', '..........x.....'], 70: ['..x...x...x...x.', '..x...x...x...x.', '..x...x...x...x.'] } },
  organbox: { bpm: 124, swing: 0.0, rows: { 36: ['x.....x.x.....x.', 'x.....x.x.....x.', 'x.....x.x.....x.', 'x.....x.x...x...'], 37: ['x.....x.....x...', '....x.....x.....', 'x.....x.....x...', '....x.....x.....'], 75: ['..........x.....', '......x.......x.', '..........x.....', '..............x.'], 42: ['x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x.x.'], 70: ['xxxxxxxxxxxxxxxx', 'xxxxxxxxxxxxxxxx', 'xxxxxxxxxxxxxxxx', 'xxxxxxxxxxxxxxxx'], 38: ['....x.......x...', '....x.......x...', '....x.......x...', '....x.......x.x.'], 45: ['..............x.', '..x.............', '..............x.', '..x.........x.x.'], 47: ['...x............', '........x..x....', '...x............', '........xx......'], 50: ['................', '............x...', '................', '................'] } },
  club: { bpm: 123, swing: 0.24, rows: { 36: ['X...X...X...X...', 'X...X...X...X...', 'X...X...X...X...', 'X...X...X...X.x.'], 39: ['....X.......X...', '....X.......X...', '....X.......X...', '....X.......X..x'], 46: ['..x...x...x...x.', '..x...x...x...x.', '..x...x...x...x.', '..x...x...x...x.'], 42: ['x..xx..xx..xx..x', 'x..xx..xx..xx..x', 'x..xx..xx..xx..x', 'x..xx..xx..xx...'], 70: ['xxxxxxxxxxxxxxxx', 'xxxxxxxxxxxxxxxx', 'xxxxxxxxxxxxxxxx', 'xxxxxxxxxxxxxxxx'], 45: ['...x......x.....', '...x.........x..', '...x......x.....', '...x......x.x...'], 47: ['......x......x..', '......x...x.....', '......x......x..', '......x......xx.'], 49: ['x...............', '................', '................', '................'] } },
  machine: { bpm: 143, swing: 0.0, rows: { 36: ['X...X...X...X...', 'X...X...X...X...', 'X...X...X...X...', 'X...X...X...X...'], 35: ['.xXx.xXx.xXx.xXx', '.xXx.xXx.xXx.xXx', '.xXx.xXx.xXx.xXx', '.xXx.xXx.xXx.xXx'], 42: ['xxxxxxxxxxxxxx.x', 'xxxxxxxxxxxxxx.x', 'xxxxxxxxxxxxxx.x', 'xxxxxxxxxxxxxx.x'], 46: ['..x...x...x...x.', '..x...x...x...x.', '..x...x...x...x.', '..x...x...x...x.'], 45: ['...x..x....x..x.', '...x..x..x...x..', '...x..x....x..x.', '...x..x..x...x..'], 38: ['............x...', '...........x..x.', '............x...', '......x.....x.x.'], 39: ['................', '....x.......x...', '....x.......x...', '....x.......x...'], 51: ['................', '................', 'x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x.x.'] } },
  computer: { bpm: 108, swing: 0.0, rows: { 36: ['X.....x.x.......', 'X.....x.x..x....', 'X.....x.x.......', 'X.....x.........'], 38: ['....X.......X...', '....X.......X...', '....X.......X...', '....X...........'], 42: ['x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x...', 'x.x.x.x.x.x.x.x.', 'x.x.x...........'], 46: ['................', '..............x.', '................', '................'], 56: ['..x..x..x..x....', '................', '..x..x..x..x....', '................'], 50: ['................', '................', '................', '......X.xx......'], 47: ['................', '................', '................', '..........X.x...'], 45: ['................', '................', '................', '............X.XX'], 39: ['................', '................', '....x.......x...', '................'], 49: ['x...............', '................', '................', '................'] } },
  island: { bpm: 98, swing: 0.0, rows: { 36: ['X...x...X...x...', 'X...x...X...x...', 'X...x...X...x.x.'], 38: ['...X..X....X..X.', '...X..X....X..X.', '...X..X....X....'], 40: ['................', '..............xx', '............xxxx'], 42: ['x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x.x.'], 70: ['.x.x.x.x.x.x.x.x', '.x.x.x.x.x.x.x.x', '.x.x.x.x.x.x.x.x'], 45: ['..x......x......', '..x.......x.x...', '..x......x......'], 47: ['.....x..x.......', '.....x..x......x', '.....x..x.......'], 56: ['........x.x.....', '................', '........x.x.....'], 37: ['x..x..x.........', '................', 'x..x..x.........'] } },
  breaks: { bpm: 172, swing: 0.18, rows: { 36: ['X.X.......X.....', 'X.X.......X.....', 'X.X.......XX....', 'X.....X...X.X...'], 38: ['....X.......X...', '....X.......X...', '....X.......X...', '....X..X....X.XX'], 40: ['.......x.x.....x', '.......x.x.....x', '.......x.x.....x', '.........x......'], 42: ['x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x.x.'], 46: ['................', '..............x.', '................', '................'], 49: ['x...............', '................', '................', '................'], 47: ['................', '................', '......x..x......', '................'] } },
  scrapyard: { bpm: 70, swing: 0.0, rows: { 36: ['X......xX.......', 'X..x....X.....x.'], 38: ['....X.......X...', '....X.......X..x'], 42: ['x...x.x...x.x.x.', 'x...x.x.x.x.x...'], 46: ['..x.......x.....', '..x.......x.....'], 45: ['..x.......x.....', '......x.........'], 47: ['.....x..........', '.........x......'], 50: ['.............x..', '...........x....'], 70: ['......x.........', '............x...'], 49: ['x...............', '................'] } },
};
/** Every name a drum can have on this machine, for the sheet of words. */
export const allNames = (kind, own) => [...new Set([...Object.values(own), ...KIT_IDS.flatMap((k) => kitDrums(kind, k).map((d) => d.name.trim()))])];

/** The drum of the machine that plays this note of the kit best. */
function drumFor(kind, kit, note) { let best = null, off = 99; for (const d of MACHINES[kind]) { const m = KIT_MAP[kit][d.id]; if (m[0] === +note && Math.abs(m[1]) < off) { best = d.id; off = Math.abs(m[1]); } } return best; }

export class Kits {
  /** kind: 'boomyDrums' or 'punchyDrums'; names: what the machine calls its own drums { id: name }; start(): the machine's own first settings */
  constructor({ kind, names, values, beats, clock, kit }) {
    Object.assign(this, { kind, names, values, beats, clock, kit }); this.starts = TITLES.map((_, n) => (n ? kitStart(kind, n) : Object.fromEntries([...values.k].map(([id, k]) => [id, k.default])))); this.load(null);
  }
  get now() { return this.values.v.kit; }
  get title() { return TITLES[this.now]; }
  /** Does this knob do something with the kit that is on? */
  works(id) { return !(DEAF[kitOf(this.now)] || []).includes(id); }
  name(id) { const n = this.now; return n ? KIT_MAP[KIT_IDS[n - 1]][id][2].trim() : this.names[id]; }
  settings() { const p = this.values.all(); delete p.volume; delete p.kit; return p; }
  /** Another kit, also in the middle of a beat. What was turned on a kit comes back with it. */
  choose(n) {
    n = (n + TITLES.length) % TITLES.length; if (n === this.now) return; const { values } = this; this.kept[this.now] = this.settings(); values.set('kit', n);
    const to = { ...this.starts[n], ...this.kept[n] }; for (const id in to) if (id !== 'volume' && id !== 'kit') values.set(id, to[id]); this.rename();
  }
  /** Back to how the kit sounds in its clip. */
  fresh() { const to = this.starts[this.now]; for (const id in to) if (id !== 'volume' && id !== 'kit') this.values.set(id, to[id]); }
  rename() { for (const d of this.beats.drums) d.name = this.name(d.id); this.beats.fresh = true; }
  // ---- the beat that belongs to a kit ----
  rowsFor(n) {
    const m = MADE[KIT_IDS[n - 1]], { ids } = this.beats, slots = Array.from({ length: 4 }, () => this.beats.whole([]));
    for (const note in m.rows) { const at = ids.indexOf(drumFor(this.kind, KIT_IDS[n - 1], note)); if (at >= 0) m.rows[note].forEach((r, b) => { const old = slots[b][at]; slots[b][at] = [...r].map((c, i) => (c === '.' ? old[i] : c)).join(''); }); }
    const k = this.beats.tuned.indexOf('kick'); if (m.kick && k >= 0) m.kick.forEach((l, b) => { slots[b][ids.length + k] = l.map(semiLetter).join(''); }); return slots;
  }
  state() { const { book, swing } = this.beats; return { slots: book.slots.map((s) => [...s]), now: book.now, chain: book.chain, swing, bpm: this.clock.bpm, name: book.name }; }
  put(s) { const { beats } = this, { book } = beats; book.slots = s.slots.map((r) => [...r]); book.now = s.now; book.chain = s.chain; book.undo = null; book.copying = false; book.name = s.name ?? -1; beats.swing = s.swing; this.clock.setBpm(s.bpm); beats.edited(); }
  /** Is the beat of this kit on, just as it was made? */
  get playing() { return !!this.mine && this.now > 0 && this.beatOf === this.now; }
  /** Puts in the beat of the kit; the same button brings back what was there. Nothing is ever lost. */
  swapBeat() {
    const n = this.now, { book } = this.beats; if (!n) return 'none';
    if (this.playing) { const s = this.mine; this.mine = null; this.beatOf = 0; this.put(s); return 'mine'; }
    const m = MADE[KIT_IDS[n - 1]], slots = this.rowsFor(n), untouched = this.mine && this.beatOf && JSON.stringify(this.rowsFor(this.beatOf)) === JSON.stringify(book.slots); if (!untouched) this.mine = this.state();
    this.beatOf = n; this.put({ slots, now: 0, chain: slots.filter((s) => !book.isEmpty(s)).length > 1, swing: m.swing, bpm: m.bpm, name: -1 }); return 'kit';
  }
  /** What the screen calls the beat, if it is the kit's own. */
  get beatName() { return this.playing ? 'BEAT OF ' + this.title : null; }
  // ---- remembering: only what differs ----
  data() {
    const kept = {}; for (const n in this.kept) { if (+n === this.now) continue; const d = {}, s = this.starts[n], q = this.kept[n]; for (const id in q) if (!same(q[id], s[id])) d[id] = q[id]; if (Object.keys(d).length) kept[n] = d; }
    return { kits: kept, ...(this.mine ? { mine: this.mine, beatOf: this.beatOf } : {}) };
  }
  load(p) {
    this.kept = {}; const { values } = this; if (p?.kits && typeof p.kits === 'object') for (const n in p.kits) if (this.starts[n] && p.kits[n] && typeof p.kits[n] === 'object') { const q = this.kept[n] = {}; for (const id in p.kits[n]) { const k = values.k.get(id), v = p.kits[n][id]; if (k && id !== 'kit' && Number.isFinite(v)) q[id] = values.fit(k, v); } }
    const m = p?.mine, ok = m && Array.isArray(m.slots) && m.slots.length === 4 && m.slots.every((s) => Array.isArray(s)) && Number.isFinite(m.bpm) && Number.isFinite(m.swing);
    this.mine = ok ? { slots: m.slots.map((s) => this.beats.whole(s)), now: Math.min(3, Math.max(0, m.now | 0)), chain: m.chain === true, swing: m.swing, bpm: m.bpm, name: Number.isInteger(m.name) && m.name >= -1 && m.name < this.beats.ready.length ? m.name : -1 } : null; this.beatOf = ok && this.starts[p.beatOf] ? +p.beatOf : 0; this.rename();
  }
  /** The controls. A piece adds where they are and how they look. */
  controls() {
    const { kit } = this, plain = TITLES.map((t) => `\u25C2 ${t} \u25B8`), hear = () => { if (!this.beats.running) this.beats.strike(this.beats.drum, 0.95); };
    return {
      kit: { id: 'kit', label: 'DRUM KIT', tip: 'Left half: the kit before. Right half: the next one. The machine\u2019s own drums and ten kits. Your beat stays', texts: plain, says: () => plain[this.now], act: (c) => { this.choose(this.now + (c.hx < 0 ? -1 : 1)); kit.say(this.now ? `KIT ${this.now} OF ${TITLES.length - 1}` : 'NO KIT', this.title); hear(); } },
      beat: { id: 'kitBeat', label: 'BEAT OF THIS KIT', tip: 'Puts in the beat that was made for this kit, with its tempo. Press again and yours comes back', texts: ['ITS BEAT', 'MY BEAT'], says: () => (this.playing ? 'MY BEAT' : 'ITS BEAT'), act: () => { const r = this.swapBeat(); kit.say(r === 'none' ? 'OWN SOUND' : r === 'kit' ? 'BEAT OF ' + this.title : 'YOUR BEAT', r === 'none' ? 'PICK A KIT FIRST' : r === 'kit' ? 'PRESS AGAIN FOR YOURS' : 'IS BACK'); }, gone: () => !this.now },
      reset: { id: 'kitFresh', label: 'AS MADE', tip: 'Puts all knobs of the drums back to how this kit was made', text: 'AS MADE', act: () => { this.fresh(); kit.say(this.title, 'AS IT WAS MADE'); hear(); } },
      lamp: (n) => ({ id: 'kit' + n, label: TITLES[n], tip: n ? 'Straight to this kit' : 'The machine\u2019s own drums', text: n ? String(n) : 'OWN', act: () => { this.choose(n); kit.say(n ? `KIT ${n} OF ${TITLES.length - 1}` : 'NO KIT', this.title); hear(); }, lit: () => (this.now === n ? 0.7 : 0) }),
    };
  }
}
