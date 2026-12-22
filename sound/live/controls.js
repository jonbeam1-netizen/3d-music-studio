// Everything on the live desk a hand can turn, as plain lists the page can draw. No sound in here.
// All knobs run 0..1, or -1..1 with the middle at 0. `steps` = the names of its positions, as on the gear.
const knob = (id, label, start, tip, more = {}) => Object.freeze({ id, label, min: 0, max: 1, default: start, tip, ...more });
const both = (id, label, tip, ends) => Object.freeze({ id, label, min: -1, max: 1, default: 0, tip, ends });
const pick = (id, label, steps, start, tip) => Object.freeze({ id, label, min: 0, max: steps.length - 1, steps, default: start, tip });

/** One set of these for each gear spot. `own` = belongs to the spot and stays when its gear is swapped;
 *  the others start as the gear likes it (looks.js), so `default` is only a stand-in: ask mixer.start(). */
export const CHANNEL = Object.freeze([
  knob('volume', 'VOLUME', 0.75, 'How loud this spot is. Three quarters up is as it was made', { own: true }),
  Object.freeze({ ...both('pan', 'LEFT RIGHT', 'Where it stands between your two ears', ['LEFT', 'RIGHT']), own: true }),
  both('low', 'LOW', 'More or less bass', ['THIN', 'FAT']),
  both('mid', 'MIDDLE', 'More or less of the middle, where the notes speak', ['HOLLOW', 'FULL']),
  both('high', 'HIGH', 'More or less sparkle', ['DULL', 'BRIGHT']),
  knob('drive', 'DRIVE', 0.2, 'Pushes the sound until it gets thick, then dirty'),
  knob('squeeze', 'SQUEEZE', 0, 'Makes soft notes louder and loud notes softer, so it stays in front'),
  knob('width', 'WIDTH', 0.2, 'All the way down: one point in the middle. A little up: as the gear plays. Further: all around you'),
  knob('room', 'ROOM', 0.2, 'How much of the small wooden room you hear around it'),
  knob('space', 'SPACE', 0, 'How much of the big hall you hear behind it'),
  knob('echo', 'ECHO', 0, 'Repeats that keep time with the beat'),
  Object.freeze({ ...knob('pedals', 'PEDALS', 0, 'How much of it goes through the pedal board instead of straight to the desk'), own: true }),
  Object.freeze({ ...pick('mute', 'MUTE', ['OFF', 'ON'], 0, 'Silences this spot'), own: true }),
  Object.freeze({ ...pick('solo', 'SOLO', ['OFF', 'ON'], 0, 'Only the spots with SOLO on are heard'), own: true }),
]);

export const ECHO_TIMES = Object.freeze([1 / 4, 1 / 3, 1 / 2, 3 / 4, 1, 3 / 2]); // in beats
/** Once for the whole studio. */
export const WHOLE = Object.freeze([
  knob('volume', 'VOLUME', 0.8, 'How loud the studio is for you. Friends and recordings do not change'),
  knob('warmth', 'WARMTH', 0.3, 'Old tape and warm wires over everything. All the way down is clean'),
  knob('glue', 'GLUE', 0.35, 'Holds all the gear together so it sounds like one record'),
  knob('roomSize', 'ROOM SIZE', 0.5, 'From a closet to a cathedral, for ROOM and SPACE of all spots'),
  pick('echoTime', 'ECHO TIME', ['1/4', '1/3', '1/2', '3/4', '1', '1 1/2'], 3, 'Beats between two repeats of the ECHO'),
  knob('echoAgain', 'ECHO REPEATS', 0.4, 'How many times the ECHO comes back'),
  pick('level', 'AUTO LEVEL', ['OFF', 'ON'], 1, 'Quietly keeps all the gear about equally loud, whatever its knobs do, and makes room when many play'),
  pick('limiter', 'SAFETY', ['OFF', 'ON'], 1, 'Catches sudden loud peaks before they reach your speakers'),
]);

export const keep = (k, v) => { if (!Number.isFinite(v)) return k.default; const x = Math.max(k.min, Math.min(k.max, v)); return k.steps ? Math.round(x) : x; };
export const startsOf = (list) => Object.fromEntries(list.map((k) => [k.id, k.default]));
