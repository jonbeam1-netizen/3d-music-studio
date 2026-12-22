// The light in the room: evening moods, lamps and string lights on or off, the colour of the neon.
import * as T from '../lib/three.module.min.js';
import { setSunset } from './life.js';

// lamps, strings: how bright; moon: light from the windows and its colour; air: the soft light everywhere; view: tint of the sky outside
export const MOODS = [
  { id: 'evening', name: 'Cozy evening', lamps: 1, strings: 1, moon: 1, moonC: '#7ea2ff', air: 0.95, airC: '#ffe0bd', airD: '#8a6a52', view: [0.95, 1.0, 1.15], env: 0.6, c: ['#f0a85c', '#7a4326'] },
  { id: 'golden', name: 'Golden hour', lamps: 0.62, strings: 0.8, moon: 5.5, moonC: '#ff8a3c', air: 2.1, airC: '#ffc88c', airD: '#b0744a', view: [1, 1, 1], sun: 1, env: 0.95, c: ['#ffcf7a', '#d9743a'] },
  { id: 'night', name: 'Late night', lamps: 0.40, strings: 1.35, moon: 1.8, moonC: '#6f92ff', air: 0.62, airC: '#c6cdf2', airD: '#5a5470', view: [0.75, 0.85, 1.25], env: 0.42, c: ['#4a5f9e', '#1c2342'] },
  { id: 'session', name: 'Bright session', lamps: 1.30, strings: 1, moon: 0.8, moonC: '#9db7ff', air: 1.75, airC: '#fff0dc', airD: '#a08a74', view: [1.0, 1.05, 1.15], env: 0.85, c: ['#fff0c8', '#c99a5e'] },
];
export const NEONS = [['Pink', '#ff5f8e'], ['Blue', '#3f8dff'], ['Mint', '#3fe0a4'], ['Amber', '#ff9a3c'], ['Violet', '#a56bff'], ['Off', '#000000']];

/** want: { mood, lamps, strings, neon }. Returns true if the light really changed. */
export function setMood(room, scene, want) {
  const m = MOODS.find((q) => q.id === want.mood) || MOODS[0], key = [m.id, want.lamps, want.strings, want.neon].join(); if (room.moodKey === key) return false; room.moodKey = key;
  const neon = new T.Color(want.neon), on = neon.r + neon.g + neon.b > 0.05, lamps = want.lamps ? m.lamps : 0, strings = want.strings ? m.strings : 0;
  for (const l of [...room.lamps, ...(room.lower?.lamps || [])]) {
    const d = l.userData; if (d.of || d.kind === 'dark') continue; d.base ??= l.intensity;
    if (d.kind === 'moon') { l.intensity = d.base * m.moon * (want.lamps ? 1 : 1.25); l.color.set(m.moonC); }
    else if (d.kind === 'neon') { l.intensity = on ? d.base * (d.k = 1) : 0; if (on) l.color.copy(neon); }
    else l.intensity = d.base * (d.kind === 'string' ? strings : lamps);
  }
  const M = room.materials, lift = (k) => 0.03 + 0.97 * Math.min(1.15, k); // a lamp that is off still shows its shade
  M.shade.color.setScalar(lamps ? lift(0.35 + 0.65 * lamps) : 0.10); M.bulb.color.setScalar(lamps ? 0.4 + 0.6 * lamps : 0.03); M.strings.color.setScalar(strings ? 0.4 + 0.6 * strings : 0.03);
  const top = Math.max(neon.r, neon.g, neon.b, 0.01); M.neon.color.copy(neon).multiplyScalar(on ? 3.6 / top * 0.92 : 0).addScalar(on ? 0.12 : 0.05);
  room.haze.opacity = 0.13 * Math.min(1.1, lamps); room.dust.amount.value = 0.25 + 0.75 * Math.min(1.2, lamps);
  room.airWant = m.air; room.air.color.set(m.airC); room.air.groundColor.set(m.airD); room.city.color.setRGB(...m.view); setSunset(m.sun || 0); room.envWant = m.env * (lamps || strings ? 1 : 0.55); room.envLevel = room.envWant / 0.6; airOf(room, scene, 0); room.lower?.lit();
  return true;
}
/** The soft light everywhere is dimmer in the basement, and has nothing of the daylight. deep: 0 upstairs .. 1 downstairs */
export function airOf(room, scene, deep) { const g = (a, b) => a + (b - a) * deep; const k = 0.30 + 0.70 * room.below.bright; room.air.intensity = g(room.airWant, 1.15 * k); scene.environmentIntensity = g(room.envWant, 0.5 * k); }
