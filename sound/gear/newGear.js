// Eight new pieces of gear as plain lists: every setting, what the hands can send, the notes, the built-in sounds.
// The panels are built from exactly these lists and the engines (sound/gear/<kind>.js) read them too, so there is one truth.
// Ids, ranges, choices and names stay as they are; only the values inside the built-in sounds may still be tuned by ear.
// How to use it: NEW-GEAR.md next to this file. No sound in here, nothing that belongs to a page.
import { defaultsOf, presetsOf } from '../dsp/mono.js';

/** A knob or slider; a switch with named positions; a drawing (a list of numbers). */
const k = (id, label, def, tip, more) => ({ id, label, min: 0, max: 1, default: def, tip, ...more });
const both = (id, label, def, tip, reach = 1, more) => ({ id, label, min: -reach, max: reach, default: def, tip, ...more });
const pick = (id, label, steps, def, tip) => ({ id, label, min: 0, max: steps.length - 1, default: def, steps, tip });
const drawn = (id, label, count, min, max, def, tip) => ({ id, label, min, max, count, list: true, default: def, tip });
/** Settings that belong together on the panel. */
const group = (name, list) => list.map((x) => Object.freeze({ ...x, group: name }));
const semis = { unit: 'semitones' };
const tune = (reach = 12) => both('tune', 'TUNE', 0, 'Tunes the whole thing up or down', reach, semis);
const volume = k('volume', 'VOLUME', 0.8, 'How loud this piece is');
const OFF_ON = Object.freeze(['OFF', 'ON']);

