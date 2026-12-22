// What the tables for four are made of, both of them: control plates, their words, small knobs, the telescope stick of a robot.
import * as T from '../lib/three.module.min.js';
import { Batch, lathe } from '../core/geo.js';
import { canvas, toTex } from '../core/textures.js';

/** The outline of a control plate: straight towards the middle, round towards the player. */
export function plateShape(PLATE) {
  const s = new T.Shape(), { z0, r, side } = PLATE, a = z0 - side; let first = true; const go = (x, z) => { if (first) s.moveTo(x, -z); else s.lineTo(x, -z); first = false; };
  // where the side line x = z - side meets the arc
  const zz = (side + Math.sqrt(2 * r * r - side * side)) / 2, xx = zz - side, end = Math.atan2(xx, zz); go(-a, z0); go(a, z0); for (let i = 0; i <= 24; i++) { const g = end - 2 * end * i / 24; go(Math.sin(g) * r, Math.cos(g) * r); } s.closePath(); return s;
}
export const plateGeo = (PLATE) => new T.PlaneGeometry(PLATE.w, PLATE.d).rotateX(-Math.PI / 2).translate(0, 0, PLATE.z);
/** Words that change are drawn over it; the same for all four seats. */
export class Words {
  constructor(PLATE, K) { this.plate = PLATE; this.K = K; this.c = canvas(Math.round(PLATE.w * K), Math.round(PLATE.d * K)); this.t = toTex(this.c, { repeat: false }); this.was = ''; }
  show(list) { // [{ x, z, w, d, text, color }]
    const key = JSON.stringify(list); if (key === this.was) return; this.was = key; const K = this.K, x = this.c.getContext('2d'); const PLATE = this.plate; x.clearRect(0, 0, this.c.width, this.c.height); x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const s of list) { let h = s.d * 0.62 * K; do { x.font = `700 ${h}px "Trebuchet MS","Segoe UI",sans-serif`; h *= 0.96; } while (x.measureText(s.text).width > s.w * K * 0.93); x.fillStyle = s.color; x.fillText(s.text, (s.x + PLATE.w / 2) * K, (s.z - PLATE.z + PLATE.d / 2) * K + h * 0.06); } this.t.needsUpdate = true;
  }
}

/** Knobs in gear/parts.js are made for looking at from close by; here are 64 of them, so they are simpler. */
export function knob() {
  const B = new Batch(), r = 0.0142, h = 0.0165; B.add('a', lathe([[r, 0], [r, h * 0.16], [r * 0.86, h * 0.26], [r * 0.80, h * 0.92], [r * 0.74, h]], 16), { c: '#1c1418' }); B.add('a', new T.CircleGeometry(r * 0.76, 16).rotateX(-Math.PI / 2), { p: [0, h, 0], c: '#ffffff' });
  B.add('a', new T.BoxGeometry(0.0026, 0.0012, r * 0.95), { p: [0, h + 0.0002, -r * 0.42], c: '#1b1412' }); B.add('a', new T.BoxGeometry(0.0026, h * 0.5, 0.0022), { p: [0, h * 0.60, -r * 0.84], c: '#ffffff' }); const g = new T.Group(); B.build({ a: new T.MeshStandardMaterial() }, g, {}); return g.children[0].geometry;
}
/** The stick, in three parts: what the hand holds, a rod of length 1 that is stretched, the head of the bowl stick. */
export const stickParts = () => ({
  grip: lathe([[0, -0.052], [0.0090, -0.050], [0.0108, -0.040], [0.0100, 0.030], [0.0118, 0.060], [0.0092, 0.070], [0.0092, 0.078], [0, 0.078]], 16), rod: new T.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0),
  head: lathe([[0, -0.036], [0.0085, -0.034], [0.0125, -0.026], [0.0135, 0], [0.0125, 0.026], [0.0085, 0.034], [0, 0.036]], 18),
});
const UP = new T.Vector3(0, 1, 0), D = new T.Vector3(), Q = new T.Quaternion(), M = new T.Matrix4(), P = new T.Vector3(), S = new T.Vector3();
/** Lays stick i of { grip, rod (two for each), head } from the hand to its head; the rod pulls out like a telescope. */
export function layStick({ grip, rod, head }, i, from, to, short = 0.030) {
  D.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]); const l = D.length(); Q.setFromUnitVectors(UP, D.multiplyScalar(1 / l)); const at = (m, n, d, r, len) => { m.mesh.setMatrixAt(n, M.compose(P.set(from[0] + D.x * d, from[1] + D.y * d, from[2] + D.z * d), Q, S.set(r, len, r))); m.mesh.instanceMatrix.needsUpdate = true; };
  at(grip, i, 0, 1, 1); const a = 0.072, b = l - short, mid = a + Math.min((b - a) * 0.5, 0.16); at(rod, i * 2, a, 0.0052, Math.max(0.001, mid - a)); at(rod, i * 2 + 1, mid, 0.0038, Math.max(0.001, b - mid)); at(head, i, l, 1, 1);
}
/** The view leans towards the plate while the mouse rests there. What the mouse pointed at then stays pointed at until the
 *  hand really moves, so a click never lands beside what one saw. e: { x, y } on the screen; lean: how far the view has leant. */
export class Rest {
  constructor() { this.at = null; this.f = null; this.lean = 0; }
  over(e, f, lean, keeps) { if (e.x === undefined) return f; const moved = !this.at || Math.abs(e.x - this.at[0]) + Math.abs(e.y - this.at[1]) > 0.004; if (!moved && this.f && keeps(this.f) && Math.abs(lean - this.lean) > 0.01) return this.f; this.at = [e.x, e.y]; this.f = f; this.lean = lean; return f; }
}
