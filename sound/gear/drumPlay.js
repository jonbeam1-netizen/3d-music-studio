// For the page: what a hand on the drum set turns into, and how its recordings get to the sound thread.
//   const hit = drumHit('snare', { strength: 0.7, where: 0.2 });      sound.noteOn('drumSet', hit.note, hit.vel, 0, hit.slide)
//   bringDrums(sound, 'drumSet', params)      after put(), and again when IT STANDS IN changes; loads each file only once
// No clock, no luck: friends get note, vel and slide and hear the same hit (each PC picks its own of several recordings).
import { DRUM_ALSO, DRUM_PIECES } from './roomGear.js';

const clamp = (x) => Math.min(1, Math.max(0, +x || 0)), BY = Object.fromEntries(DRUM_PIECES.map((d) => [d.id, d]));
/** Which piece a note belongs to and which of its sounds it is: { piece, how }, how = 'hit', 'click', 'bell', 'grab' ...; null = not of this set. For sticks and shaking cymbals when a song plays. */
export function drumOf(note) {
  note = DRUM_ALSO[note] || note;
  for (const d of DRUM_PIECES) { if (d.note === note) return { piece: d.id, how: 'hit' }; if (d.grab === note) return { piece: d.id, how: 'grab' }; for (const [how, n] of Object.entries(d.more)) if (n === note) return { piece: d.id, how }; }
  return null;
}
/** One hit. strength 0..1 (0.3 soft, 0.6 normal, 0.9 hard). where: on drums 0 the middle, 1 the rim; on cymbals 0 the bell in the middle, 1 the edge.
 *  pedal 0..1: the hi-hat's foot, as in the live value. how: ask for one sound by name ('click', 'shot', 'foot', 'grab' ...). */
export function drumHit(piece, { strength = 0.6, where, pedal = 1, how } = {}) {
  const d = BY[piece]; if (!d) return null; const vel = Math.max(0.02, clamp(strength)); let note = d.note, slide = 0;
  if (how === 'grab') note = d.grab ?? d.note; else if (how && d.more[how] !== undefined) note = d.more[how];
  else if (piece === 'hat') note = pedal > 0.75 ? 42 : pedal > 0.3 ? 26 : 46;
  else if (piece === 'ride') { const w = where === undefined ? 0.5 : clamp(where); note = w < 0.22 ? 53 : w > 0.88 ? 59 : 51; }
  else if (piece === 'snare' || piece.endsWith('Tom')) slide = clamp(where);
  return { note, vel, slide };
}
/** How hard: from the speed of the stick when it lands, metres per second. */
export const drumStrength = (speed) => clamp(0.12 + 0.88 * Math.pow(clamp(speed / 7), 0.8));

// ---- the recordings ----
const FILES = { sticks: 'drums-sticks.ogg', brushes: 'drums-brushes.ogg' }, coming = new Map(), sent = new WeakMap(), RATE = 48000;
/** Which file a setting needs. */
export const takesFor = (params) => (params && params.set === 3 ? 'brushes' : 'sticks');
async function fetchTakes(name) {
  const r = await fetch(new URL('../takes/' + FILES[name], import.meta.url)); if (!r.ok) throw new Error(`${FILES[name]} is missing (${r.status})`);
  const b = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await r.arrayBuffer()), n = b.length, l = b.getChannelData(0), r2 = b.getChannelData(1), L = new Int16Array(n), R = new Int16Array(n);
  // half the memory; in pieces, so that no picture is missed
  for (let i = 0; i < n;) { for (const to = Math.min(n, i + 100000); i < to; i++) { L[i] = Math.max(-32767, Math.min(32767, Math.round(l[i] * 32767))); R[i] = Math.max(-32767, Math.min(32767, Math.round(r2[i] * 32767))); } await new Promise((ok) => setTimeout(ok)); }
  return { name, rate: RATE, L, R };
}
/** The recordings as the sound thread wants them: { name, rate, L, R }. Fetched once, also when many ask at the same time. */
export function drumTakes(name) { if (!coming.has(name)) coming.set(name, fetchTakes(name).catch((e) => { coming.delete(name); throw e; })); return coming.get(name); }
/** Fetches what this setting needs and hands it to the drum set at place `id`. True = the real recordings play. Never throws: without them the simple kit goes on. */
export async function bringDrums(sound, id = 'drumSet', params = {}) {
  const name = takesFor(params); let had = sent.get(sound); if (!had) sent.set(sound, had = new Set()); if (had.has(name)) return true;
  try { const takes = await drumTakes(name); if (!had.has(name)) { had.add(name); sound.param(id, 'takes', takes); } return true; } catch (e) { console.warn('Drum set: ' + (e && e.message || e) + '. The simple kit plays instead.'); return false; }
}
