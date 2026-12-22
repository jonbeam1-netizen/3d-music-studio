// The singing bowls: what the table shares and can be set to. The settings of the sound, their ranges, names and words come
// from sound/gear/roomGear.js; here is what the picture and the helper add. No picture and no network in here.
import { ROOM_GEAR } from '../sound/gear/roomGear.js';
import { rubOf } from '../sound/gear/roomPlay.js';
import { clamp } from '../core/util.js';
import { number, pick } from '../tables/shared.js';

export const GEAR = ROOM_GEAR.bowls, K = Object.fromEntries(GEAR.knobs.map((k) => [k.id, k])), SOUNDS = GEAR.sounds, NOTE = 36;
/** Not a setting of the sound: how the bowls that hum by themselves swell and fade. */
export const BREATH = { id: 'breath', label: 'BREATH', min: 0, max: 1, default: 0.4, tip: 'Bowls that hum by themselves swell and fade in turn. Down = they hold still' };
/** Everybody finds a bowl again by its colour: the cushion, its water knob and its button. */
export const COLORS = ['#38a89a', '#e2a33a', '#d9667f', '#8b7fe0'], STICKS = ['#a86a3a', '#6b3f2c', '#dccaa6', '#b9c4cc'];
/** The seven sets as you see them. rim: how high the rim stands above the cushion; glow: colours of rings and water. */
export const LOOKS = [
  { rim: 0.086, glow: ['#ffb052', '#ff7a3c'] }, { rim: 0.074, glow: ['#ffd070', '#ff9560'] }, { rim: 0.118, glow: ['#9fe6f2', '#5fb4e8'] }, { rim: 0.098, glow: ['#c4d6ff', '#7f9bff'] },
  { rim: 0.092, glow: ['#b4ec9a', '#4fc498'] }, { rim: 0.080, glow: ['#56e0d8', '#2a86d0'] }, { rim: 0.084, glow: ['#d0a4ff', '#ff70c4'] },
];
const setting = (k) => (k.steps ? pick(k.default, k.steps.length) : number(k.default, k.min, k.max));
/** Everything the table shares. sound: number of the built-in sound, -1 = changed by hand. keep1..4: 0 = off, else this bowl hums by itself, so many turns a second. */
export const SPEC = { sound: pick(0, SOUNDS.length, -1), ...Object.fromEntries([...GEAR.knobs, BREATH].map((k) => [k.id, setting(k)])), ...Object.fromEntries([1, 2, 3, 4].map((i) => ['keep' + i, number(0, 0, 3)])) };
export const soundFields = (i) => { const { volume, ...p } = SOUNDS[i].params; void volume; return { sound: i, ...p }; };

/** Turns a second at which a bowl sings best, and what to call other speeds. */
export const BEST = 0.95;
export const speedWord = (v) => (v < 0.12 ? 'round and round' : v < 0.45 ? 'a bit faster' : v < 1.7 ? 'just right' : v < 2.4 ? 'loud and bright' : 'slower, it rattles');
/** The helper swells and fades, every bowl in its own time. t: seconds on the clock all friends share */
export const breathe = (t, i, breath) => 1 - 0.95 * breath * (0.5 + 0.5 * Math.cos(t * Math.PI * 2 / (14 + 2.6 * i) + i * 1.9));
export const wavesOf = (waves, i) => (0.2 + 1.2 * waves + 5 * waves * waves) * [1, 1.13, 0.91, 1.21][i];
export const rubs = (turns) => (turns > 0.03 ? clamp(rubOf(turns), 0, 1) : 0);
