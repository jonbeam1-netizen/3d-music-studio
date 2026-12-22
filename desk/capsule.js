// A machine of the studio as an instrument of the song. Wavehouse only knows sounds, so the machine travels as one: a tiny
// "sound" (two samples for each letter, far too soft to hear) that says which machine it is and how its knobs stand. It
// is saved with the song and goes to friends like every sound. desk/guest.js opens it and plays the real machine.
// writeCapsule and openCapsule are free of page code: the sound thread uses them too.
const HEAD = 'GEAR2', RATE = 8000, MOST = 460000; // MOST: samples of recordings in one sound; Wavehouse takes 480000 (10 s)

/** @param {{gear: string, params?: object, mix?: object, look?: string, even?: number, level?: number, echo?: number[], lanes?: object}} what gear = name in sound/kinds.js; lanes = { 'filter.res': [knob, min, max] }; keys = { key in Wavehouse: the machine's own note }; tapes = { rate, list: { 'pad1.own': Float32Array } }: recordings of the player's, behind the letters as plain sound */
export function writeCapsule(what) {
  const { tapes, ...rest } = what, cuts = tapes && Object.entries(tapes.list), text = unescape(encodeURIComponent(JSON.stringify(cuts?.length ? { ...rest, tapes: { rate: tapes.rate, cuts: cuts.map(([k, x]) => [k, x.length]) } } : rest)));
  const s = HEAD + text.length.toString(16).padStart(6, '0') + text, f = new Float32Array(s.length * 2 + (cuts || []).reduce((a, [, x]) => a + x.length, 0)); let at = s.length * 2; for (const [, x] of cuts || []) { f.set(x, at); at += x.length; }
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); f[2 * i] = ((c >> 4) + 1) / 32767; f[2 * i + 1] = ((c & 15) + 1) / 32767; } return f;
}
/** What a sound carries, or null when it is an ordinary sound. */
export function openCapsule(d) {
  let n = d ? d.length >> 1 : 0, s = ''; if (n < 13) return null;
  for (let i = 0; i < n; i++) { if (i === 11) { const more = parseInt(s.slice(5), 16); if (!(more > 1) || 11 + more > n) return null; n = 11 + more; } const h = Math.round(d[2 * i] * 32767) - 1, l = Math.round(d[2 * i + 1] * 32767) - 1; if (h < 0 || h > 15 || l < 0 || l > 15 || (i < 5 && h * 16 + l !== HEAD.charCodeAt(i))) return null; s += String.fromCharCode(h * 16 + l); }
  try { const o = JSON.parse(decodeURIComponent(escape(s.slice(11)))); if (!o || typeof o.gear !== 'string') return null; if (o.tapes) { let at = 2 * n; const list = {}; for (const [k, m] of o.tapes.cuts) { list[k] = Float32Array.from(d.subarray(at, at + m)); at += m; } o.tapes = { rate: o.tapes.rate, list }; } return o; } catch { return null; }
}

/** The same sound at another number of samples a second. */
export function retime(x, from, to) {
  if (from === to) return x; const step = from / to, n = Math.floor(x.length / step), y = new Float32Array(n), cut = Math.min(1, 1 / step), W = Math.ceil(12 / cut);
  for (let i = 0; i < n; i++) { const p = i * step, a = Math.max(0, Math.ceil(p - W)), b = Math.min(x.length - 1, Math.floor(p + W)); let v = 0, k = 0; for (let j = a; j <= b; j++) { const t = (j - p) * cut, g = (Math.abs(t) < 1e-9 ? 1 : Math.sin(Math.PI * t) / (Math.PI * t)) * (0.5 + 0.5 * Math.cos(Math.PI * (j - p) / W)); v += x[j] * g; k += g; } y[i] = v / (Math.abs(k) > 0.2 ? k : 1); } return y;
}

/** Controls of Wavehouse's sampler that a machine does not need. They run from 0 to 1, so an automation line can carry a knob of the machine on them. */
export const LANES = ['filter.res', 'filter.drive', 'filter.key', 'voice.velocity', 'menv.sustain', 'amp.sustain', 'loop.xfade', 'loop.start', 'loop.end', 'play.start', 'play.end'];
export const AS_LIVE = 2.3; // dB: what the end of the live desk (tape, glue, last gain) adds to a machine that plays alone; measured over all machines
/** Wavehouse has 128 keys, but a band machine keeps its bass, chords and drums above that, and a tuned drum hit is a key of its own too (Wavehouse would move it to the next drum). Such a note gets a key at the far ends.
 *  keys: { key in Wavehouse: pitch, or [pitch, semitones] }; taken: keys that are played as they are */
