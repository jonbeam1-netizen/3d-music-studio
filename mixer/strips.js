// What a strip of the desk is: plain data, so there can be as many as there is gear. The desk itself only
// knows this shape and never asks where the sound comes from:
//   { id, color, name(), role(), controls: Map(id -> { id, label, min, max, steps?, tip, ends? }),
//     get(id), set(id, v), start(id), channel?, level?(), looks?(), look?(), setLook?(id) }
// A control the strip does not have leaves a plain cover in the panel, or with `art` ('cables' or 'pedals') a picture.
import { keep } from '../sound/live/controls.js';

/** One colour for each gear spot, the same ones the effects board uses for its six ways in. */
export const SPOT_COLOURS = Object.freeze(['#e0a04a', '#58b3a2', '#d97a94', '#7f9fe0', '#a7bd58', '#b48be0']);
export const WALL_COLOUR = '#ef7f4d', BOARD_COLOUR = '#d9cbb0';

const ROLE = { wall: 'giant', board: 'board', boomyDrums: 'drums', punchyDrums: 'drums', acidBox: 'bass', fatSynth: 'bass', chordSynth: 'chords', glowSynth: 'chords', stringWall: 'chords', homeKeys: 'chords', glassKeys: 'lead', tinyCalc: 'lead' };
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
