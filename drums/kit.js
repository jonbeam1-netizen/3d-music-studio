// The drum set in motion: heads that give, cymbals that swing, two pedals, the hi-hat that opens and shuts, the keys on the drums.
import * as T from '../lib/three.module.min.js';
import { Many, once, words } from '../gear/parts.js';
import { lathe, rbox } from '../core/geo.js';
import { TAU, clamp, damp, smooth } from '../core/util.js';
import { CYMBALS, DRUMS, FOOT, KEYS, KICK, PEDALS, top, up } from './plan.js';
import { AXLE, moving, standing } from './shapes.js';

const UP = new T.Vector3(0, 1, 0), M = new T.Matrix4(), M2 = new T.Matrix4(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), N = new T.Vector3(), FLIP = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI);
const HALF = new T.Quaternion().setFromAxisAngle(UP, Math.PI), HEADS = ['snare', 'smallTom', 'bigTom', 'floorTom', 'kick'], PLATES = ['hat', 'crash', 'ride'], SHUT = 0.0200, OPEN = 0.026, BOARD = { up: -0.27, down: -0.07 }, REACH = 0.86;
/** Letters lie where a stick seldom lands: [piece, words, how far from the middle, turned to which side (0 = away from the player)] */
const TAGS = [['snare', 'D  H', 0.60, 0.25], ['smallTom', 'F', 0.62, 0], ['bigTom', 'J', 0.62, 0], ['floorTom', 'K', 0.60, 0], ['hat', 'S', 0.62, 0.3], ['crash', 'E', 0.50, 0], ['ride', 'I', 0.60, 0]];

