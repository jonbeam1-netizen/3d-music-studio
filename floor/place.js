// Where the floor of lights lies and how its tiles are counted. Tile 0 is front left (seen from the south), then
// along to the right, row after row to the back: the same numbers as in sound/gear/roomGear.js.
import { clamp, smooth } from '../core/util.js';

export const PLACE = { x: 7.50, z: -0.50, rot: 0, name: 'Floor of lights' };
export const ACROSS = 8, DEEP = 6, TILES = ACROSS * DEEP, W = 0.520, D = 0.465; // metres: one tile
export const HX = W * ACROSS / 2, HZ = D * DEEP / 2, RIM = 0.075, TOP = 0.045; // half of the glass; the wooden rim around it; its height
/** The stand with the knobs: beside the floor, its player looks over it to the west. */
export const STAND = { x: 2.52, z: -0.40, rot: Math.PI / 2 };
/** Local place (from the middle) -> tile, or -1. near: metres outside that still count. */
export function tileAt(x, z, near = 0) {
  if (Math.abs(x) > HX + near || Math.abs(z) > HZ + near) return -1;
  return clamp(Math.floor((HZ - z) / D), 0, DEEP - 1) * ACROSS + clamp(Math.floor((x + HX) / W), 0, ACROSS - 1);
}
/** Middle of a tile, local. */
export const middle = (t) => [-HX + (t % ACROSS + 0.5) * W, HZ - (Math.floor(t / ACROSS) + 0.5) * D];
/** How high the floor stands here above the wood, local place. */
export const rise = (x, z) => TOP * smooth(-0.022, 0.022, Math.min(HX + RIM - Math.abs(x), HZ + RIM - Math.abs(z)));
