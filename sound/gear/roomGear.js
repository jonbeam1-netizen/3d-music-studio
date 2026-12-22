// Pieces that stand in the studio as places of their own, not on a table, as plain lists: every setting,
// what the hands and feet can send, the notes, the built-in sounds. Same shape as newGear.js; the engines (sound/gear/
// singingBowls.js, diceOrchestra.js, floorLights.js, drumSet.js) read these lists too. How to use it all: ROOM-GEAR.md next to this file.
// Ids, ranges, choices and names stay as they are; only the values inside the built-in sounds may still be tuned by ear.
import { presetsOf } from '../dsp/mono.js';

const k = (id, label, def, tip, more) => ({ id, label, min: 0, max: 1, default: def, tip, ...more });
const both = (id, label, def, tip, reach, more) => ({ id, label, min: -reach, max: reach, default: def, tip, ...more });
const pick = (id, label, steps, def, tip) => ({ id, label, min: 0, max: steps.length - 1, default: def, steps: Object.freeze(steps), tip });
const group = (name, list) => list.map((x) => Object.freeze({ ...x, group: name }));
const tune = both('tune', 'TUNE', 0, 'Tunes the whole thing up or down', 12, { unit: 'semitones' }), volume = k('volume', 'VOLUME', 0.8, 'How loud this piece is');

