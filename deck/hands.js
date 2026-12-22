// The two hands and the head of whoever plays the DJ deck. Which hand goes to a button is worked out like at every machine
// (gear/hands.js); here is what only a DJ does: a hand that lies on the turning record, and a head that nods along.
import { Hands } from '../gear/hands.js';
import { clamp } from '../core/util.js';
import { PLATE, PZ, TOP } from './booth.js';

const REST = { L: [-0.300, TOP + 0.030, PZ + 0.285], R: [0.300, TOP + 0.030, PZ + 0.285] }, FROM = [1.80, 1.34], FAN = 0.85; // where a hand likes to lie on its record (angle from the right, towards the player), and how far it goes along
export class DeckHands {
  constructor(stand) { this.hands = new Hands(REST, { shoulders: [stand.x - 0.165, stand.x + 0.165], range: [-0.62, 0.62], look: [0, TOP + 0.10, -0.10] }); this.on = [null, null]; this.nod = 0; }
  /** To a control: p is its place in the axes of the booth. push: a button; else a hand that stays at a knob or a fader, a little in front of it so that it can be read. */
  reach(p, push, stay = 0.9) { if (push) this.hands.poke(p, stay); else { this.hands.near([p[0], p[1] + 0.010, p[2] + 0.034]); this.hands.eyes = [...p]; } }
  /** touched: a hand lies on record s; at: where the mouse has it (x, z from the middle of the plate) or null; angle: of the record */
  record(s, touched, angle, at) {
    if (!touched) { this.on[s] = null; return; } const h = s ? this.hands.R : this.hands.L; let o = this.on[s];
    if (!o) { const a = at ? Math.atan2(at[1], at[0]) : FROM[s]; o = this.on[s] = { a, r: at ? clamp(Math.hypot(at[0], at[1]), 0.062, 0.128) : 0.116, from: angle, back: 0 }; }
    let a = o.a + angle - o.from - o.back; const mid = FROM[s], off = Math.atan2(Math.sin(a - mid), Math.cos(a - mid)); a = mid + (Math.abs(off) > FAN ? FAN * Math.sign(off) * Math.max(-1, 1 - (Math.abs(off) - FAN) / (Math.PI - FAN) * 2) : off); // turned further than the arm likes: the hand slides back over the record
    h.notes.clear(); h.goal = [(s ? 1 : -1) * PLATE.x + Math.cos(a) * o.r, TOP + PLATE.y + 0.002, PZ + PLATE.z + Math.sin(a) * o.r]; h.finger = 1; h.tap = Math.max(h.tap, 0.5); h.busy = 0.35; this.hands.quiet = 0; this.hands.eyes = [...h.goal];
  }
  /** beat: of the side one hears, or null while nothing plays */
  update(dt, beat) {
    const r = this.hands.update(dt), pulse = beat === null ? 0 : Math.pow(0.5 + 0.5 * Math.cos(beat * 2 * Math.PI), 1.4), sway = beat === null ? 0 : Math.sin(beat * Math.PI) * 0.03; this.nod += ((beat === null ? 0 : 1) - this.nod) * Math.min(1, dt * 3);
    return { L: r.L, R: r.R, look: [r.look[0] * 0.8 + sway * this.nod, r.look[1] + 0.22 + (0.05 - 0.22 * pulse) * this.nod, r.look[2] - 0.52] };
  }
}
