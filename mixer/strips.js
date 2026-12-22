// What a strip of the desk is: plain data, so there can be as many as there is gear. The desk itself only
// knows this shape and never asks where the sound comes from:
//   { id, color, name(), role(), controls: Map(id -> { id, label, min, max, steps?, tip, ends? }),
//     get(id), set(id, v), start(id), channel?, channels?, level?(), looks?(), look?(), setLook?(id) }
// One strip can turn several channels: members = their ids, spread(id, v) = what each of them gets, channels = their places in the levels.
// A control the strip does not have leaves a plain cover in the panel, or with `art` ('cables' or 'pedals') a picture.
import { keep } from '../sound/live/controls.js';

/** One colour for each gear spot, the same ones the effects board uses for its six ways in. */
export const SPOT_COLOURS = Object.freeze(['#e0a04a', '#58b3a2', '#d97a94', '#7f9fe0', '#a7bd58', '#b48be0']);
export const WALL_COLOUR = '#ef7f4d', BESIDE_COLOUR = '#7fd0de', BOARD_COLOUR = '#d9cbb0';
/** A name that fits on a strip: 'Talking box', 'Home keyboard'. (info.short is a whole sentence for some gear.) */
export function nameOf(info) { let n = info.name.replace(/ with .*/, ''); while (n.length > 20 && n.includes(' ')) n = n.slice(0, n.lastIndexOf(' ')); return n[0].toUpperCase() + n.slice(1); }

const ROLE = { wall: 'giant', board: 'board', boomyDrums: 'drums', punchyDrums: 'drums', acidBox: 'bass', fatSynth: 'bass', chordSynth: 'chords', glowSynth: 'chords', stringWall: 'chords', homeKeys: 'chords', glassKeys: 'lead', tinyCalc: 'lead', drumSet: 'drums' };
/** What a kind of sound usually does in a song; something new is a lead. */
export const roleOf = (kind) => ROLE[kind] || 'lead';

/** A strip for a gear spot: all 14 controls of the live desk. name() = what stands there now. channel = its place in the levels, or left out.
 *  without = controls that do nothing here; tips = other words for some: { volume: '...' }; oneLook = there is nothing to choose, so no LOOK button. */
export function spotStrip(mixer, id, { name, color = SPOT_COLOURS[0], channel = -1, without = [], tips = {}, oneLook = false }) {
  const kind = () => mixer.peek(id).kind;
  return { id, color, name, channel, oneLook, inMixes: true, role: () => roleOf(kind()), here: () => !!kind(), controls: new Map(mixer.channelControls.filter((k) => !without.includes(k.id)).map((k) => [k.id, tips[k.id] ? { ...k, tip: tips[k.id] } : k])),
    get: (c) => mixer.get(id, c), set: (c, v) => mixer.set(id, c, v), start: (c) => (START.at === mixer && START.id === id && START.look === mixer.look(id) && START.kind === kind() ? START.v : fresh(mixer, id, kind()))[c],
    looks: () => mixer.looks(id), look: () => mixer.look(id), setLook: (l) => mixer.setLook(id, l) };
}
// mixer.start() makes a new list every time; the panel asks for one control after the other
const START = { at: null, id: '', look: '', kind: null, v: {} };
const fresh = (mixer, id, kind) => { START.at = mixer; START.id = id; START.look = mixer.look(id); START.kind = kind; START.v = mixer.start(id); return START.v; };

/** The giant cable synth. It has its own cable into the effects board, so PEDALS does nothing for it. levelAt = sound.levelAt */
export const wallStrip = (mixer, levelAt) => spotStrip(mixer, 'wall', { name: () => 'Giant synth', color: WALL_COLOUR, channel: (levelAt('wall') - 4) / 2, without: ['pedals'], oneLook: true,
  tips: { volume: 'How loud the giant cable synth is. Three quarters up is as it was made', mute: 'Silences the giant synth, also on its way into the pedals', solo: 'Only the giant synth and other strips with SOLO on are heard' } });
/** What comes back from the pedals of the effects board. */
export const boardStrip = (mixer, levelAt) => spotStrip(mixer, 'board', { name: () => 'Effects board', color: BOARD_COLOUR, channel: (levelAt('board') - 4) / 2, without: ['pedals'], oneLook: true,
  tips: { volume: 'How loud everything that comes out of the pedals is', mute: 'Silences everything that comes out of the pedals', solo: 'Only what comes out of the pedals is heard' } });

/** One strip for all that stands beside the tables: singing bowls, dice orchestra, floor of lights. Each keeps its own channel and the
 *  way it likes to sound: where the knob starts, all three are as they were made; all the way down or up, they are there too. The knob itself
 *  shows the one whose start lies in the middle, so nothing more has to be saved than the three channels. */