export const KEY_NAMES = Object.freeze(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']);
export const SCALE_NAMES = Object.freeze(['ALL NOTES', 'MAJOR', 'MINOR', 'FIVE NOTES', 'BLUES']);
export const SCALES = Object.freeze([[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], [0, 2, 4, 5, 7, 9, 11], [0, 2, 3, 5, 7, 8, 10], [0, 3, 5, 7, 10], [0, 3, 5, 6, 7, 10]]);

// ---- 1. handwave: played in the air ----
const handwave = {
  knobs: [
    ...group('VOICE', [
      pick('voice', 'VOICE', ['PURE', 'SINGER', 'BOW', 'REED', 'GLASS'], 1, 'What is singing: a pure tone, a person, a bowed string, a reed or a wet glass'),
      k('mouth', 'MOUTH', 0.45, 'Shapes the voice from a dark OOH over AH to a bright EE'),
      k('bright', 'BRIGHT', 0.4, 'Down is soft and round, up has more edge'),
      k('below', 'OCTAVE BELOW', 0, 'Adds a second singer one octave below'),
      k('breath', 'BREATH', 0.12, 'Adds a little air around the tone'),
      pick('singers', 'SINGERS', ['ONE', 'THREE'], 0, 'One alone, or three that never quite agree'),
    ]),
    ...group('HANDS', [
      pick('low', 'LOWEST NOTE', ['DEEP', 'LOW', 'MIDDLE', 'HIGH'], 1, 'Which note you get with the pitch hand far away'),
      pick('reach', 'REACH', ['1 OCTAVE', '2 OCTAVES', '3 OCTAVES', '4 OCTAVES'], 1, 'How many notes fit between far away and close'),
      k('slide', 'SLIDE', 0.3, 'How lazily the pitch follows your hand'),
      k('swell', 'SWELL', 0.25, 'How lazily the loudness follows your other hand'),
    ]),
    ...group('PITCH HELP', [
      pick('help', 'PITCH HELP', ['OFF', 'A LITTLE', 'STRONG', 'ONLY RIGHT NOTES'], 1, 'Pulls your hand towards the right notes. OFF is the real, hard way'),
      pick('scale', 'NOTES', SCALE_NAMES, 1, 'Which notes count as right'),
      pick('key', 'KEY', KEY_NAMES, 0, 'The home note of those notes'),
    ]),
    ...group('WOBBLE', [
      k('wobble', 'WOBBLE', 0.3, 'How far the tone trembles, like a singer'),
      k('wobbleSpeed', 'WOBBLE SPEED', 0.5, 'How fast it trembles'),
      k('wobbleWait', 'WOBBLE WAIT', 0.35, 'The tremble only comes in when your hand stays still'),
    ]),
    ...group('ALL', [k('warm', 'WARMTH', 0.3, 'Pushes it through warm wires until it growls a little'), tune(), volume]),
  ],
  live: [
    { id: 'pitchHand', min: 0, max: 1, default: 0, tip: 'Where the pitch hand is: 0 = far away (lowest note), 1 = close (highest)' },
    { id: 'loudHand', min: 0, max: 1, default: 0, tip: 'The other hand: 0 = silent, 1 = loud. Above 0 it sounds, without any note message' },
    { id: 'shake', min: -1, max: 1, default: 0, tip: 'A quick shake of the pitch hand, up to a semitone either way, on top of everything' },
  ],
  notes: { from: 36, to: 96, voices: 1, say: 'Also takes notes, for keys and patterns: it slides to the note, strength = loudness. While a note is held the hands wait.' },
  sounds: [
    { name: 'Lonely Moon', params: { voice: 0, mouth: 0.4, bright: 0.25, wobble: 0.42, wobbleSpeed: 0.5, slide: 0.38, breath: 0.05, low: 2, warm: 0.2, volume: 0.74 } },
    { name: 'Opera Ghost', params: { voice: 1, mouth: 0.54, bright: 0.62, wobble: 0.5, wobbleSpeed: 0.52, slide: 0.3, breath: 0.16, low: 1, warm: 0.2 } },
    { name: 'Cellar Bow', params: { voice: 2, mouth: 0.35, bright: 0.45, wobble: 0.3, wobbleSpeed: 0.45, slide: 0.28, breath: 0.12, low: 0, warm: 0.45, volume: 0.9 } },
    { name: 'Two Floors Down', params: { voice: 3, mouth: 0.3, bright: 0.35, below: 0.85, wobble: 0.18, slide: 0.22, low: 0, warm: 0.7, volume: 0.92 } },
    { name: 'Wet Finger', params: { voice: 4, mouth: 0.6, bright: 0.3, wobble: 0.12, wobbleSpeed: 0.3, slide: 0.45, swell: 0.6, breath: 0.2, low: 2, warm: 0 } },
    { name: 'Three Sisters', params: { voice: 1, mouth: 0.46, bright: 0.55, singers: 1, below: 0.25, wobble: 0.3, slide: 0.35, swell: 0.5, breath: 0.25, low: 1, warm: 0.1, volume: 0.7 } },
    { name: 'Saucer Landing', params: { voice: 0, mouth: 0.7, bright: 0.6, below: 0.5, wobble: 0.95, wobbleSpeed: 0.82, wobbleWait: 0, slide: 0.55, help: 0, reach: 3, low: 1, warm: 0.5, volume: 0.56 } },
  ],
};

// ---- 2. hexpads: electronic drum pads, hit live ----
export const HEX_SOUNDS = Object.freeze(['DEEP TOM', 'MIDDLE TOM', 'HIGH TOM', 'BIG KICK', 'TIGHT KICK', 'SNARE', 'NOISE SNARE', 'CLAPS', 'ZAP DOWN', 'ZAP UP', 'LASER', 'TIN PLATE', 'WOOD', 'SHUT HAT', 'OPEN HISS', 'BUBBLE', 'RUBBER', 'THUNDER']);
export const HEX_SETS = Object.freeze(['FALLING TOMS', 'SPACE FIGHT', 'CLAP PARTY', 'RUBBER ROOM', 'TIN ROBOTS', 'NIGHT DRIVE', 'DEEP CAVE', 'WOOD SHOP']);
const hexPad = (n) => group(`PAD ${n}`, [
  pick(`pad${n}.sound`, 'SOUND', ['FROM THE SET', ...HEX_SOUNDS], 0, 'What this pad plays: the one from the set, or any other'),
  both(`pad${n}.tune`, 'TUNE', 0, 'This pad higher or lower', 12, semis),
  k(`pad${n}.fall`, 'FALL', 0.5, 'How far its pitch falls after the hit. Half way is as made'),
  k(`pad${n}.length`, 'LENGTH', 0.5, 'How long it rings. Half way is as made'),
  k(`pad${n}.snap`, 'SNAP', 0.5, 'More or less stick and noise at the front. Half way is as made'),
  k(`pad${n}.level`, 'LEVEL', 0.8, 'How loud this pad is'),
]);
const hexpads = {
  knobs: [
    ...group('SET', [pick('set', 'SET', HEX_SETS, 0, 'Eight sounds at once, one for each pad')]),
    ...group('ALL PADS', [
      both('tune', 'TUNE', 0, 'All pads higher or lower', 12, semis),
      k('fall', 'FALL', 0.5, 'How far all pitches fall after the hit'),
      k('length', 'LENGTH', 0.5, 'How long everything rings'),
      k('snap', 'SNAP', 0.5, 'More or less stick and noise at the front'),
      k('touch', 'TOUCH', 0.6, 'How much soft and hard hits differ, in loudness and in sound'),
      k('edge', 'EDGE', 0.6, 'How different a hit near the edge sounds: thinner, higher and shorter'),
      k('drive', 'DRIVE', 0.25, 'Pushes all pads until they get thick, then dirty'),
      k('wide', 'WIDE', 0.5, 'Spreads the pads from left to right'),
      volume,
    ]),
    ...Array.from({ length: 8 }, (_, i) => hexPad(i + 1)).flat(),
  ],
  live: [],
  notes: { from: 36, to: 43, voices: 16, say: 'Pad 1 to 8 = notes 36 to 43. Strength = how hard. The slide number of the note = where it was hit: 0 the middle, 1 the edge.' },
  sounds: [
    { name: 'Eight Stairs Down', params: { set: 0 } },
    { name: 'Saucer Fight', params: { set: 1, drive: 0.15 } },
    { name: 'Clap Party', params: { set: 2, drive: 0.35 } },
    { name: 'Rubber Room', params: { set: 3, drive: 0.15, volume: 0.85 } },
    { name: 'Tin Robots', params: { set: 4, drive: 0.4 } },
    { name: 'Night Drive', params: { set: 5, drive: 0.3 } },
    { name: 'Deep Cave', params: { set: 6, length: 0.62, drive: 0.2 } },
    { name: 'Wood Shop', params: { set: 7, drive: 0.2, volume: 0.95 } },
  ],
};

// ---- 3. padsampler: sixteen pads that play short recordings ----
export const PAD_SETS = Object.freeze(['SINGING', 'ROBOT', 'DUSTY', 'ORGAN BOX', 'CLUB', 'MACHINE', 'COMPUTER', 'ISLAND', 'BREAKS', 'SCRAPYARD']);
const padKnobs = (n) => group(`PAD ${n}`, [
  both(`pad${n}.pitch`, 'PITCH', 0, 'Plays the recording faster and higher, or slower and lower', 24, semis),
  k(`pad${n}.start`, 'START', 0, 'Where in the recording it begins'),
  k(`pad${n}.end`, 'END', 1, 'Where in the recording it stops'),
  pick(`pad${n}.reverse`, 'BACKWARDS', OFF_ON, 0, 'Plays it from back to front'),
  pick(`pad${n}.hold`, 'PLAYS', ['TO THE END', 'WHILE HELD', 'ROUND AND ROUND'], 0, 'One hit plays it all, only while you hold the pad, or again and again while you hold'),
  k(`pad${n}.crunch`, 'CRUNCH', 0, 'Makes this pad grainy, like a cheap old sampler'),
  both(`pad${n}.tone`, 'TONE', 0, 'Left is darker, right is thinner and brighter'),
  pick(`pad${n}.choke`, 'CUTS OFF', ['NOBODY', 'GROUP 1', 'GROUP 2', 'GROUP 3', 'GROUP 4'], 0, 'Pads in the same group stop each other, like an open and a shut hat'),
  both(`pad${n}.pan`, 'LEFT RIGHT', 0, 'Where this pad stands between your ears'),
  k(`pad${n}.level`, 'LEVEL', 0.8, 'How loud this pad is'),
]);
const padsampler = {
  knobs: [
    ...group('SET', [pick('set', 'SET', PAD_SETS, 2, 'Sixteen recordings at once: drums, chords and bass that fit together')]),
    ...group('SPREAD', [
      pick('spread', 'SPREAD', ['OFF', 'ON'], 0, 'One sound over all sixteen pads, each pad another note'),
      pick('from', 'WHICH PAD', Array.from({ length: 16 }, (_, i) => String(i + 1)), 12, 'The pad whose sound is spread over all pads'),
      pick('scale', 'NOTES', SCALE_NAMES, 2, 'Which notes the pads get when a sound is spread'),
    ]),
    ...group('ALL PADS', [
      both('pitch', 'PITCH', 0, 'All pads higher or lower together', 12, semis),
      k('crunch', 'CRUNCH', 0.15, 'Makes everything grainy, like a cheap old sampler'),
      k('drive', 'DRIVE', 0.2, 'Pushes everything until it gets thick, then dirty'),
      k('touch', 'TOUCH', 0.6, 'How much soft and hard hits differ'),
      volume,
    ]),
    ...Array.from({ length: 16 }, (_, i) => padKnobs(i + 1)).flat(),
  ],
  live: Array.from({ length: 16 }, (_, i) => ({ id: `pad${i + 1}.own`, list: true, default: null, tip: 'A recording of your own for this pad: Float32Array, one channel, at the speed of the sound clock, at most 10 seconds. null = back to the set' })),
  notes: { from: 36, to: 51, voices: 24, say: 'Pad 1 to 16 = notes 36 to 51. Let the pad go with a note off (needed for WHILE HELD). Notes 60 to 96 always play the pad of WHICH PAD at that pitch, 72 = as recorded, for keys and piano rolls.' },
  sounds: [
    { name: 'Sunday Cassette', params: { set: 2, crunch: 0.4, drive: 0.25, volume: 0.92 } },
    { name: 'Four In The Morning', params: { set: 4, crunch: 0.1, drive: 0.3 } },
    { name: 'Singing Steps', params: { set: 0, crunch: 0.05, 'pad14.reverse': 1 } },
    { name: 'Wires And Rust', params: { set: 9, crunch: 0.5, drive: 0.45, pitch: -2, volume: 0.68 } },
    { name: 'Broken Record', params: { set: 8, crunch: 0.35, drive: 0.35, 'pad13.hold': 2, 'pad13.end': 0.4, 'pad14.reverse': 1 } },
    { name: 'Beach Hut', params: { set: 7, crunch: 0.1, drive: 0.1, volume: 0.92 } },
    { name: 'Floppy Disk', params: { set: 6, crunch: 0.7, drive: 0.2 } },
    { name: 'Bass Stairs', params: { set: 5, spread: 1, from: 15, scale: 3, crunch: 0.2, volume: 0.98 } },
    { name: 'Attic Organ', params: { set: 3, crunch: 0.25, 'pad13.tone': -0.3, volume: 0.92 } },
    { name: 'Robot Lunch', params: { set: 1, crunch: 0.2, pitch: 1, volume: 0.98 } },
  ],
};

// ---- 4. tapekeys: every key pulls its own strip of tape ----
export const TAPES = Object.freeze(['LADIES', 'MEN', 'FLUTES', 'STRINGS', 'CELLO', 'BRASS', 'REEDS', 'PIPES']);
const tapekeys = {
  knobs: [
    ...group('TAPES', [
      pick('tapeA', 'TAPE A', TAPES, 2, 'What was recorded on the first track'),
      pick('tapeB', 'TAPE B', TAPES, 3, 'What was recorded on the second track'),
      k('blend', 'BLEND', 0, 'From tape A over both to tape B'),
      k('tone', 'TONE', 0.6, 'Down is dull, up is bright'),
    ]),
    ...group('MACHINE', [
      both('speed', 'TAPE SPEED', 0, 'Runs all tapes faster or slower: higher and shorter, or lower and longer', 12, semis),
      k('wobble', 'WOBBLE', 0.3, 'The motor does not run evenly, so the pitch swims'),
      k('worn', 'WORN TAPE', 0.3, 'Old tape: duller, with hiss and little holes in the sound'),
      k('uneven', 'UNEVEN KEYS', 0.3, 'No two strips are alike: small differences in pitch, loudness and tone'),
      k('clunk', 'CLUNK', 0.25, 'The sound of the key and the strip being pulled'),
    ]),
    ...group('STRIP', [
      k('length', 'TAPE LENGTH', 0.5, 'How long a strip lasts: 2 seconds at the bottom, 8 in the middle, 14 at the top'),
      pick('runsOut', 'WHEN IT RUNS OUT', ['THE NOTE ENDS', 'GOES ON'], 0, 'A real strip ends. Or let it go on for ever'),
      k('rewind', 'REWIND', 0.3, 'How slowly a strip winds back. Hit the key too early and it starts somewhere in the middle'),
      k('head', 'START LATE', 0, 'Skips the soft beginning of the recording'),
    ]),
    ...group('SHAPE', [
      k('attack', 'ATTACK', 0.05, 'How slowly the sound comes in'), k('release', 'RELEASE', 0.2, 'How long it rings after you let go'),
      k('touch', 'TOUCH', 0.2, 'How much soft and hard notes differ. The old ones had none'), volume,
    ]),
  ],
  live: [{ id: 'brake', min: 0, max: 1, default: 0, tip: 'A hand on the motor: 1 slows all tapes down until they stop, 0 lets them speed up again' }],
  notes: { from: 41, to: 84, voices: 12, say: 'Plays any note; 41 to 84 are the best ones. A held note ends by itself when its strip runs out.' },
  sounds: [
    { name: 'Meadow Flutes', params: { tapeA: 2, tapeB: 7, blend: 0, wobble: 0.4, worn: 0.35 } },
    { name: 'Chapel In Fog', params: { tapeA: 0, tapeB: 1, blend: 0.5, wobble: 0.3, worn: 0.3, attack: 0.15, release: 0.35 } },
    { name: 'Three Old Violins', params: { tapeA: 3, tapeB: 4, blend: 0.25, wobble: 0.35, worn: 0.4, tone: 0.65 } },
    { name: 'Town Band', params: { tapeA: 5, tapeB: 6, blend: 0.15, wobble: 0.25, worn: 0.25, tone: 0.7, volume: 0.9 } },
    { name: 'Monks On Holiday', params: { tapeA: 1, tapeB: 7, blend: 0.35, speed: -2, wobble: 0.25, worn: 0.2, release: 0.4 } },
    { name: 'Drowned Cello', params: { tapeA: 4, tapeB: 0, blend: 0.3, speed: -5, wobble: 0.75, worn: 0.7, tone: 0.4 } },
    { name: 'Harbour Reeds', params: { tapeA: 6, tapeB: 2, blend: 0.3, wobble: 0.45, worn: 0.35 } },
    { name: 'Attic Film Reel', params: { tapeA: 3, tapeB: 0, blend: 0.5, speed: 3, wobble: 0.6, worn: 0.85, clunk: 0.6 } },
  ],
};

// ---- 5. wavedraw: draw a wave and play it ----
export const POINTS = 128, BARS = 32;
/** A drawing from bars: how strong each of up to 32 overtones is, 0..1. Fits the height by itself. */
export function waveFromBars(bars) {
  const out = new Array(POINTS).fill(0); let top = 1e-6;
  for (let i = 0; i < POINTS; i++) { let v = 0; for (let h = 0; h < Math.min(BARS, bars.length); h++) v += bars[h] * Math.sin(2 * Math.PI * (h + 1) * i / POINTS); out[i] = v; top = Math.max(top, Math.abs(v)); }
  return out.map((v) => Math.round(v / top * 1e4) / 1e4);
}
/** The bars of any drawing, the tallest one = 1. */
export function barsFromWave(wave) {
  const n = wave.length, out = []; for (let h = 1; h <= BARS; h++) { let a = 0, b = 0; for (let i = 0; i < n; i++) { const w = 2 * Math.PI * h * i / n; a += wave[i] * Math.cos(w); b += wave[i] * Math.sin(w); } out.push(Math.hypot(a, b)); }
  const top = Math.max(...out, 1e-6); return out.map((v) => v / top);
}
const line = (f) => Array.from({ length: POINTS }, (_, i) => Math.round(Math.max(-1, Math.min(1, f(i / POINTS))) * 1e4) / 1e4);
const bars = (f) => waveFromBars(Array.from({ length: BARS }, (_, i) => f(i + 1)));
const sin = (x) => Math.sin(2 * Math.PI * x);
/** Ready drawings, to start from. All ours. */
export const DRAWINGS = Object.freeze({
  Hill: line(sin), Ramp: line((x) => 1 - 2 * x), Tower: line((x) => (x < 0.5 ? 0.9 : -0.9)), Slim: line((x) => (x < 0.14 ? 0.95 : -0.35)), Roof: line((x) => (x < 0.5 ? 4 * x - 1 : 3 - 4 * x)),
  Organ: bars((h) => [1, 0.8, 0.55, 0.5, 0, 0.3, 0, 0.35][h - 1] || 0), Hollow: bars((h) => (h % 2 ? 1 / h : 0)), Bell: bars((h) => ({ 1: 1, 3: 0.35, 7: 0.4, 10: 0.22 })[h] || 0),
  Mouth: bars((h) => Math.exp(-(((h - 5) / 1.6) ** 2)) + 0.4 / h), Nose: bars((h) => Math.exp(-(((h - 9) / 2) ** 2)) * 0.8 + 0.5 / h),
  Skyline: line((x) => [0.2, 0.7, 0.5, 0.95, 0.3, 0.6, -0.1, -0.4, -0.2, -0.8, -0.5, -0.95, -0.6, -0.3, -0.7, 0][Math.floor(x * 16)]),
  Mountain: line((x) => 0.6 * sin(x) + 0.3 * sin(3 * x + 0.1) + 0.2 * sin(7 * x + 0.3)), Twist: line((x) => sin(x + 0.35 * sin(2 * x))), Fold: line((x) => sin(0.75 * sin(x))),
  Stairs: line((x) => Math.round(sin(x) * 3) / 3), Comb: line((x) => (0.35 + 0.6 * (1 - x)) * sin(8 * x)),
});
const D = DRAWINGS;
const wavedraw = {
  knobs: [
    ...group('DRAWINGS', [
      drawn('drawA', 'DRAWING A', POINTS, -1, 1, D.Hill, 'The first wave. Draw one round of it with the mouse'), drawn('drawB', 'DRAWING B', POINTS, -1, 1, D.Ramp, 'The second wave'),
      drawn('drawC', 'DRAWING C', POINTS, -1, 1, D.Tower, 'The third wave'), drawn('drawD', 'DRAWING D', POINTS, -1, 1, D.Mouth, 'The fourth wave'),
    ]),
    ...group('BETWEEN THEM', [
      k('x', 'LEFT RIGHT', 0, 'Left are drawings A and C, right are B and D'), k('y', 'UP DOWN', 0, 'Up are drawings A and B, down are C and D'),
      pick('move', 'MOVES BY ITSELF', ['STAYS', 'BACK AND FORTH', 'ROUND', 'ONCE PER NOTE', 'WANDERS'], 0, 'Lets the point between the four drawings travel'),
      k('moveSize', 'HOW FAR', 0.5, 'How far it travels'), k('moveSpeed', 'HOW FAST', 0.35, 'How fast it travels'),
    ]),
    ...group('WAVE', [
      pick('octave', 'OCTAVE', ['DEEP', 'LOW', 'MIDDLE', 'HIGH'], 2, 'The whole keyboard in octaves'),
      both('squash', 'SQUASH', 0, 'Pushes the wave to one side: every drawing gets a second face'),
      k('old', 'OLD COMPUTER', 0, 'Coarse steps and grain, like a computer from the attic'),
      pick('twins', 'TWINS', ['ONE', 'TWO', 'FOUR'], 1, 'How many copies of the wave play together'), k('apart', 'APART', 0.25, 'How far the copies are out of tune with each other'),
      k('sub', 'DEEP TONE', 0, 'Adds a plain deep tone one octave below'), k('glide', 'GLIDE', 0, 'Slides from one note to the next'),
    ]),
    ...group('FILTER', [
      k('cutoff', 'CUTOFF', 0.7, 'Opens the filter: down is dark, up is bright'), k('resonance', 'PEAK', 0.15, 'Makes the filter sing around its cutoff'),
      both('amount', 'SWEEP', 0.2, 'How far each note opens the filter by itself'), k('track', 'KEYS TO FILTER', 0.4, 'High notes get brighter'),
    ]),
    ...group('SHAPE', [k('attack', 'ATTACK', 0.03, 'How slowly the sound comes in'), k('decay', 'DECAY', 0.45, 'How fast it falls after the start'), k('sustain', 'SUSTAIN', 0.6, 'How loud it stays while you hold the key'), k('release', 'RELEASE', 0.3, 'How long it rings after you let go')]),
    ...group('ALL', [k('touch', 'TOUCH', 0.4, 'How much soft and hard notes differ'), tune(), volume]),
  ],
  live: [],
  notes: { from: 24, to: 96, voices: 8, say: 'Eight notes at once. A new drawing is heard at once in the notes that sound, with a short soft change.' },
  sounds: [
    { name: 'First Drawing', params: { x: 0.3, y: 0.2, cutoff: 0.62, twins: 1 } },
    { name: 'Attic Computer', params: { drawA: D.Skyline, drawB: D.Stairs, drawC: D.Slim, drawD: D.Comb, x: 0.2, y: 0.1, old: 0.75, twins: 0, cutoff: 0.8, resonance: 0.1, amount: 0.1, decay: 0.35, sustain: 0.3, release: 0.15 } },
    { name: 'Slow Clouds', params: { drawA: D.Organ, drawB: D.Mouth, drawC: D.Fold, drawD: D.Nose, x: 0.5, y: 0.5, move: 4, moveSize: 0.9, moveSpeed: 0.3, twins: 2, apart: 0.4, cutoff: 0.55, amount: 0.1, attack: 0.55, decay: 0.6, sustain: 0.9, release: 0.6 } },
    { name: 'Talking Bass', params: { octave: 0, drawA: D.Ramp, drawB: D.Mouth, drawC: D.Tower, drawD: D.Nose, x: 0.1, y: 0.2, move: 3, moveSize: 0.9, moveSpeed: 0.55, twins: 0, sub: 0.6, cutoff: 0.5, resonance: 0.3, amount: 0.4, decay: 0.35, sustain: 0.4, release: 0.12, volume: 0.9 } },
    { name: 'Paper Bells', params: { octave: 2, drawA: D.Bell, drawB: D.Hill, drawC: D.Organ, drawD: D.Twist, x: 0.2, y: 0.1, twins: 1, apart: 0.2, cutoff: 0.47, amount: 0.25, attack: 0, decay: 0.5, sustain: 0, release: 0.5 } },
    { name: 'Merry Go Round', params: { drawA: D.Organ, drawB: D.Hollow, drawC: D.Slim, drawD: D.Mountain, x: 0.5, y: 0.5, move: 2, moveSize: 0.95, moveSpeed: 0.62, squash: 0.45, twins: 1, apart: 0.35, cutoff: 0.72, resonance: 0.35, sustain: 0.8, volume: 0.68 } },
    { name: 'Mountain Lead', params: { drawA: D.Mountain, drawB: D.Ramp, drawC: D.Twist, drawD: D.Slim, x: 0.4, y: 0.3, move: 1, moveSize: 0.35, moveSpeed: 0.3, twins: 2, apart: 0.55, glide: 0.35, sub: 0.35, cutoff: 0.64, resonance: 0.2, sustain: 0.8, release: 0.3, volume: 0.68 } },
    { name: 'Rubber Pencil', params: { octave: 1, drawA: D.Fold, drawB: D.Slim, drawC: D.Hollow, drawD: D.Ramp, x: 0, y: 0, move: 3, moveSize: 1, moveSpeed: 0.75, squash: 0.4, twins: 0, sub: 0.3, cutoff: 0.48, resonance: 0.45, amount: 0.45, attack: 0, decay: 0.34, sustain: 0.12, release: 0.2, volume: 1 } },
  ],
};

// ---- 6. ribbonbrass: the big brassy one ----
const layer = (p, name, d) => group(`LAYER ${name}`, [
  pick(`${p}.octave`, 'OCTAVE', ['DEEP', 'LOW', 'MIDDLE', 'HIGH'], d.octave, 'The octave of this layer'),
  k(`${p}.saw`, 'SAW', d.saw, 'The bright, brassy wave'), k(`${p}.pulse`, 'PULSE', d.pulse, 'The hollow wave'), k(`${p}.width`, 'PULSE WIDTH', 0.3, 'Hollow at the bottom, thin and nasal at the top'),
  k(`${p}.pure`, 'PURE TONE', 0.1, 'A plain round tone that goes around the filter'), k(`${p}.noise`, 'NOISE', 0, 'Adds breath'),
  k(`${p}.thin`, 'LOW CUT', d.thin, 'Takes the bottom away, so the layer sits on top'), k(`${p}.cutoff`, 'CUTOFF', d.cutoff, 'Opens the filter: down is dark, up is bright'), k(`${p}.peak`, 'PEAK', 0.2, 'Makes the filter sing around its cutoff'),
  k(`${p}.sweep`, 'SWEEP', d.sweep, 'How far each note opens the filter by itself: the BWAAH'), k(`${p}.rise`, 'SWEEP RISE', d.rise, 'How slowly the filter opens'), k(`${p}.fall`, 'SWEEP FALL', 0.5, 'How slowly it closes again'),
  k(`${p}.attack`, 'ATTACK', 0.12, 'How slowly the sound comes in'), k(`${p}.decay`, 'DECAY', 0.6, 'How fast it falls after the start'), k(`${p}.sustain`, 'SUSTAIN', 0.8, 'How loud it stays while you hold the key'), k(`${p}.release`, 'RELEASE', 0.35, 'How long it rings after you let go'),
]);
const ribbonbrass = {
  knobs: [
    ...layer('a', 'A', { octave: 2, saw: 0.8, pulse: 0, thin: 0.05, cutoff: 0.38, sweep: 0.45, rise: 0.25 }), ...layer('b', 'B', { octave: 2, saw: 0.6, pulse: 0.4, thin: 0.2, cutoff: 0.45, sweep: 0.35, rise: 0.4 }),
    ...group('BOTH', [
      k('blend', 'A OR B', 0.5, 'From layer A over both to layer B'), k('apart', 'APART', 0.25, 'How far the two layers are out of tune with each other'),
      k('bright', 'BRIGHT', 0.5, 'Opens or closes the filters of both layers together'), k('drift', 'OLD WIRES', 0.3, 'Lets the notes wander a little, like an old machine'), k('glide', 'GLIDE', 0, 'Slides from one note to the next'),
    ]),
    ...group('PRESS HARDER', [
      k('pressBright', 'BRIGHTER', 0.6, 'Pressing harder opens the filter'), k('pressLoud', 'LOUDER', 0.4, 'Pressing harder makes it louder'), k('pressWobble', 'WOBBLE', 0.4, 'Pressing harder makes it tremble'),
      k('wobbleSpeed', 'WOBBLE SPEED', 0.5, 'How fast it trembles'), k('touch', 'TOUCH', 0.5, 'How much soft and hard notes differ'),
    ]),
    ...group('RIBBON', [pick('ribbonReach', 'RIBBON REACH', ['2 NOTES', '1 OCTAVE', '2 OCTAVES'], 1, 'How far a slide over the whole ribbon bends all notes'), k('ribbonBack', 'RIBBON RETURN', 0.2, 'How slowly the notes come back when you let the ribbon go')]),
    ...group('ENSEMBLE', [pick('ensemble', 'ENSEMBLE', ['OFF', 'SLOW', 'FAST', 'TREMBLING'], 1, 'Turns one machine into a whole hall of them'), k('ensembleDepth', 'DEPTH', 0.6, 'How much of it')]),
    ...group('ALL', [tune(), volume]),
  ],
  live: [
    { id: 'press', min: 0, max: 1, default: 0, tip: 'How hard the held keys are pressed' },
    { id: 'ribbon', min: -1, max: 1, default: 0, tip: 'How far the finger has slid from where it first touched the ribbon. 0 = let go or not moved' },
  ],
  notes: { from: 24, to: 96, voices: 8, say: 'Eight notes at once, two layers each.' },
  sounds: [
    { name: 'City At Dusk', params: { 'a.attack': 0.3, 'a.sweep': 0.42, 'a.rise': 0.42, 'b.rise': 0.5, 'b.attack': 0.35, blend: 0.45, 'a.release': 0.55, 'b.release': 0.6, ensemble: 1, drift: 0.4, volume: 0.68 } },
    { name: 'Forty Trombones', params: { 'a.octave': 1, 'a.sweep': 0.55, 'a.rise': 0.18, 'b.octave': 2, 'b.sweep': 0.5, 'b.rise': 0.22, 'a.attack': 0.05, 'b.attack': 0.08, 'a.release': 0.2, 'b.release': 0.2, blend: 0.4, ensemble: 0, apart: 0.3, volume: 0.7 } },
    { name: 'Velvet Curtain', params: { 'a.saw': 0.5, 'a.pulse': 0.5, 'a.cutoff': 0.32, 'a.sweep': 0.15, 'a.attack': 0.5, 'a.release': 0.65, 'b.thin': 0.45, 'b.cutoff': 0.5, 'b.sweep': 0.12, 'b.attack': 0.55, 'b.release': 0.7, ensemble: 1, ensembleDepth: 0.9 } },
    { name: 'Whale Song', params: { 'a.saw': 0.2, 'a.pure': 0.7, 'a.cutoff': 0.3, 'a.peak': 0.6, 'b.saw': 0.1, 'b.pure': 0.5, 'b.octave': 3, 'b.cutoff': 0.32, 'a.attack': 0.45, 'b.attack': 0.6, 'a.release': 0.6, 'b.release': 0.65, blend: 0.25, glide: 0.45, ribbonReach: 2, pressWobble: 0.7, ensemble: 1, volume: 0.7 } },
    { name: 'Brass Clock', params: { 'a.sweep': 0.6, 'a.rise': 0, 'a.fall': 0.25, 'a.attack': 0, 'a.decay': 0.35, 'a.sustain': 0.1, 'a.release': 0.25, 'b.sweep': 0.5, 'b.rise': 0, 'b.fall': 0.2, 'b.attack': 0, 'b.decay': 0.3, 'b.sustain': 0, 'b.pulse': 0.7, 'b.saw': 0.2, ensemble: 2, ensembleDepth: 0.4, volume: 0.98 } },
    { name: 'Glass Cathedral', params: { 'a.saw': 0, 'a.pulse': 0.75, 'a.width': 0.7, 'a.thin': 0.62, 'a.cutoff': 0.4, 'a.peak': 0.45, 'a.sweep': 0.3, 'a.rise': 0, 'a.fall': 0.7, 'b.octave': 3, 'b.saw': 0, 'b.pulse': 0.1, 'b.pure': 0.75, 'b.thin': 0.5, 'b.cutoff': 0.35, 'b.sweep': 0.1, 'a.release': 0.6, 'b.release': 0.64, 'a.attack': 0.02, 'b.attack': 0.25, 'a.sustain': 0.45, blend: 0.5, ensemble: 2, ensembleDepth: 0.8, volume: 0.68 } },
    { name: 'Engine Room', params: { 'a.octave': 0, 'b.octave': 1, 'a.saw': 1, 'a.cutoff': 0.3, 'a.peak': 0.35, 'a.sweep': 0.4, 'a.rise': 0.1, 'b.pulse': 0.8, 'b.saw': 0.2, 'b.thin': 0, 'b.cutoff': 0.32, 'a.attack': 0.02, 'b.attack': 0.02, 'a.release': 0.2, 'b.release': 0.2, apart: 0.45, ensemble: 0, volume: 0.68 } },
  ],
};

// ---- 7. musicbox: a comb, a crank and a strip of paper ----
export const MATERIALS = Object.freeze(['STEEL', 'WOOD', 'GLASS', 'FELT', 'BRASS CUPS', 'STONE']);
const musicbox = {
  knobs: [
    ...group('COMB', [
      pick('material', 'COMB OF', MATERIALS, 0, 'What the teeth are made of'), pick('second', 'SECOND COMB', ['NONE', ...MATERIALS], 0, 'A second comb that plays along'), k('blend', 'HOW MUCH OF IT', 0.4, 'How loud the second comb is'),
      k('soft', 'SOFT PLUCK', 0.45, 'From a hard pin to a soft fingertip'), k('length', 'RING', 0.5, 'How long the teeth ring'), k('twin', 'TWIN TEETH', 0.3, 'Every tooth twice, a hair out of tune: it shimmers'),
      pick('octave', 'OCTAVE', ['DEEP', 'LOW', 'AS WRITTEN'], 1, 'Low is soft and warm; as written is the small, bright box'),
    ]),
    ...group('BOX', [k('box', 'BOX', 0.5, 'The wooden box around it, from none to a big one'), k('boxSize', 'BOX SIZE', 0.4, 'From a cigar box to a wardrobe'), k('rattle', 'CLOCKWORK', 0.2, 'The little noises of crank, wheels and pins'), k('paper', 'PAPER BUZZ', 0, 'The paper touches the teeth and buzzes a little')]),
    ...group('CRANK', [k('bend', 'PITCH FOLLOWS CRANK', 0.15, 'Turning faster also makes it higher, like a record'), k('worn', 'WORN OUT', 0.2, 'Teeth a little out of tune and out of time')]),
    ...group('ALL', [k('touch', 'TOUCH', 0.4, 'How much soft and hard notes differ'), tune(), volume]),
  ],
  live: [{ id: 'crank', min: 0, max: 3, default: 0, tip: 'How fast the crank turns: 1 = the tempo of the studio, 0 = it stands still. Makes the clockwork noise and bends the pitch' }],
  notes: { from: 48, to: 96, voices: 24, say: 'Plucks a tooth; letting go does nothing, plucking again damps it first. Teeth above note 96 play one octave lower, so nothing pierces.' },
  sounds: [
    { name: 'Grandmother Clock', params: { material: 0, soft: 0.45, twin: 0.35, box: 0.45, octave: 2 } },
    { name: 'Walnut Shells', params: { material: 1, soft: 0.3, length: 0.45, box: 0.6, boxSize: 0.45, twin: 0.1, octave: 2, volume: 0.92 } },
    { name: 'Ice On A String', params: { material: 2, soft: 0.6, length: 0.7, twin: 0.5, box: 0.25, rattle: 0.1 } },
    { name: 'Blanket Box', params: { material: 3, soft: 0.8, length: 0.5, box: 0.6, boxSize: 0.7, octave: 1 } },
    { name: 'Tea For The Moon', params: { material: 4, second: 4, blend: 0.4, soft: 0.65, length: 0.75, octave: 0, twin: 0.45, box: 0.4 } },
    { name: 'Pebble Path', params: { material: 5, soft: 0.4, length: 0.4, box: 0.5, twin: 0.05, octave: 2, volume: 0.96 } },
    { name: 'Left In The Rain', params: { material: 0, second: 2, blend: 0.5, worn: 0.8, soft: 0.6, paper: 0.35, rattle: 0.5, bend: 0.5, box: 0.6 } },
  ],
};

// ---- 8. talkbox: a box that talks and sings ----
/** Our own mouth shapes. A syllable = one of CONSONANTS (0 = none) and one of VOWELS; as a number: consonant * 10 + vowel. */
export const VOWELS = Object.freeze(['AH', 'EH', 'EE', 'OH', 'OO', 'UH', 'AY', 'OW']);
export const CONSONANTS = Object.freeze(['', 'M', 'N', 'L', 'R', 'W', 'Y', 'B', 'D', 'G', 'P', 'T', 'K', 'S', 'SH', 'F', 'Z', 'V', 'H']);
export const syllable = (c, v) => Math.max(0, CONSONANTS.indexOf(c)) * 10 + Math.max(0, VOWELS.indexOf(v));
export const spelled = (n) => CONSONANTS[Math.floor(n / 10)] + VOWELS[n % 10];
const word = (name, ...list) => Object.freeze({ name, list: Object.freeze(list.map(([c, v]) => syllable(c, v))) });
/** Made up here; they mean nothing in particular. */
export const WORDS = Object.freeze([
  word('LOMA', ['L', 'OH'], ['M', 'AH']), word('BIDU', ['B', 'EE'], ['D', 'OO']), word('WAWA', ['W', 'AH'], ['W', 'AH']), word('NAMU', ['N', 'AH'], ['M', 'OO']),
  word('ZIKO', ['Z', 'EE'], ['K', 'OH']), word('SHALAY', ['SH', 'AH'], ['L', 'AY']), word('YOLOWEE', ['Y', 'OH'], ['L', 'OW'], ['W', 'EE']), word('TIKATAKA', ['T', 'EE'], ['K', 'AH'], ['T', 'AH'], ['K', 'AH']),
  word('MAROONA', ['M', 'AH'], ['R', 'OO'], ['N', 'AH']), word('HOYO', ['H', 'OH'], ['Y', 'OH']), word('GABOLI', ['G', 'AH'], ['B', 'OH'], ['L', 'EE']), word('FAVELOO', ['F', 'AH'], ['V', 'EH'], ['L', 'OO']),
  word('DOBIDAH', ['D', 'OO'], ['B', 'EE'], ['D', 'AH']), word('SAYLO', ['S', 'AY'], ['L', 'OH']), word('PELUMO', ['P', 'EH'], ['L', 'OO'], ['M', 'OH']), word('WEHOLA', ['W', 'EH'], ['H', 'OH'], ['L', 'AH']),
]);
const talkbox = {
  knobs: [
    ...group('SAYS', [
      pick('says', 'SAYS', ['ONE SOUND', 'NEXT SYLLABLE', 'THE WHOLE WORD'], 1, 'Every key sings one held sound, the next piece of the word, or says it all'),
      pick('word', 'WORD', [...WORDS.map((w) => w.name), 'YOUR OWN'], 0, 'A made-up word, or the one you built yourself'),
      drawn('own', 'YOUR OWN WORD', 8, 0, 187, [syllable('L', 'AH'), syllable('L', 'EE'), syllable('L', 'OO')], 'Up to eight pieces, each a consonant and a vowel'),
      k('speed', 'TALKING SPEED', 0.5, 'How fast it talks'), k('clear', 'CLEAR CONSONANTS', 0.5, 'How sharply it says T, K, S and friends'),
    ]),
    ...group('MOUTH', [
      k('vowel', 'VOWEL', 0, 'For ONE SOUND: OO, OH, AH, EH, EE and everything between'),
      k('size', 'SIZE', 0.45, 'From a tiny mouse over a person to a giant'), k('robot', 'ROBOT', 0.4, 'Down it sings like a person, up it speaks like a machine'),
      k('buzz', 'BUZZ', 0.4, 'From a soft throat to a buzzing one'), k('breath', 'BREATH', 0.12, 'Adds air; all the way up it whispers'), k('chip', 'OLD CHIP', 0, 'Grain and coarse steps, like a talking toy'),
    ]),
    ...group('SINGING', [
      pick('choir', 'CHOIR', ['ONE', 'THREE', 'SIX'], 0, 'How many robots sing each note'), k('apart', 'APART', 0.35, 'How different they are, and how far around you they stand'),
      k('slide', 'SLIDE', 0.2, 'Slides from one note to the next'), k('wobble', 'WOBBLE', 0.2, 'How far held notes tremble'), k('wobbleSpeed', 'WOBBLE SPEED', 0.5, 'How fast they tremble'),
      k('attack', 'ATTACK', 0.05, 'How slowly the voice comes in'), k('release', 'RELEASE', 0.2, 'How long it rings after you let go'),
    ]),
    ...group('ALL', [k('touch', 'TOUCH', 0.4, 'How much soft and hard notes differ'), tune(), volume]),
  ],
  live: [
    { id: 'mouthHand', min: 0, max: 1, default: null, tip: 'Moves the mouth by hand, over whatever it is saying: 0 = OO to 1 = EE. null = let go' },
    { id: 'again', min: 0, max: 1, default: 0, tip: 'Send 1 to start the word from its first piece' },
  ],
  notes: { from: 33, to: 84, voices: 6, say: 'Six notes at once. Slide above 0 = glide there without a new syllable.' },
  sounds: [
    { name: 'Hello From The Wall', params: { says: 1, word: 0, robot: 0.35 } },
    { name: 'Tin Choir', params: { says: 0, vowel: 0.4, choir: 2, robot: 0.6, apart: 0.5, attack: 0.3, release: 0.45, buzz: 0.6, volume: 0.72 } },
    { name: 'Lift Announcer', params: { says: 2, word: 6, robot: 0.95, chip: 0.5, buzz: 0.6, choir: 0, speed: 0.55, wobble: 0 } },
    { name: 'Small Friend', params: { says: 1, word: 12, size: 0.15, robot: 0.25, choir: 0, slide: 0.35, wobble: 0.35 } },
    { name: 'Basement Giant', params: { says: 1, word: 10, size: 0.9, tune: -5, robot: 0.5, buzz: 0.7, speed: 0.35, volume: 0.9 } },
    { name: 'Whisper Machine', params: { says: 2, word: 5, breath: 0.95, clear: 0.8, robot: 0.4, choir: 1 } },
    { name: 'Tikataka Band', params: { says: 1, word: 7, clear: 0.9, choir: 1, robot: 0.7, release: 0.08, speed: 0.7 } },
    { name: 'Evening Humming', params: { says: 1, word: 8, robot: 0.05, buzz: 0.2, breath: 0.25, choir: 1, attack: 0.25, release: 0.4, slide: 0.35, wobble: 0.35 } },
  ],
};

const NAMES = { handwave: 'Air singer', hexpads: 'Hexagon drum pads', padsampler: 'Pad sampler', tapekeys: 'Tape keyboard', wavedraw: 'Wave drawing board', ribbonbrass: 'Ribbon brass synth', musicbox: 'Music box', talkbox: 'Talking box' };
/** kind -> { kind, name, knobs, live, notes, sounds }. Sounds have every setting filled in. Drum boxes and synths alike. */
export const NEW_GEAR = Object.freeze(Object.fromEntries(Object.entries({ handwave, hexpads, padsampler, tapekeys, wavedraw, ribbonbrass, musicbox, talkbox }).map(([kind, g]) => [kind, Object.freeze({ kind, name: NAMES[kind], knobs: Object.freeze(g.knobs), live: Object.freeze(g.live), notes: Object.freeze(g.notes), sounds: presetsOf(g.knobs, g.sounds) })])));
export const knobsOf = (kind) => NEW_GEAR[kind].knobs;
export const startOf = (kind) => defaultsOf(NEW_GEAR[kind].knobs);
/** Only what is not a list, for engines whose lists go their own way. */
export const numbersOf = (kind) => NEW_GEAR[kind].knobs.filter((x) => !x.list);

/** Self-check, used by the tests: every sound only uses settings that exist, inside their range. */
export function newGearFaults() {
  const bad = [];
  for (const g of Object.values(NEW_GEAR)) {
    const by = new Map(); for (const x of g.knobs) { if (by.has(x.id)) bad.push(`${g.kind}: ${x.id} twice`); by.set(x.id, x); if (!x.tip || !x.label) bad.push(`${g.kind}: ${x.id} has no words`); }
    for (const s of g.sounds) for (const [id, v] of Object.entries(s.params)) {
      const x = by.get(id); if (!x) { bad.push(`${g.kind} ${s.name}: no setting ${id}`); continue; }
      for (const n of x.list ? v : [v]) if (!(n >= x.min && n <= x.max) || (x.steps && n !== Math.round(n))) { bad.push(`${g.kind} ${s.name}: ${id} = ${n}`); break; }
    }
  }
  return bad;
}
