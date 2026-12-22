// What a player can choose for the head of the robot. Only words and numbers here, no shapes: those are in face.js and hair.js.
// The first of every list is the usual robot. Lists may grow at the end, never in between: the places in them travel to friends.
export const CHOICES = {
  head: [['usual', 'Egg'], ['box', 'Box'], ['tv', 'Old TV'], ['dome', 'Diver']],
  eyes: [['pills', 'Tall'], ['round', 'Round'], ['sleepy', 'Sleepy'], ['bar', 'One bar'], ['cross', 'Crosses'], ['heart', 'Hearts']],
  mouth: [['dots', 'Dots'], ['smile', 'Smile'], ['wave', 'Wave'], ['grille', 'Grille'], ['cat', 'Cat'], ['none', 'None']],
  glow: [['warm', 'Warm'], ['ice', 'Ice'], ['mint', 'Mint'], ['blue', 'Blue'], ['violet', 'Violet'], ['pink', 'Pink'], ['red', 'Red']],
  ears: [['phones', 'Headphones'], ['none', 'None']],
  ant: [['one', 'One'], ['two', 'Two'], ['none', 'None']],
  hat: [['none', 'None'], ['cap', 'Cap'], ['beanie', 'Beanie']],
  hair: [['usual', 'Usual'], ['short', 'Short'], ['long', 'Long'], ['mohawk', 'Mohawk'], ['tail', 'Ponytail'], ['dreads', 'Dreads'], ['curly', 'Phone cords'], ['spikes', 'Spiky plugs'], ['bald', 'Bald']],
  dye: [['mix', 'Mix'], ['one', 'One colour'], ['two', 'Two colours']],
  c1: [['orange', 'Orange'], ['cream', 'Cream'], ['black', 'Black'], ['gold', 'Gold'], ['red', 'Red'], ['blue', 'Blue'], ['pink', 'Pink'], ['green', 'Green'], ['violet', 'Violet']],
};
CHOICES.c2 = CHOICES.c1;
export const PARTS = Object.keys(CHOICES), USUAL = Object.fromEntries(PARTS.map((k) => [k, CHOICES[k][0][0]]));
/** The light of the face: colour circle, strength of colour, brightness, power. Strong light turns white on the screen, so the coloured ones get less power. */
export const GLOW = { warm: [0.105, 0.95, 0.70, 3], ice: [0.56, 0.7, 0.86, 2.6], mint: [0.42, 0.95, 0.50, 1.5], blue: [0.56, 1, 0.52, 1.9], violet: [0.735, 1, 0.64, 1.9], pink: [0.90, 1, 0.62, 1.7], red: [0.005, 1, 0.50, 1.9] };
export const DYE = { orange: '#e2743a', cream: '#efe2c6', black: '#2b2a30', gold: '#d9a441', red: '#c9463a', blue: '#4f8fae', pink: '#e58aa6', green: '#7f9f52', violet: '#8465ac' };
/** Any value from anywhere, made safe: what is not known becomes the usual. */
export function clean(look) { const o = {}; for (const k of PARTS) o[k] = CHOICES[k].some(([id]) => id === look?.[k]) ? look[k] : USUAL[k]; return o; }
/** The whole look as a few letters, for friends and for saving: one letter for each part. '' is the usual robot. */
export function pack(look) { const s = PARTS.map((k) => String.fromCharCode(97 + Math.max(0, CHOICES[k].findIndex(([id]) => id === look?.[k])))).join(''); return /^a*$/.test(s) ? '' : s; }
export function unpack(s) { const o = {}; if (typeof s === 'string') PARTS.forEach((k, i) => { o[k] = CHOICES[k][s.charCodeAt(i) - 97]?.[0]; }); return clean(o); }
