// The balls on the table, for everybody at once. What travels is small: how the balls lay, and one shot. Every PC works out the
// same roll from it (pool/physics.js), and whoever shot says at the end where all lie, in case one PC should ever differ.
// No picture and no sound in here. Fields and messages: tables/shared.js.
import { Shared } from '../tables/shared.js';
import { GEO, MAX, Play, R, TICK, clean, pack, rack, unpack } from './rules.js';

const LATE = 70; // seconds: a shot that long ago is over
const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
const cleanPlay = (p) => { const b = clean(p?.b), s = p?.s; if (!b || !Number.isFinite(p.t)) return undefined; if (s === null) return { t: p.t, b, s }; if (!Array.isArray(s) || s.length !== 3 || !num(s[0], -1, 1) || !num(s[1], -1, 1) || !num(s[2], 0, MAX) || Math.abs(Math.hypot(s[0], s[1]) - 1) > 0.01) return undefined; return { t: p.t, b, s: s.slice() }; };
const cleanRest = (r) => { const b = clean(r?.b); return b && Number.isFinite(r.t) ? { t: r.t, b } : undefined; };
/** hand: a = the way the cue points, p = how far it is pulled back, m = 0 aims, 1 stands and watches, 2 walks */
const cleanHand = (h) => (num(h.a, -7, 7) && num(h.p, 0, 1) && [0, 1, 2].includes(h.m) ? { a: h.a, p: h.p, m: h.m } : null);
/** Where a ball lies in the net of its pocket, by the how manieth it is. */
const NEST = [[-0.026, -0.118, 0.012], [0.027, -0.112, -0.01], [0.004, -0.078, 0.024], [-0.012, -0.066, -0.026]], FALL = 0.30;

export class PoolGame {
  constructor() {
    this.state = new Shared({ play: { v: null, clean: cleanPlay }, rest: { v: null, clean: cleanRest } }, { cleanHand }); this.state.onChange = () => this.take();
    /** What is heard and seen: (event, seconds ago) */ this.onHit = null; /** how often a PC had to be put right */ this.healed = 0; this.key = ''; this.fall = new Map(); this.version = 0; this.show(rack(1), 0);
  }
  show(balls, t0) { this.play = new Play(balls); this.t0 = t0; this.shot = null; this.truth = null; this.said = 0; this.was = this.places(); this.mix = 1; this.fall.clear(); this.version++; }
  places() { return this.play.balls.map((b) => [b.x, b.y, b.z, b.qx, b.qy, b.qz, b.qw]); }
  /** The shared fields changed. */
  take() {
    const p = this.state.get('play'), r = this.state.get('rest'), f = this.state.f.get('play'), key = p ? [p.t, f.n, f.w].join('|') : ''; if (key !== this.key) { this.key = key; this.by = f.w; if (!p) this.show(rack(1), 0); else { this.show(unpack(p.b), p.t); this.shot = p.s; } }
    if (p && r?.t === p.t) { this.truth = r.b; if ((this.state.now() - p.t) / 1000 > 12 && (this.shot || !this.play.rest)) this.heal(); }
  }
  /** Nothing rolls and nobody has just shot. */
  get still() { return !this.shot && this.play.rest; }
  get cue() { return this.play.balls[0]; }
  /** wait: ms until the tip meets the ball */
  shoot(dx, dz, speed, wait = 90) { if (!this.still) return false; const l = Math.hypot(dx, dz) || 1; this.state.set({ play: { t: Math.round(this.state.now() + wait), b: pack(this.play.balls), s: [dx / l, dz / l, Math.min(MAX, speed)] } }); return true; }
  rack() { this.state.set({ play: { t: Math.round(this.state.now()), b: pack(rack(1 + Math.floor(Math.random() * 1e9))), s: null } }); }
  heal() { const end = this.truth; this.show(unpack(end), this.t0); this.truth = null; }
  data() { if (this.shot) return { b: this.state.get('play').b }; let p = this.play; if (!p.rest) { p = new Play(structuredClone(p.balls)); p.rest = false; p.finish(); } return { b: pack(p.balls) }; }
  load(d) { const b = clean(d?.b); this.state.set({ play: { t: Math.round(this.state.now()), b: b || pack(rack(1)), s: null } }); }
  /** Up to now. Returns true while something moves. */
  update() {
    const p = this.play; if (!this.shot && p.rest && !this.fall.size) { if (this.mix !== 1) { this.mix = 1; this.version++; } return false; }
    const now = this.state.now(), want = (now - this.t0) / 1000; if (this.shot && want >= 0) { const [x, z, v] = this.shot; this.shot = null; this.was = this.places(); p.shoot(x, z, v); this.tell(want); }
    if (!p.rest) {
      if (want > LATE) p.finish(); for (let n = 0; n < 900 && !p.rest && p.time + TICK <= want; n++) { this.was = this.places(); p.step(); this.tell(want - p.time); }
      this.mix = Math.max(0, Math.min(1, (want - p.time) / TICK)); if (p.rest) this.ended();
    }
    for (const [id, f] of this.fall) if (now - f.t > FALL * 1000 + 60) this.fall.delete(id); this.version++; return true;
  }
  ended() {
    this.was = this.places(); this.mix = 1; const p = this.state.get('play'), mine = this.by === this.state.me, end = pack(this.play.balls);
    if (mine && p) this.state.set({ rest: { t: p.t, b: end } }); else if (this.truth && JSON.stringify(this.truth) !== JSON.stringify(end)) { this.healed++; this.heal(); } this.onEnd?.();
  }
  tell(ago) { const { events } = this.play; for (; this.said < events.length; this.said++) { const e = events[this.said]; if (e.type === 'pocket') this.fall.set(e.ball, { t: this.state.now() - ago * 1000, x: e.x, y: e.y, z: e.z }); if (ago < 0.25) this.onHit?.(e, ago); } }
  /** Where ball i is in the picture: into out { x, y, z, qx, qy, qz, qw, shown } */
  at(i, out) {
    const b = this.play.balls[i], w = this.was[i], k = this.mix, m = (a, c) => a + (c - a) * k; if (b.where === 'off') { out.shown = false; return out; } out.shown = true;
    if (b.where === 'potted') {
      const s = NEST[b.nth] || null, pk = GEO.pockets[b.pocket], f = this.fall.get(i), u = f ? Math.max(0, Math.min(1, (this.state.now() - f.t) / 1000 / FALL)) : 1; if (!s && u >= 1) { out.shown = false; return out; } const end = s || [0, -0.15, 0], e = 1 - (1 - u) * (1 - u);
      out.x = f ? f.x + (pk.x + end[0] - f.x) * e : pk.x + end[0]; out.z = f ? f.z + (pk.z + end[2] - f.z) * e : pk.z + end[2]; out.y = f ? f.y + (end[1] - f.y) * u * u : end[1]; out.qx = b.qx; out.qy = b.qy; out.qz = b.qz; out.qw = b.qw; return out;
    }
    out.x = m(w[0], b.x); out.y = m(w[1], b.y); out.z = m(w[2], b.z); const s = w[3] * b.qx + w[4] * b.qy + w[5] * b.qz + w[6] * b.qw < 0 ? -1 : 1; let x = m(w[3], s * b.qx), y = m(w[4], s * b.qy), z = m(w[5], s * b.qz), q = m(w[6], s * b.qw); const l = Math.hypot(x, y, z, q) || 1; out.qx = x / l; out.qy = y / l; out.qz = z / l; out.qw = q / l; return out;
  }
}
export { GEO, R };