export const KEYS = Object.freeze(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']);
/** safe: notes that all go together, whoever plays what; full: the whole scale, for the dice, which know what goes together. */
export const MOODS = Object.freeze([
  { name: 'HAPPY', safe: [0, 2, 4, 7, 9], full: [0, 2, 4, 5, 7, 9, 11] },
  { name: 'FUNKY', safe: [0, 2, 4, 7, 10], full: [0, 2, 4, 5, 7, 9, 10] },
  { name: 'SAD', safe: [0, 3, 5, 7, 10], full: [0, 2, 3, 5, 7, 8, 10] },
  { name: 'NIGHT', safe: [0, 2, 3, 7, 10], full: [0, 2, 3, 5, 7, 9, 10] },
  { name: 'DREAMY', safe: [0, 2, 4, 7, 11], full: [0, 2, 4, 6, 7, 9, 11] },
  { name: 'MYSTERY', safe: [0, 2, 3, 7, 8], full: [0, 2, 3, 5, 7, 8, 11] },
  { name: 'DESERT', safe: [0, 1, 5, 7, 10], full: [0, 1, 4, 5, 7, 8, 10] },
].map(Object.freeze));
const key = pick('key', 'KEY', [...KEYS], 0, 'The home note'), mood = (def) => pick('mood', 'MOOD', MOODS.map((m) => m.name), def, 'Which notes there are. They always go together');

// ---- 1. bowls: four singing bowls on one table ----
export const BOWLS = Object.freeze({ count: 4, first: 36 });
export const BOWL_SETS = Object.freeze(['MOUNTAIN', 'TEMPLE', 'WINE GLASSES', 'MOONLIGHT', 'RAIN TINS', 'DEEP SEA', 'FAR PLANETS']);
const each4 = (f) => [1, 2, 3, 4].map(f);
const bowls = {
  knobs: [
    ...group('BOWLS', [
      pick('set', 'BOWLS', [...BOWL_SETS], 0, 'Another four bowls: heavy bronze, thin glass, old tins and stranger ones'),
      k('ring', 'RING', 0.5, 'How long a bowl goes on after you leave it'),
      k('waves', 'SLOW WAVES', 0.4, 'How quickly the hum of a bowl comes and goes. The bowls also beat against each other'),
      k('bright', 'BRIGHT', 0.4, 'Down is round and dark, up lets more of the high tones through'),
      k('deep', 'DEEP HUM', 0.25, 'Adds a hum one octave below'),
      k('friends', 'NEIGHBOURS', 0.3, 'How much the other bowls hum along when one sounds'),
    ]),
    ...group('STICK', [
      pick('stick', 'STICK', ['WOOD', 'LEATHER', 'FELT', 'METAL'], 1, 'What you strike and rub with: from clear to very soft'),
      k('swell', 'SWELL', 0.45, 'How slowly the hum grows while you go round'),
      k('sing', 'SECOND TONE', 0.35, 'Rubbing also wakes the higher tone of the bowl'),
      k('scrape', 'STICK NOISE', 0.25, 'The soft hiss of the stick on the rim'),
      k('rattle', 'RATTLE', 0.35, 'Go round too fast and the stick starts to jump. Down = it never does'),
    ]),
    ...group('WATER', each4((n) => k(`water${n}`, `WATER ${n}`, 0, 'Water in this bowl makes it lower, and it wobbles after a strike'))),
    ...group('ALL', [k('touch', 'TOUCH', 0.5, 'How much soft and hard strikes differ'), tune, volume]),
  ],
  live: [
    ...each4((n) => ({ id: `rub${n}`, min: 0, max: 1, default: 0, tip: `How fast the stick goes round bowl ${n}: 0 = not at all, 0.4 = just right (about one turn a second), above 0.75 it starts to jump` })),
    ...each4((n) => ({ id: `hand${n}`, min: 0, max: 1, default: 0, tip: `A hand laid on bowl ${n}: 1 stops it quickly` })),
  ],
  notes: { from: 36, to: 39, voices: 4, say: 'One note for each bowl = one strike. Slide = where: 0 on the rim, 1 low on its side (softer, deeper). Letting go does nothing.' },
  sounds: [
    { name: 'First Snow', params: {} },
    { name: 'Temple Garden', params: { set: 1, stick: 2, swell: 0.55, waves: 0.55, deep: 0.35, friends: 0.45, ring: 0.6 } },
    { name: 'Dinner For Four', params: { set: 2, stick: 1, swell: 0.3, waves: 0.25, deep: 0, sing: 0.2, scrape: 0.35, water2: 0.25, water3: 0.45, water4: 0.1 } },
    { name: 'Moth Around A Lamp', params: { set: 3, waves: 0.7, sing: 0.55, bright: 0.45, stick: 1, swell: 0.4 } },
    { name: 'Leaking Roof', params: { set: 4, stick: 0, ring: 0.35, rattle: 0.6, bright: 0.5, water1: 0.4, water3: 0.6, deep: 0.1 } },
    { name: 'Under The Ice', params: { set: 5, stick: 2, swell: 0.7, waves: 0.2, deep: 0.6, bright: 0.25, ring: 0.7 } },
    { name: 'Lost Satellite', params: { set: 6, stick: 3, waves: 0.85, sing: 0.7, bright: 0.4, friends: 0.6, swell: 0.35 } },
  ],
};

// ---- 2. dice: four cups, one tune ----
/** One cup for each player. from, to = its notes on the wire, counted in steps of the scale (or drums). */
export const CUPS = Object.freeze([
  { id: 'tune', name: 'TUNE', from: 64, to: 95 }, { id: 'bass', name: 'BASS', from: 16, to: 39 }, { id: 'chords', name: 'CHORDS', from: 40, to: 63 }, { id: 'beat', name: 'BEAT', from: 0, to: 15 },
].map(Object.freeze));
/** The six faces of every die: FACES[cup][die]. */
export const FACES = Object.freeze({
  tune: { notes: ['CLIMB', 'FALL', 'WAVE', 'HOP', 'STAY', 'SURPRISE'], rhythm: ['LONG', 'STEADY', 'GALLOP', 'OFF BEAT', 'TUMBLE', 'QUESTION'], sound: ['PLUCK', 'WHISTLE', 'BELL', 'REED', 'TOY PIANO', 'ROBOT'] },
  bass: { notes: ['HOME', 'JUMP', 'CLIMB', 'FALL', 'ROCK', 'SURPRISE'], rhythm: ['LONG', 'STEADY', 'WALK', 'OFF BEAT', 'HEARTBEAT', 'BOUNCE'], sound: ['ROUND', 'GROWL', 'STRING', 'TUBA', 'DEEP', 'RUBBER'] },
  chords: { notes: ['CLOSE', 'OPEN', 'HIGH', 'LOW', 'SWEET', 'SURPRISE'], rhythm: ['LONG', 'PULSE', 'OFF BEAT', 'STABS', 'ROLLING', 'TWO HITS'], sound: ['SOFT KEYS', 'STRINGS', 'CHOIR', 'HARP', 'ORGAN', 'BRASS'] },
  beat: { notes: ['DEEP', 'CLAPPY', 'TICKLY', 'RUMBLE', 'FEW', 'BUSY'], rhythm: ['STRAIGHT', 'HALF TIME', 'FOUR FEET', 'SHUFFLE', 'BROKEN', 'MARCH'], sound: ['TINY BOX', 'HAND DRUMS', 'TIN KITCHEN', 'BIG ROOM', 'PAPER AND WOOD', 'SPACE STATION'] },
});
export const BIG_DIE = Object.freeze(['HOME', 'THERE AND BACK', 'LONG STORY', 'SUNRISE', 'TWO DOORS', 'FAR AWAY']);
const TIPS = { notes: 'Which way it goes', rhythm: 'When it plays', sound: 'What it is played on' };
const dice = {
  knobs: [
    ...CUPS.flatMap((c) => group(`${c.name} CUP`, [
      ...['notes', 'rhythm', 'sound'].map((d, i) => pick(`${c.id}.${d}`, d.toUpperCase(), FACES[c.id][d], [0, 1, 0][i], `${c.name}: ${TIPS[d]}`)),
      { id: `${c.id}.seed`, label: 'LUCK', min: 0, max: 9999, default: 1, whole: true, hidden: true, tip: 'The luck of the last throw: the same number always gives the same notes' },
      k(`${c.id}.level`, 'LOUD', 0.8, `How loud the ${c.name.toLowerCase()} is. All the way down = cup upside down`),
    ])),
    ...group('BIG DIE', [pick('chords', 'JOURNEY', [...BIG_DIE], 0, 'Which chords the four bars walk through. All cups follow'), pick('lasts', 'ONE THROW IS', ['ONE BAR', 'TWO BARS', 'FOUR BARS'], 1, 'How long a throw goes before it repeats')]),
    ...group('GAME', [key, mood(0), k('swing', 'SWING', 0.15, 'From straight to long and short'), k('change', 'LITTLE CHANGES', 0.3, 'How much it varies by itself when it comes round again'), k('bright', 'BRIGHT', 0.5, 'All four cups softer or clearer'), k('clatter', 'CLATTER', 0.5, 'How loud the dice themselves are')]),
    ...group('ALL', [k('touch', 'TOUCH', 0.5, 'How much soft and hard notes differ'), tune, volume]),
  ],
  live: [1, 2, 3, 4].map((n) => ({ id: `shake${n}`, min: 0, max: 1, default: 0, tip: `How hard cup ${n} is shaken: the dice rattle in it (1 tune, 2 bass, 3 chords, 4 beat)` })),
  notes: { from: 0, to: 99, voices: 20, say: '0 to 15 drums, 16 to 39 bass, 40 to 63 chords, 64 to 95 tune, all counted in steps of the scale; 96 to 99 = a die of cup 1 to 4 lands on the table. You do not write these yourself: `diceBar` gives them.' },
  sounds: [
    { name: 'Rainy Tuesday', params: { 'tune.notes': 2, 'tune.rhythm': 1, 'tune.sound': 0, 'tune.seed': 12, 'bass.notes': 0, 'bass.rhythm': 4, 'bass.sound': 0, 'bass.seed': 3, 'chords.notes': 0, 'chords.rhythm': 0, 'chords.sound': 0, 'beat.notes': 2, 'beat.rhythm': 0, 'beat.sound': 4, chords: 2, key: 9, mood: 2 } },
    { name: 'Clown On Stilts', params: { 'tune.notes': 3, 'tune.rhythm': 2, 'tune.sound': 4, 'tune.seed': 77, 'bass.notes': 1, 'bass.rhythm': 1, 'bass.sound': 3, 'chords.rhythm': 2, 'chords.sound': 4, 'beat.notes': 1, 'beat.rhythm': 5, 'beat.sound': 2, chords: 1, key: 5, mood: 0, swing: 0.1 } },
    { name: 'Elevator To Space', params: { 'tune.notes': 0, 'tune.rhythm': 4, 'tune.sound': 2, 'tune.seed': 401, 'bass.notes': 4, 'bass.rhythm': 0, 'bass.sound': 4, 'chords.notes': 1, 'chords.rhythm': 4, 'chords.sound': 1, 'beat.notes': 4, 'beat.rhythm': 1, 'beat.sound': 5, chords: 5, key: 2, mood: 4 } },
    { name: 'Midnight Bakery', params: { 'tune.notes': 1, 'tune.rhythm': 5, 'tune.sound': 1, 'tune.seed': 58, 'bass.notes': 2, 'bass.rhythm': 2, 'bass.sound': 2, 'chords.notes': 4, 'chords.rhythm': 5, 'chords.sound': 0, 'beat.notes': 2, 'beat.rhythm': 3, 'beat.sound': 1, chords: 2, key: 7, mood: 3, swing: 0.5 } },
    { name: 'Robot Picnic', params: { 'tune.notes': 5, 'tune.rhythm': 3, 'tune.sound': 5, 'tune.seed': 9, 'bass.notes': 0, 'bass.rhythm': 5, 'bass.sound': 1, 'chords.rhythm': 3, 'chords.sound': 5, 'beat.notes': 0, 'beat.rhythm': 2, 'beat.sound': 3, chords: 4, key: 4, mood: 1, swing: 0 } },
    { name: 'Camel Taxi', params: { 'tune.notes': 2, 'tune.rhythm': 4, 'tune.sound': 3, 'tune.seed': 230, 'bass.notes': 4, 'bass.rhythm': 3, 'bass.sound': 5, 'chords.notes': 1, 'chords.rhythm': 1, 'chords.sound': 3, 'beat.notes': 5, 'beat.rhythm': 4, 'beat.sound': 1, chords: 4, key: 2, mood: 6, swing: 0.2 } },
    { name: 'Last Bus Home', params: { 'tune.notes': 4, 'tune.rhythm': 0, 'tune.sound': 3, 'tune.seed': 31, 'bass.notes': 0, 'bass.rhythm': 0, 'bass.sound': 0, 'chords.notes': 3, 'chords.rhythm': 0, 'chords.sound': 2, 'beat.notes': 4, 'beat.rhythm': 1, 'beat.sound': 0, chords: 3, key: 10, mood: 0 } },
  ],
};

// ---- 3. floor: tiles that sing when you stand on them ----
/** Tile numbers: 0 = front left, one row after the other to the back. On the wire: note = first + tile. */
export const FLOOR = Object.freeze({ across: 8, deep: 6, tiles: 48, first: 24, bass: 72, chords: 88, drums: 104 });
export const FLOOR_VOICES = Object.freeze(['GLOW KEYS', 'LIGHT BELLS', 'HARP', 'CHOIR', 'PIPES', 'BUBBLES', 'WARM BRASS', 'WOOD BARS']);
export const GROOVES = Object.freeze(['OFF', 'HEARTBEAT', 'DISCO', 'SLOW WALK', 'HAND DRUMS', 'NIGHT DRIVE', 'SKIPPING', 'ROBOT MARCH']);
const floor = {
  knobs: [
    ...group('NOTES', [
      key, mood(0), pick('layout', 'TILES LIE LIKE', ['STAIRS', 'FOUR ISLANDS', 'MIRROR'], 0, 'STAIRS: up to the right and to the back. FOUR ISLANDS: every corner is one chord. MIRROR: low in the middle, the same on both sides'),
      pick('octave', 'OCTAVE', ['LOW', 'MIDDLE', 'HIGH'], 1, 'The whole floor lower or higher'),
      pick('snap', 'STEPS SOUND', ['AT ONCE', 'ON SIXTEENTHS', 'ON EIGHTHS', 'ON THE BEAT'], 0, 'Right away, or held back until they are in time'),
    ]),
    ...group('SOUND', [
      pick('voice', 'SOUND', [...FLOOR_VOICES], 0, 'What the tiles sound like'),
      pick('robots', 'EVERY ROBOT', ['THE SAME', 'OWN OCTAVE', 'OWN SOUND'], 1, 'All alike, each robot in its own octave, or each with its own sound'),
      k('bright', 'BRIGHT', 0.45, 'Down is soft, up is clear'), k('attack', 'SOFT START', 0.05, 'How slowly a tile begins to sound'), k('release', 'AFTERGLOW', 0.4, 'How long a tile glows on when you leave it'),
      k('stay', 'STANDING STILL', 0.5, 'How long a tile goes on under somebody who does not move'), k('sparkle', 'SPARKLE', 0.25, 'Little high lights that dance around the note'), k('feet', 'FOOTSTEPS', 0.3, 'The thump of the foot itself'),
    ]),
    ...group('GROOVE', [
      pick('groove', 'GROOVE', [...GROOVES], 2, 'The band under the floor. It wakes up when robots dance'),
      pick('wakes', 'WAKES FOR', ['ONE ROBOT', 'TWO ROBOTS', 'THREE ROBOTS', 'FOUR ROBOTS'], 1, 'How many have to be on the floor before it starts'),
      k('drums', 'DRUMS', 0.7, 'How loud the drums of the groove are'), k('bass', 'BASS', 0.7, 'How loud its bass is'), k('chords', 'CHORDS', 0.55, 'How loud its chords are'), k('swing', 'SWING', 0.2, 'From straight to long and short'),
    ]),
    ...group('ALL', [k('touch', 'JUMPS', 0.5, 'How much louder a jump is than a step'), tune, volume]),
  ],
  live: [{ id: 'energy', min: 0, max: 1, default: 0, tip: 'How wild the dancing is: opens the sound. The class `Dance` works it out from the steps' }],
  notes: { from: 24, to: 111, voices: 16, say: '24 to 71 = tile 0 to 47, slide = which robot (1 to 4, 0 = nobody special), strength = step or jump. 72 and up belong to the groove; `grooveBar` gives them.' },
  sounds: [
    { name: 'Living Room Disco', params: {} },
    { name: 'Fireflies', params: { voice: 1, mood: 4, key: 7, sparkle: 0.6, release: 0.6, groove: 1, feet: 0.1, robots: 1, bright: 0.35 } },
    { name: 'Harp In The Hallway', params: { voice: 2, mood: 3, key: 2, layout: 1, groove: 3, release: 0.55, sparkle: 0.15, swing: 0.4 } },
    { name: 'Cathedral Socks', params: { voice: 3, mood: 2, key: 9, layout: 1, attack: 0.35, release: 0.6, groove: 1, feet: 0.15, stay: 0.8, sparkle: 0.2 } },
    { name: 'Puddle Jumping', params: { voice: 5, mood: 0, key: 5, groove: 6, release: 0.25, sparkle: 0.35, feet: 0.4, octave: 1, swing: 0.45 } },
    { name: 'Parade Day', params: { voice: 6, mood: 1, key: 10, groove: 7, octave: 0, release: 0.2, feet: 0.45, sparkle: 0, bright: 0.5 } },
    { name: 'Tree House', params: { voice: 7, mood: 2, key: 4, groove: 4, release: 0.3, robots: 1, sparkle: 0.1, snap: 1 } },
    { name: 'Four Strangers', params: { voice: 0, robots: 2, mood: 3, key: 0, groove: 5, release: 0.45, layout: 2 } },
  ],
};

// ---- 4. drumSet: the real drum set in the amp den, played by hand ----
/** What stands there. note = an ordinary hit, more = its other sounds. rings: a hand can stop it (note `grab`). */
export const DRUM_PIECES = Object.freeze([
  { id: 'kick', name: 'BASS DRUM', note: 36, more: {} },
  { id: 'snare', name: 'SNARE', note: 38, more: { click: 37, shot: 40 } },
  { id: 'smallTom', name: 'SMALL TOM', note: 50, more: {} },
  { id: 'bigTom', name: 'BIG TOM', note: 47, more: {} },
  { id: 'floorTom', name: 'FLOOR TOM', note: 43, more: {} },
  { id: 'hat', name: 'HI-HAT', note: 42, more: { half: 26, open: 46, foot: 44, now: 22 }, grab: 27 },
  { id: 'crash', name: 'CRASH', note: 49, more: {}, grab: 28 },
  { id: 'ride', name: 'RIDE', note: 51, more: { bell: 53, edge: 59 }, grab: 29 },
].map((d) => Object.freeze({ ...d, more: Object.freeze(d.more) })));
/** Notes ordinary drum patterns use for things this set does not have (clap, second crash, bongos, shaker, wood): they land on what is nearest. */
export const DRUM_ALSO = Object.freeze({ 35: 36, 39: 40, 41: 43, 45: 47, 48: 50, 52: 59, 54: 42, 55: 49, 56: 53, 57: 49, 60: 50, 61: 47, 62: 37, 63: 50, 64: 43, 69: 42, 70: 42, 75: 37, 76: 37, 77: 37 });
export const DRUM_ROOMS = Object.freeze(['COZY ROOM', 'DRY AND TIGHT', 'BIG HALL', 'SOFT BRUSHES']);
const drumSet = {
  knobs: [
    ...group('DRUM SET', [
      pick('set', 'IT STANDS IN', [...DRUM_ROOMS], 0, 'A wooden room, a small dry one with cloths on the drums, a big hall, or the cozy room played with brushes'),
      k('ring', 'RING', 0.5, 'Down is like a cloth lying on the drums, up lets them ring as long as they like'),
      k('wires', 'SNARE WIRES', 0.4, 'How much the wires under the snare buzz along when you hit the other drums'),
      k('room', 'ROOM', 0.5, 'How much you hear of the room around it'),
      k('kick', 'BASS DRUM', 0.5, 'How loud the bass drum is against the rest'),
      k('metal', 'CYMBALS', 0.5, 'How loud hi-hat, crash and ride are against the drums'),
    ]),
    ...group('ALL', [k('touch', 'TOUCH', 0.5, 'How much soft and hard hits differ'), tune, volume]),
  ],
  live: [{ id: 'pedal', min: 0, max: 1, default: 1, tip: 'The foot on the hi-hat: 1 = pressed down, plates shut; 0 = foot off, wide open. Note 22 sounds the way the plates stand now, and pressing stops what still rings' }],
  notes: { from: 22, to: 59, voices: 24, say: '36 bass drum, 38 snare (37 click on the rim, 40 loud shot with the rim), 50 small tom, 47 big tom, 43 floor tom, 42 hi-hat shut, 26 half open, 46 open, 44 shut by foot, 22 as the pedal stands, 49 crash, 51 ride (53 bell, 59 edge). 27, 28, 29 = a hand grabs hi-hat, crash, ride. Slide = where on a drum: 0 middle, 1 right at the rim. Letting go does nothing.' },
  sounds: [
    { name: 'Wooden Room', params: {} },
    { name: 'Blanket On The Drums', params: { set: 1, ring: 0.25, wires: 0.25, room: 0.35, kick: 0.6, metal: 0.45 } },
    { name: 'Empty Ballroom', params: { set: 2, ring: 0.65, wires: 0.5, room: 0.6, metal: 0.45 } },
    { name: 'After Midnight', params: { set: 3, ring: 0.5, wires: 0.45, room: 0.5, metal: 0.5 } },
  ],
};

const NAMES = { bowls: 'Singing bowls table', dice: 'Dice orchestra', floor: 'Floor of lights', drumSet: 'Drum set' };
/** kind -> { kind, name, knobs, live, notes, sounds }, exactly like NEW_GEAR. */
export const ROOM_GEAR = Object.freeze(Object.fromEntries(Object.entries({ bowls, dice, floor, drumSet }).map(([kind, g]) => [kind, Object.freeze({ kind, name: NAMES[kind], knobs: Object.freeze(g.knobs), live: Object.freeze(g.live), notes: Object.freeze(g.notes), sounds: presetsOf(g.knobs, g.sounds) })])));

/** Self-check, used by the tests: every sound only uses settings that exist, inside their range. */
export function roomGearFaults() {
  const bad = [];
  for (const g of Object.values(ROOM_GEAR)) {
    const by = new Map(); for (const x of [...g.knobs, ...g.live]) { if (by.has(x.id)) bad.push(`${g.kind}: ${x.id} twice`); by.set(x.id, x); if (!x.tip) bad.push(`${g.kind}: ${x.id} has no words`); }
    for (const s of { bowls, dice, floor, drumSet }[g.kind].sounds) for (const [id, v] of Object.entries(s.params)) { const x = by.get(id); if (!x) bad.push(`${g.kind} ${s.name}: no setting ${id}`); else if (!(v >= x.min && v <= x.max) || (x.steps && v !== Math.round(v))) bad.push(`${g.kind} ${s.name}: ${id} = ${v}`); }
  }
  return bad;
}