export class Kit {
  constructor(materials) {
    const g = this.group = new T.Group(); g.name = 'drum set'; standing(materials, g); this.m = moving(materials, g);
    this.heads = HEADS.map((id) => ({ id, ...top(id), a: 0, v: 0, w: TAU * (id === 'kick' ? 9 : 13), dirty: true })); this.plates = PLATES.map((id) => ({ id, ...CYMBALS[id], n: up(CYMBALS[id]), x: 0, z: 0, vx: 0, vz: 0, hum: 0, q: new T.Quaternion(), m: new T.Matrix4() }));
    this.by = Object.fromEntries([...this.heads, ...this.plates].map((q) => [q.id, q])); this.open = 0; this.wide = 0; this.kick = 0; this.foot = 0; this.beat = 0; this.held = false; this.time = 0; this.shown = 0; this.wake = 1; this.lit = {};
    const sheet = once('drumKeys', () => words(['S', 'F', 'J', 'K', 'E', 'I', 'A', 'D  H', 'SPACE'], { w: 192, h: 96, size: 74, cols: 3, weight: 800 }));
    const round = once('drumTag', () => lathe([[0.0385, 0], [0.0390, 0.0014], [0.0370, 0.0028], [0.0360, 0.0028], [0.0002, 0.0028], [0.0001, 0.0028]], 32)), wide = once('drumTagWide', () => rbox(0.138, 0.0056, 0.068, 0.0026, 2));
    this.tags = new Many(g, round, 7, { labels: { map: sheet.map, rect: [0, 0, 0.110, 0.055] }, cast: false, roughness: 0.9 }); this.wideTags = new Many(g, wide, 2, { labels: { map: sheet.map, rect: [0, 0, 0.124, 0.062] }, cast: false, roughness: 0.9 });
    ['F', 'J', 'K', 'S', 'E', 'I', 'A'].forEach((w, i) => this.tags.color(i, '#241d22').cell(i, sheet.cell(w), '#ffe7b8')); ['D  H', 'SPACE'].forEach((w, i) => this.wideTags.color(i, '#241d22').cell(i, sheet.cell(w), '#ffe7b8')); this.tags.mesh.visible = this.wideTags.mesh.visible = false;
    this.pose(0); for (const m of [this.m.heads, this.m.dishes]) { m.computeBoundingSphere(); m.boundingSphere.radius += 0.15; }
  }
  /** Where a stick lands: where 0 the middle .. 1 the rim, turned by a from "towards the player" (to his left above 0). -> { p, n } */
  spot(id, where, a = 0) {
    const t = top(id), n = N.fromArray(t.n), plate = !!CYMBALS[id], r = t.r * where * (plate ? 0.985 : 0.94); P.set(Math.sin(a), 0, -Math.cos(a)); P.addScaledVector(n, -P.dot(n)).normalize(); const drop = plate ? -0.052 * t.r * where * where + (where < 0.24 ? 0.06 * t.r : 0) + (id === 'hat' ? 0.012 + this.wide * OPEN : 0) : 0.004;
    return { p: [0, 1, 2].map((i) => t.p[i] + P.getComponent(i) * r + t.n[i] * drop), n: t.n };
  }
  /** What the ray meets first: { id, where, a } or null. The two pedals and the shell of the bass drum count as well. */
  under(ray) {
    let best = null, far = Infinity; const o = ray.origin, d = ray.direction;
    for (const id of [...HEADS.slice(0, 4), ...PLATES]) { const t = top(id), n = N.fromArray(t.n), k = d.dot(n); if (Math.abs(k) < 1e-4) continue; P.fromArray(t.p); if (id === 'hat') P.y += 0.012; const u = S.copy(P).sub(o).dot(n) / k; if (u < 0 || u > far) continue; S.copy(o).addScaledVector(d, u).sub(P); const r = S.length() / t.r; if (r > 1.06) continue; const back = Q2.setFromUnitVectors(N, UP); S.applyQuaternion(back); far = u; best = { id, where: Math.min(1, r), a: Math.atan2(S.x, -S.z) }; }
    const box = (x0, y0, z0, x1, y1, z1, id) => { M2.identity(); const b = new T.Box3(new T.Vector3(x0, y0, z0), new T.Vector3(x1, y1, z1)), h = ray.intersectBox(b, S); if (h) { const u = h.distanceTo(o); if (u < far) { far = u; best = { id, where: 0.1, a: 0 }; } } }; const K = KICK;
    box(-K.r, 0, K.c[2] - K.d / 2 - 0.02, K.r, 0.60, K.c[2] + K.d / 2 + 0.02, 'kick'); for (const [id, p] of [['kick', PEDALS.kick], ['foot', PEDALS.hat]]) box(Math.min(p.heel[0], p.toe[0]) - 0.055, 0, p.heel[2] - 0.05, Math.max(p.heel[0], p.toe[0]) + 0.055, 0.12, p.toe[2] + 0.03, id); return best;
  }
  /** Something was hit. s 0..1; the swing goes on from where it is. */
  strike(id, s, where = 0.3, a = 0) {
    this.wake = 2.5; this.lit[id] = 1; const h = this.by[id]; if (id === 'kick') { this.beat = 1; } if (!h) return;
    if (h.w && h.v !== undefined) { h.v -= h.w * (0.004 + 0.008 * s) * (id === 'kick' ? 0.8 : 1); if (id !== 'kick') for (const o of this.heads) if (o !== h && o.id !== 'kick') o.v -= o.w * 0.0006 * s; return; }
    const k = h.w * TAU * 0.34 * h.give * (0.25 + 0.75 * s) * (0.25 + 0.75 * where), dx = Math.sin(a), dz = -Math.cos(a), v = Math.hypot(h.vx + dx * k, h.vz + dz * k), most = h.w * TAU * 0.40 * h.give, q = v > most ? most / v : 1; h.vx = (h.vx + dx * k) * q; h.vz = (h.vz + dz * k) * q; h.hum = Math.min(1, h.hum + s);
  }
  /** A hand stops everything that swings. */
  still() { for (const p of this.plates) { p.vx *= 0.1; p.vz *= 0.1; p.hum = 0; p.calm = 0.5; } this.wake = 2; }
  pose(dt) {
    const t = this.time, { kickBoard, hatBoard, beater, clutch, heads, dishes } = this.m;
    this.heads.forEach((h, i) => { Q.setFromUnitVectors(UP, N.fromArray(h.n)); heads.setMatrixAt(i, M.compose(P.fromArray(h.p).addScaledVector(N, -0.004), Q, S.set(h.r * 0.995, Math.max(0.0012, 0.0075 + h.a), h.r * 0.995))); }); heads.instanceMatrix.needsUpdate = true;
    let k = 0; for (const p of this.plates) {
      const shake = p.hum * 0.004 * Math.sin(t * 88 + p.r * 40); Q.setFromUnitVectors(UP, N.fromArray(p.n)); N.set(p.x + shake, 1, p.z).normalize(); Q2.setFromUnitVectors(UP, N); p.q.copy(Q).multiply(Q2); P.fromArray(p.p);
      if (p.id === 'hat') { dishes.setMatrixAt(k++, M.compose(P, FLIP, S.set(p.r, p.r, p.r))); P.y += SHUT + this.wide * OPEN; } dishes.setMatrixAt(k++, p.m.compose(P, p.q, S.set(p.r, p.r, p.r)));
    } dishes.instanceMatrix.needsUpdate = true;
    const place = (b, p, u) => { b.position.fromArray(p.heel); b.rotation.set(BOARD.up + (BOARD.down - BOARD.up) * u, Math.atan2(p.toe[0] - p.heel[0], p.toe[2] - p.heel[2]), 0, 'YXZ'); }; place(kickBoard, PEDALS.kick, this.kick); place(hatBoard, PEDALS.hat, 1 - this.wide); clutch.position.set(CYMBALS.hat.p[0], CYMBALS.hat.p[1] + SHUT + this.wide * OPEN, CYMBALS.hat.p[2]); beater.position.fromArray(AXLE); beater.rotation.x = -0.72 + 1.06 * this.kick;
    if (this.tags.mesh.visible) this.letters();
  }
  letters() {
    const s = smooth(0, 1, this.shown); let i = 0; const put = (many, at, p, q, k = 1, id = '') => { const on = 1 + 0.18 * (this.lit[id] || 0); many.mesh.setMatrixAt(at, M.compose(p, q.multiply(HALF), S.setScalar(Math.max(1e-4, s * k * on)))); many.mesh.instanceMatrix.needsUpdate = true; many.glow(at, 0.12 + 1.3 * (this.lit[id] || 0)); };
    for (const [id, , far, a] of TAGS) {
      const t = this.by[id], plate = CYMBALS[id]; if (plate) { const y = -0.052 * far * far + 0.014; P.set(-Math.sin(a) * far, y, Math.cos(a) * far).applyMatrix4(t.m); Q2.copy(t.q); } else { Q2.setFromUnitVectors(UP, N.fromArray(t.n)); P.set(Math.sin(a) * far * t.r, 0.0075, Math.cos(a) * far * t.r).applyQuaternion(Q2).add(S.fromArray(t.p)); }
      if (id === 'snare') put(this.wideTags, 0, P, Q2, 1, id); else put(this.tags, i++, P, Q2, id === 'smallTom' || id === 'bigTom' ? 0.95 : 1.05, id);
    }
    // the bass drum shows its key on top of the shell, the pedal of the hi-hat on its board
    Q2.setFromAxisAngle(N.set(1, 0, 0), -0.55); put(this.wideTags, 1, P.set(-0.15, KICK.c[1] + 0.262, KICK.c[2] - 0.165), Q2, 1, 'kick'); Q2.setFromAxisAngle(N.set(1, 0, 0), -0.25); put(this.tags, 6, P.set(PEDALS.hat.heel[0] + 0.135, 0.022, PEDALS.hat.heel[2] + 0.01), Q2, 0.95, 'foot');
  }
  /** seated: I sit here, so the letters show. */
  update(dt, seated, seen) {
    this.time += dt; this.shown = clamp(this.shown + (seated ? dt / 0.5 : -dt / 0.25), 0, 1); const vis = this.shown > 0; if (this.tags.mesh.visible !== vis) this.tags.mesh.visible = this.wideTags.mesh.visible = vis;
    const wide = damp(this.wide, this.open, this.open < this.wide ? 60 : 26, dt), was = this.wide; this.wide = Math.abs(wide - this.open) < 0.003 ? this.open : wide; const moves = was !== this.wide; if (moves) this.wake = Math.max(this.wake, 0.5);
    if (!seen || this.wake <= 0 && !vis) return; this.wake -= dt;
    this.beat = Math.max(0, this.beat - dt / 0.16); const to = this.beat > 0.55 || this.held ? (this.beat > 0.55 ? 1 : 0.90) : 0; this.kick = damp(this.kick, to, to > this.kick ? 75 : 14, dt); if (this.kick > 0.003 || this.held) this.wake = Math.max(this.wake, 0.3);
    for (const id in this.lit) this.lit[id] = damp(this.lit[id], 0, 7, dt);
    const n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n; let busy = 0;
    for (let i = 0; i < n; i++) {
      for (const q of this.heads) { q.v += (-q.w * q.w * q.a - 26 * q.v) * h; q.a += q.v * h; if (Math.abs(q.a) > 0.0065) q.a = Math.sign(q.a) * 0.0065; }
      for (const p of this.plates) { p.calm = Math.max(0, (p.calm || 0) - h); const w = p.w * TAU, c = p.calm > 0 ? 14 : p.id === 'hat' ? 5 + 18 * (1 - this.wide) : 0.85; p.vx += (-w * w * p.x - c * p.vx) * h; p.vz += (-w * w * p.z - c * p.vz) * h; p.x += p.vx * h; p.z += p.vz * h; }
    }
    for (const p of this.plates) { p.hum *= Math.exp(-2.6 * dt); busy = Math.max(busy, Math.abs(p.x) + Math.abs(p.z) + Math.abs(p.vx) * 0.1 + Math.abs(p.vz) * 0.1); } if (busy > 0.002) this.wake = Math.max(this.wake, 0.2); this.pose(dt);
  }
}
export { FOOT, KEYS, REACH };
