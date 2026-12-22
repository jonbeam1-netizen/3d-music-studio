// The dice orchestra: what the table shares and can be set to. The settings of the sound, their ranges, names and words come
// from sound/gear/roomGear.js; here is what the picture and the game add. No picture and no network in here.
import { CUPS, FACES, BIG_DIE, ROOM_GEAR } from '../sound/gear/roomGear.js';
import { throwDice } from '../sound/gear/roomPlay.js';
import { number, pick } from '../tables/shared.js';

export { CUPS, FACES, BIG_DIE };
export const GEAR = ROOM_GEAR.dice, K = Object.fromEntries(GEAR.knobs.map((k) => [k.id, k])), SOUNDS = GEAR.sounds, HIT = 96;
/** Every cup has a colour, every kind of die a look: NOTES in the colour, RHYTHM pale, SOUND dark. */
export const COLORS = ['#f0805c', '#4f8fe6', '#b07be6', '#7fbf4d'], KINDS = ['notes', 'rhythm', 'sound'];
/** Die 0..11 = cup * 3 + kind, die 12 = the big one. */
export const DICE = 13, BIG = 12, cupOfDie = (i) => (i === BIG ? 4 : Math.floor(i / 3)), dieId = (i) => (i === BIG ? 'chords' : `${CUPS[Math.floor(i / 3)].id}.${KINDS[i % 3]}`);
export const faceWord = (i, f) => (i === BIG ? BIG_DIE[f] : FACES[CUPS[cupOfDie(i)].id][KINDS[i % 3]][f]);
const setting = (k) => (k.steps ? pick(k.default, k.steps.length) : k.whole ? pick(k.default, k.max + 1) : number(k.default, k.min, k.max));
/** Everything the table shares. sound: number of the built-in sound, -1 = changed by hand or thrown. run: it plays. on1..4: the cup stands open.
 *  hold1..4: which of its dice stay when it is thrown (1 notes, 2 rhythm, 4 sound). */
export const SPEC = { sound: pick(0, SOUNDS.length, -1), run: pick(0, 2), ...Object.fromEntries(GEAR.knobs.map((k) => [k.id, setting(k)])), ...Object.fromEntries([1, 2, 3, 4].flatMap((i) => [['on' + i, pick(1, 2)], ['hold' + i, pick(0, 8)]])) };
for (const [k, v] of Object.entries(SOUNDS[0].params)) SPEC[k].v = v;
export const soundFields = (i) => { const { volume, ...p } = SOUNDS[i].params; void volume; return { sound: i, ...p, on1: 1, on2: 1, on3: 1, on4: 1 }; };
/** What waits for the next bar: everything a throw decides. */
export const WAITS = new Set(['chords', ...CUPS.flatMap((c) => ['notes', 'rhythm', 'sound', 'seed'].map((d) => `${c.id}.${d}`))]);
/** The settings a throw gives. thrown: which dice of the cup are in the air (1 notes, 2 rhythm, 4 sound); cup 4 = the big die */
export const settingsOf = (cup, thrown, n) => throwDice(cup, KINDS.filter((_, i) => !(thrown & (1 << i))), n);