export function besideStrip(mixer, levelAt, members = ['bowls', 'dice', 'floor']) {
  const starts = Object.fromEntries(members.map((m) => [m, mixer.start(m)])), lead = {}, tips = {
    volume: 'How loud the singing bowls, the dice orchestra and the floor of lights are, all three together. Three quarters up is as they were made', mute: 'Silences the bowls, the dice and the floor', solo: 'Only the bowls, the dice, the floor and other strips with SOLO on are heard' };
  const controls = new Map(mixer.channelControls.filter((k) => k.id !== 'pedals').map((k) => [k.id, tips[k.id] ? { ...k, tip: tips[k.id] } : k]));
  for (const c of controls.keys()) lead[c] = [...members].sort((a, b) => starts[a][c] - starts[b][c])[members.length >> 1];
  /** Where every one of them goes when the knob stands at v: [[member, value], ...] */
  const spread = (c, v) => { const k = controls.get(c), s = starts[lead[c]][c]; return members.map((m) => { const own = starts[m][c]; return [m, m === lead[c] || k.steps || own === s ? v : Math.round((v <= s ? (s > k.min ? k.min + (v - k.min) / (s - k.min) * (own - k.min) : own) : own + (v - s) / (k.max - s) * (k.max - own)) * 1000) / 1000]; }); };
  return { id: 'beside', color: BESIDE_COLOUR, name: () => 'Bowls, dice + floor', members, channels: members.map((m) => (levelAt(m) - 4) / 2), inMixes: true, role: () => 'beside', here: () => true, controls, spread,
    get: (c) => mixer.get(lead[c], c), set: (c, v) => { for (const [m, x] of spread(c, v)) mixer.set(m, c, x); }, start: (c) => starts[lead[c]][c] };
}

/** Big things with a strip of their own. A strip is there as soon as its id is in PLACES of sound/live/places.js, before that nobody sees it.
 *  Something new is one more line here. soon: true = it has a sound already but does not stand in the room yet: take that out when it does. */
const BIG = [
  { id: 'drumSet', name: 'Drums', color: '#e0655c', what: 'the drum set' },
  { id: 'deck', soon: true, name: 'DJ deck', color: '#8f8cf0', what: 'the DJ deck', role: 'beside' }, // whole songs: the starting mixes leave it in the middle
  { id: 'tubes', name: 'Tube drums', color: '#5fce8a', what: 'the tube drums', role: 'drums' },
];
/** All strips of the studio's desk in their order: the tables, then everything that stands by itself. tables = the strips of the gear spots. */
export function studioStrips(mixer, levelAt, tables, { soon = false } = {}) { // soon: also those that do not stand in the room yet (for the checks)
  const big = BIG.filter((b) => (soon || !b.soon) && levelAt(b.id) >= 0).map((b) => ({ ...spotStrip(mixer, b.id, { name: () => b.name, color: b.color, channel: (levelAt(b.id) - 4) / 2, without: ['pedals'], oneLook: true,
    tips: { volume: `How loud ${b.what} is. Three quarters up is as it was made`, mute: `Silences ${b.what}`, solo: `Only ${b.what} and other strips with SOLO on are heard` } }), ...(b.role ? { role: () => b.role } : {}) }));
  return [...tables, wallStrip(mixer, levelAt), ...big, besideStrip(mixer, levelAt), boardStrip(mixer, levelAt)];
}

const LIKE = new Map();
/** Any other sound in the studio: the giant synth, the effects board. `map` says which control of the strip is which value of the thing:
 *  { volume: { get(), set(v), start, min?, max?, tip? }, ... }. A MUTE is added by itself: it turns the volume down and remembers it. */
export function otherStrip(mixer, { id, name, color, map, level = null, art = null }) {
  if (!LIKE.size) for (const k of mixer.channelControls) LIKE.set(k.id, k);
  const controls = new Map(), at = {}; let before = null;
  for (const [c, m] of Object.entries(map)) { const k = LIKE.get(c); controls.set(c, { ...k, ...(m.label ? { label: m.label } : {}), tip: m.tip || k.tip }); at[c] = m; }
  const scale = (c) => { const m = at[c], k = controls.get(c); return [m.min ?? k.min, m.max ?? k.max, k.min, k.max]; }; // the thing's own range <-> the range of the strip
  const get = (c) => { const [a, b, lo, hi] = scale(c), v = at[c].get(); return lo + ((v ?? at[c].start) - a) / (b - a) * (hi - lo); }, set = (c, v) => { const [a, b, lo, hi] = scale(c), k = controls.get(c); at[c].set(a + (keep(k, v) - lo) / (hi - lo) * (b - a)); };
  if (map.volume && !map.mute) controls.set('mute', { ...LIKE.get('mute'), tip: 'Silences it. Pressed again it comes back as loud as it was' });
  const own = !map.mute;
  return { id, color, art, name: typeof name === 'function' ? name : () => name, level, inMixes: false, role: () => 'lead', here: () => true, controls,
    get(c) { if (c === 'mute' && own) return before === null ? 0 : 1; if (c === 'volume' && before !== null) return before; return at[c] ? get(c) : undefined; },
    set(c, v) {
      if (c === 'mute' && own) { if (v && before === null) { before = get('volume'); set('volume', 0); } else if (!v && before !== null) { const b = before; before = null; set('volume', b); } return; }
      if (c === 'volume' && before !== null) { before = keep(controls.get('volume'), v); return; } // turned while silent: counts when it comes back
      if (at[c]) set(c, v);
    },
    start(c) { if (c === 'mute' && own) return 0; const [a, b, lo, hi] = scale(c); return lo + (at[c].start - a) / (b - a) * (hi - lo); } };
}

/** The controls for the whole studio, in the shape of a strip. */
export function wholeStrip(mixer) {
  return { id: 'whole', color: '#f3dfb4', name: () => 'STUDIO', inMixes: false, role: () => 'whole', here: () => true, controls: new Map(mixer.wholeControls.map((k) => [k.id, k])), get: (c) => mixer.getWhole(c), set: (c, v) => mixer.setWhole(c, v), start: (c) => mixer.wholeControls.find((k) => k.id === c).default };
}
