// Starting mixes: a whole sound for the studio at one press, by what each piece of gear does in a song.
// A number is where the control goes; '+0.1' is that much on top of how the gear likes it. What is not named
// goes back to how the gear likes it. MUTE, SOLO, PEDALS and the volume that is only yours are never touched.
// giant: the giant synth, which can be drums, bass and chords at once, so it stays in the middle. board: what comes back from the
// pedals; it has been through the strips of the gear already, so only the room around it follows the mix.
// beside: bowls, dice and floor on one strip; three different things, so they stay in the middle too.
// WIDTH: 0 is the exact middle, 0.1 as the gear plays, above that wider.
// spread: how far the gear that is not drums or bass is pushed to the sides.
const TONE = ['low', 'mid', 'high', 'drive', 'squeeze', 'width', 'room', 'space', 'echo'];
export const MIX_CONTROLS = ['volume', 'pan', ...TONE], MIX_WHOLE = ['warmth', 'glue', 'roomSize', 'echoTime', 'echoAgain'];

export const MIXES = Object.freeze([
  { id: 'fresh', name: 'FRESH START', tip: 'Every piece of gear just as it likes to sound, all in the middle', spread: 0 },
  { id: 'tape', name: 'WARM TAPE', tip: 'Soft highs, thick lows and old tape over everything', spread: 0.25, whole: { warmth: 0.85, glue: 0.5, roomSize: 0.4 },
    all: { high: -0.28, drive: '+0.12', squeeze: 0.2 }, bass: { low: 0.15, space: 0 }, drums: { high: -0.2, room: 0.3 } },
  { id: 'club', name: 'CLUB', tip: 'Drums and bass right in front, everything else wide around them', spread: 0.4, whole: { warmth: 0.3, glue: 0.7, roomSize: 0.35, echoTime: 3 },
    drums: { volume: 0.8, low: 0.3, high: 0.15, squeeze: 0.45, room: 0.12, space: 0 }, bass: { volume: 0.77, low: 0.25, width: 0.15, squeeze: 0.4, room: 0.05, space: 0, echo: 0 }, chords: { volume: 0.7, low: -0.35, width: 0.95, space: 0.22, echo: 0.2 }, lead: { volume: 0.7, low: -0.25, echo: 0.35, space: 0.18 }, giant: { low: 0.15, high: 0.1, squeeze: 0.35, width: 0.4 }, beside: { volume: 0.72, low: -0.1, width: 0.5 } },
  { id: 'radio', name: 'TINY RADIO', tip: 'Like a small old radio in the kitchen: everything out of one little speaker', spread: 0, whole: { warmth: 0.8, glue: 0.6, roomSize: 0.1 },
    all: { low: -1, mid: 0.7, high: -0.8, drive: 0.55, squeeze: 0.6, width: 0, room: 0.12, space: 0, echo: 0 }, board: { width: 0 } },
  { id: 'hall', name: 'BIG HALL', tip: 'Far away in a huge stone hall', spread: 0.35, whole: { warmth: 0.25, glue: 0.3, roomSize: 0.95 },
    all: { space: 0.6, width: 0.9, room: 0.2 }, drums: { space: 0.32, room: 0.35, width: 0.5 }, bass: { space: 0.16, room: 0.15, width: 0.3 }, giant: { space: 0.4, room: 0.2, width: 0.6 }, board: { space: 0.4 } },
  { id: 'night', name: 'LATE NIGHT', tip: 'Quiet, dark and close, so nobody wakes up', spread: 0.3, whole: { warmth: 0.6, glue: 0.45, roomSize: 0.45 },
    all: { high: -0.5, squeeze: 0.3, space: 0.22, drive: '-0.1' }, drums: { volume: 0.62, high: -0.55, room: 0.3, space: 0.05 }, bass: { low: 0.1, high: -0.35, space: 0 } },
  { id: 'echoes', name: 'ECHO SPACE', tip: 'Long echoes that float behind the beat', spread: 0.45, whole: { warmth: 0.45, glue: 0.35, roomSize: 0.7, echoTime: 3, echoAgain: 0.72 },
    drums: { echo: 0.22, room: 0.25 }, bass: { echo: 0.08 }, chords: { echo: 0.5, space: 0.35, width: 0.9 }, lead: { echo: 0.7, space: 0.3, low: -0.2 }, giant: { echo: 0.35, space: 0.2 }, beside: { echo: 0.45, space: 0.3 } },
  { id: 'living', name: 'LIVING ROOM', tip: 'Friends playing around the couch: dry, wooden, close', spread: 0.5, whole: { warmth: 0.4, glue: 0.25, roomSize: 0.2 },
    all: { room: 0.65, space: 0, echo: 0, width: 0.3 }, bass: { room: 0.35, width: 0.175 }, board: { room: 0.35 } },
  { id: 'wide', name: 'WIDE OPEN', tip: 'Every piece in its own place from far left to far right', spread: 0.85, whole: { warmth: 0.2, glue: 0.2, roomSize: 0.6 },
    all: { width: 1, high: 0.15, space: 0.15 }, drums: { width: 0.7, space: 0.05 }, bass: { width: 0.35, space: 0 }, giant: { width: 0.7, space: 0.1 }, beside: { width: 0.8, space: 0.2 } },
  { id: 'punchy', name: 'LOUD AND PROUD', tip: 'Everything squeezed, dirty and right in your face', spread: 0.3, whole: { warmth: 0.55, glue: 0.9, roomSize: 0.3 },
    all: { squeeze: 0.7, drive: '+0.3', mid: 0.2, high: 0.2, room: 0.1, space: 0 }, drums: { drive: '+0.25', squeeze: 0.75, low: 0.2 }, bass: { low: 0.2, width: 0.2 } },
]);
export const mixOf = (id) => MIXES.find((m) => m.id === id) || null;

/** A starting mix as plain changes [{ who, id, value }], for the strips that stand there now. */
export function plan(mix, strips, whole) {
  const out = [], sides = strips.filter((s) => s.inMixes && !['drums', 'bass', 'giant', 'beside', 'board'].includes(s.role())), seen = {};
  for (const s of strips) {
    if (!s.inMixes) continue; const role = s.role(), nth = seen[role] = (seen[role] ?? -1) + 1, want = { ...(role === 'board' ? null : mix.all), ...mix[role] };
    for (const id of MIX_CONTROLS) {
      const k = s.controls.get(id); if (!k) continue; const start = s.start(id); let v = want[id] ?? start;
      if (typeof v === 'string') v = start + Number(v);
      if (id === 'pan') { const i = sides.indexOf(s); v = i >= 0 ? (sides.length === 1 ? 0 : (i % 2 ? 1 : -1) * mix.spread * (1 - 0.45 * Math.floor(i / 2) / Math.max(1, Math.ceil(sides.length / 2) - 1 || 1))) : nth ? (nth % 2 ? 1 : -1) * mix.spread * 0.4 : 0; }
      if (id === 'volume' && want.volume === undefined) v = 0.75;
      out.push({ who: s.id, id, value: Math.round(Math.max(k.min, Math.min(k.max, v)) * 1000) / 1000 });
    }
  }
  for (const id of MIX_WHOLE) out.push({ who: 'whole', id, value: mix.whole?.[id] ?? whole.start(id) });
  return out;
}
