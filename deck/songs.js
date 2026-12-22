// What can lie on the plates. Every entry turns into { L, R, rate, known }: two channels of sound and what is certain about them.
//   ready    our own two songs, on every PC
//   desk     the song on the big desk (Wavehouse), worked out into sound in the background; the same on every PC in the room
//   own      a file of the player, only on this PC (deck/library.js)
const RATE = 48000, MOST = 15 * 60;
export const READY = Object.freeze([
  { id: 'porch-lights', name: 'Porch Lights', by: 'Made for this studio', bpm: 92, key: 'A minor', bars: 32 },
  { id: 'night-bus', name: 'Night Bus', by: 'Made for this studio', bpm: 98, key: 'A minor', bars: 32 },
]);
const channels = (b) => [b.getChannelData(0).slice(), (b.numberOfChannels > 1 ? b.getChannelData(1) : b.getChannelData(0)).slice()];
/** Any file the browser can read. */
export async function decode(bytes, rate = RATE) {
  let b; try { b = await new OfflineAudioContext(2, 1, rate).decodeAudioData(bytes); } catch { throw new Error('This file has no sound that the browser can read. MP3, WAV, OGG, FLAC and M4A work.'); }
  if (b.duration > MOST) throw new Error('This file is longer than 15 minutes. Please take a shorter one.'); if (b.duration < 1) throw new Error('This file is shorter than a second.'); const [L, R] = channels(b); return { L, R, rate };
}
export async function readySong(s) {
  const r = await fetch(new URL(`./songs/${s.id}.ogg`, import.meta.url)); if (!r.ok) throw new Error(`${s.name} could not be loaded.`); const d = await decode(await r.arrayBuffer());
  return { ...d, known: { bpm: s.bpm, first: 0, key: s.key, round: s.bars * 240 / s.bpm } };
}
/** The song on the big desk. inside: what desk.prepare() gives. */
export async function deskSong(inside) {
  const { game, engine } = inside, song = JSON.parse(JSON.stringify(game.song())), steps = (song.placements && Object.keys(song.placements).length) ? engine.wavPlan(song, { tailSeconds: 0 }).seconds / (15 / Math.max(1, song.bpm)) : 0; if (!steps) throw new Error('The song on the big desk is still empty. Put some patterns into its playlist first.');
  const to = Math.ceil(steps / 16 - 1e-6) * 16, plan = engine.wavPlan(song, { toStep: to, tailSeconds: 4 }), long = to * 15 / song.bpm; if (long > MOST) throw new Error('This song is longer than 15 minutes.');
  const { buffer } = await engine.renderOfflineDetailed(game.defs(), song, plan.events, plan.seconds, plan.rate), [L, R] = channels(buffer), n = Math.round(long * plan.rate); for (const x of [L, R]) for (let i = n; i < x.length && i < 2 * n; i++) x[i - n] += x[i]; // what still rings at the end rings into the beginning
  if (!L.some((v) => Math.abs(v) > 1e-4)) throw new Error('The song on the big desk makes no sound yet.'); return { L: L.slice(0, n), R: R.slice(0, n), rate: plan.rate, known: { bpm: song.bpm, first: 0, round: long } };
}