const SPARE = [...Array.from({ length: 24 }, (_, i) => i), ...Array.from({ length: 31 }, (_, i) => 127 - i), ...Array.from({ length: 12 }, (_, i) => 24 + i), ...Array.from({ length: 36 }, (_, i) => 96 - i)];
export function keyFor(keys, pitch, semis = 0, taken = null) {
  if (pitch < 128 && !semis && !(pitch in keys)) return pitch; const want = String(semis ? [pitch, semis] : pitch); for (const k in keys) if (String(keys[k]) === want) return +k;
  const k = SPARE.find((q) => !(q in keys) && !taken?.has(q)); if (k === undefined) return semis ? keyFor(keys, pitch, 0, taken) : null; keys[k] = semis ? [pitch, semis] : pitch; return k;
}
const PREFIX = 'Gear: ', SILENT = ['mute', 'solo', 'pedals'];

/** How a spot sounds now, ready for writeCapsule. gear: the machine on it; mixer: sound.mixer; even: its auto level in dB (sound.watchLevels); own: { lists: Map(knob -> long list), rate }, the recordings on it */
export function snapshot(gear, mixer, spot, even = 0, own = null) {
  const d = gear.data(), o = { gear: gear.sound, params: {} }, long = [...(own?.lists || [])].filter(([, x]) => x?.length > 1); for (const [k, v] of Object.entries(d.params)) o.params[k] = v?.length >= 0 && typeof v !== 'string' ? Array.from(v, (x) => (typeof x === 'number' ? Math.round(x * 1e4) / 1e4 : x)) : v;
  if (long.length) { const rate = Math.floor(Math.min(own.rate, own.rate * MOST / long.reduce((a, [, x]) => a + x.length, 0))); o.tapes = { rate, list: Object.fromEntries(long.map(([k, x]) => [k, retime(x, own.rate, rate).map((v) => Math.max(-1, Math.min(1, v)))])) }; } if (!mixer) return o; const mix = { ...mixer.all(spot) }; for (const k of SILENT) delete mix[k];
  return { ...o, mix, look: mixer.look(spot), level: AS_LIVE, even: Math.round((Number.isFinite(even) ? even : 0) * 10) / 10, echo: [mixer.getWhole('echoTime'), 0.75 * mixer.getWhole('echoAgain')] }; // as sound/live/desk.js turns that knob
}

// ---- in the song (page) ----
/** Everything fn asks of the song at once is one step for UNDO. */
export function together(game, gesture, fn) {
  const s = game.store, was = s.request, own = Object.hasOwn(s, 'request'); s.request = (e, o) => was.call(s, e, { ...o, gesture });
  try { return fn(); } finally { if (own) s.request = was; else delete s.request; }
}
/** Which machine plays this track: { gear, ... } or null. The song itself only holds the sound's number, so we keep what we wrote and read the rest from the desk. */
export const isGearSound = (song, id) => !!song.sounds?.[id]?.name?.startsWith(PREFIX);
export function gearTracks(song) { return song.trackOrder.filter((t) => song.tracks[t].kind === 'sampler' && song.tracks[t].sound?.kind === 'file' && isGearSound(song, song.tracks[t].sound.id)); }

/**
 * Put a machine into the song, or change how it sounds there. One step for UNDO (with what else has the same gesture).
 * @param {object} game  desk.game
 * @param {{name: string, sound: object, trackId?: string, gesture: string}} o  sound: from snapshot()
 * @returns {Promise<{ok: true, trackId: string, made: boolean} | {ok: false, why: string}>}
 */
export async function putGear(game, { name, sound, trackId = '', gesture }) {
  const { store, sounds } = game, was = store.request, label = (PREFIX + name).slice(0, 60), own = Object.hasOwn(store, 'request');
  // Only the sound's own edit joins our step while we wait; what the player does meanwhile stays his.
  const mine = (e, o) => was.call(store, e, e?.op === 'soundAdd' && e.sound?.name === label ? { ...o, gesture } : o); store.request = mine; let r;
  try { r = await sounds.load([writeCapsule(sound)], sound.tapes ? 48000 : RATE, label); } finally { if (store.request === mine) { if (own) store.request = was; else delete store.request; } }
  if (r.refusal || !r.id) return { ok: false, why: r.refusal || 'The machine did not fit into the song.' };
  return together(game, gesture, () => {
    const song = () => game.song(); let id = trackId && song().tracks[trackId]?.kind === 'sampler' ? trackId : '', made = false;
    if (!id) { const had = new Set(song().trackOrder); game.act('trackAdd', { kind: 'sampler' }); id = song().trackOrder.find((t) => !had.has(t)) || ''; made = true; if (!id) { store.request({ op: 'soundRemove', id: r.id }); return { ok: false, why: 'The song is full: it holds 16 instruments.' }; } }
    const old = song().tracks[id].sound?.id, now = r.id; if (old !== now && !sounds.use(id, now)) return { ok: false, why: 'Wavehouse did not take the machine.' };
    if (made) for (const [key, value] of [['name', name.slice(0, 60)], ['volume', 1]]) store.request({ op: 'trackSet', trackId: id, key, value });
    for (const [param, [, , , value]] of Object.entries(sound.lanes || {})) if (value !== undefined) store.request({ op: 'paramSet', trackId: id, param, value });
    if (old && old !== now && isGearSound(song(), old)) store.request({ op: 'soundRemove', id: old }); // refused while another track plays it: good
    return { ok: true, trackId: id, made };
  });
}
