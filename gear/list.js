// All the gear there is, in the order you flip through it. A new piece = one new file + one line here.
const FILES = [
  'drumbox',
  'acidbox',
  'fatsynth',
  'glowsynth',
  'punchbox',
  'chordsynth',
  'glasskeys',
  'tinycalc',
  'homekeys',
  'handwave',
  'hexpads',
  'padsampler',
  'tapekeys',
  'wavedraw',
  'ribbonbrass',
  'musicbox',
  'talkbox',
];
export const GEAR = await Promise.all(FILES.map((f) => import(`./${f}.js`)));
export const gearById = (id) => GEAR.find((g) => g.info.id === id);
