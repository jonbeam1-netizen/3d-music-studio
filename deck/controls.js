// The DJ deck as lists: every knob, fader and button, with plain words. One truth for the engine, the page, friends and the
// 3D look. Up to four channels; two have a plate. No screen and no sound in here.
export const CHANNELS = 4, PLATES = 2;
export const TURN = 1.8; // seconds of music in one turn of the plate, as on a long-playing record
export const RANGE = 0.1; // the tempo fader: 10 % slower to 10 % faster
export const BEATS = Object.freeze([0.25, 0.5, 1, 2, 4, 8, 16]); // lengths of loops and effects
export const EFFECTS = Object.freeze([
  { id: 'echo', name: 'Echo', tip: 'The music comes back again and again, in time' },
  { id: 'reverb', name: 'Big room', tip: 'As if it played in a huge hall' },
  { id: 'roll', name: 'Stutter', tip: 'Catches the last moment and repeats it' },
  { id: 'flanger', name: 'Jet', tip: 'A swoosh that travels up and down' },
  { id: 'gate', name: 'Chopper', tip: 'Cuts the sound into short pieces, in time' },
  { id: 'crush', name: 'Old radio', tip: 'Small, rough and far away' },
]);
const knob = (id, label, tip, min, max, start, more = {}) => Object.freeze({ id, label, tip, min, max, default: start, ...more });
const yes = (id, label, tip, start, more = {}) => knob(id, label, tip, 0, 1, start, { steps: ['Off', 'On'], ...more });
/** deep: true = there for those who want it; the page may keep it out of the way */
const channel = (n) => [
  knob('fader', 'VOLUME', 'How loud this side is', 0, 1, n <= PLATES ? 0.8 : 0), knob('filter', 'FILTER', 'Left: only the deep part. Right: only the bright part. Middle: everything', -1, 1, 0),
  knob('high', 'HIGH', 'Cymbals and sparkle. All the way left they are gone', -1, 1, 0), knob('mid', 'MIDDLE', 'Voices and melodies. All the way left they are gone', -1, 1, 0), knob('low', 'BASS', 'Kick and bass. Swap the bass of the two sides for a smooth change', -1, 1, 0),
  knob('gain', 'GAIN', 'Makes a quiet song louder. Songs are levelled by themselves already', -1, 1, 0, { deep: true }),
  knob('tempo', 'TEMPO', 'Slower or faster. With IN TIME on, both sides move together', -1, 1, 0),
  yes('sync', 'IN TIME', 'Keeps this side on the beat of the other one and of the studio', 1), yes('keep', 'KEEP PITCH', 'On: tempo changes leave the notes alone. Off: faster is higher, as on a record', 1, { deep: true }),
  yes('slip', 'LAND ON BEAT', 'After scratching the song goes on where it would have been', 1), yes('snap', 'SNAP', 'Marks, loops and jumps land on the beat', 1, { deep: true }),
  knob('key', 'KEY', 'Whole song up or down, in half notes', -6, 6, 0, { step: 1, deep: true }),
  knob('side', 'SIDE', 'Which end of the crossfader this channel belongs to', 0, 2, n === 1 ? 0 : n === 2 ? 2 : 1, { steps: ['Left', 'Both', 'Right'], deep: true }),
].map((k) => Object.freeze({ ...k, id: `c${n}.${k.id}`, channel: n }));
const effect = (n) => [
  knob('kind', 'EFFECT', 'Which effect', 0, EFFECTS.length - 1, n === 1 ? 0 : 2, { steps: EFFECTS.map((e) => e.name) }), yes('on', 'ON', 'The effect is heard as long as this is lit', 0), knob('amount', 'HOW MUCH', 'From a little to a lot', 0, 1, 0.45),
  knob('beats', 'LENGTH', 'How long one step of the effect is, in beats', 0, 4, 1, { steps: ['1/4', '1/2', '1', '2', '4'] }), knob('to', 'ON WHAT', 'Which side it works on', 0, CHANNELS, 0, { steps: ['Everything', '1', '2', '3', '4'] }),
].map((k) => Object.freeze({ ...k, id: `fx${n}.${k.id}`, effect: n }));
export const KNOBS = Object.freeze([
  ...Array.from({ length: CHANNELS }, (_, i) => channel(i + 1)).flat(), ...effect(1), ...effect(2),
  knob('cross', 'CROSSFADER', 'Slide from one song into the other', 0, 1, 0.5), knob('curve', 'CROSSFADER FEEL', 'Smooth: a slow blend. Sharp: on or off, for scratching', 0, 1, 0, { deep: true }), knob('master', 'LOUDNESS', 'Everything from the deck', 0, 1, 0.8),
  knob('brake', 'PLATE STOP', 'How long a plate takes to stop: at once, or like a heavy record', 0, 1, 0.15, { deep: true }),
]);
export const BY = new Map(KNOBS.map((k) => [k.id, k]));
/** A value this knob can really have. */
export const fit = (id, v) => { const k = BY.get(id); if (!k || typeof v !== 'number' || !Number.isFinite(v)) return null; const x = Math.max(k.min, Math.min(k.max, v)); return k.steps || k.step ? Math.round(x) : x; };
export const starts = () => Object.fromEntries(KNOBS.map((k) => [k.id, k.default]));
