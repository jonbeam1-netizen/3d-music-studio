// Where everything of the drum set is, in metres, in its own axes: +z = the front, towards the room; the player sits behind it
// at -z and looks to +z, so +x is on the player's LEFT. The look is that of the red kit that always stood in the amp den.
export const SPOT = { x: 11.15, z: -3.35, rot: -0.75 }, STAND = [0, -0.62], STOOL = { z: -0.875, h: 0.500, r: 0.165 }, WINE = '#7d2f2b';
/** drums: c = middle of the shell, r, d = how deep, lean = towards the player. note names as in sound/gear/roomGear.js */
export const DRUMS = {
  snare: { c: [0.245, 0.580, -0.350], r: 0.175, d: 0.130, lean: 0.06 },
  smallTom: { c: [0.172, 0.755, 0.055], r: 0.150, d: 0.190, lean: 0.36, side: 0.10 },
  bigTom: { c: [-0.186, 0.748, 0.055], r: 0.165, d: 0.215, lean: 0.36, side: -0.10 },
  floorTom: { c: [-0.500, 0.400, -0.300], r: 0.200, d: 0.360, lean: 0.05 },
};
export const KICK = { c: [0, 0.300, 0.030], r: 0.280, d: 0.400 };
/** p = where it hangs on its stand, lean = towards the player, side = towards the middle, w = how fast it swings (turns a second) */
export const CYMBALS = {
  hat: { p: [0.610, 0.850, -0.150], r: 0.180, lean: 0, side: 0, w: 3.4, give: 0.10 },
  crash: { p: [0.455, 1.235, 0.235], r: 0.230, lean: 0.30, side: 0.10, w: 1.05, give: 1 },
  ride: { p: [-0.690, 1.080, 0.110], r: 0.262, lean: 0.30, side: -0.20, w: 0.85, give: 0.55 },
};
export const IDS = ['kick', 'snare', 'smallTom', 'bigTom', 'floorTom', 'hat', 'crash', 'ride'];
/** The foot pedals: heel and toe of the board. */
export const PEDALS = { kick: { heel: [-0.040, 0.022, -0.545], toe: [-0.012, 0.030, -0.250] }, hat: { heel: [0.490, 0.022, -0.505], toe: [0.597, 0.030, -0.232] } };
/** Which key is which piece. Left hand A S D F with E above, right hand H J K with I above, thumbs on Space. */
export const KEYS = { KeyS: 'hat', KeyD: 'snare', KeyH: 'snare', KeyF: 'smallTom', KeyJ: 'bigTom', KeyK: 'floorTom', KeyE: 'crash', KeyI: 'ride', Space: 'kick' }, FOOT = 'KeyA';
/** Middle and up direction of what is hit, at rest. */
export const top = (id) => {
  if (id === 'kick') return { p: [0, KICK.c[1], KICK.c[2] - KICK.d / 2], n: [0, 0, -1], r: KICK.r };
  const q = DRUMS[id] || CYMBALS[id], n = up(q), h = q.d ? q.d / 2 + 0.002 : id === 'hat' ? 0.016 : 0.004, c = q.c || q.p; return { p: c.map((v, i) => v + n[i] * h), n, r: q.r };
};
/** The direction "up" of a leaning drum: back towards the player and a little to the middle. */
export const up = ({ lean = 0, side = 0 }) => { const n = [-Math.sin(side), Math.cos(side) * Math.cos(lean), -Math.sin(lean)], l = Math.hypot(...n); return n.map((v) => v / l); };
