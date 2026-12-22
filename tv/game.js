// LOOSE SPARK, the rules alone: no picture, no sound, no line. A spark has jumped out of the studio's wiring; a small robot
// with a plank keeps it up, and it breaks the blocks. Two robots may hold a plank each.
//   step(dt)     time goes on; what happened lies in `events` afterwards (the reader empties the list)
//   data()       everything as one small plain thing; load(d) takes it over: that is all that travels to friends
// Sizes are dots of the picture, W x H. Everything random comes out of `seed`, so two PCs with the same data go the same way.
import { clamp } from '../core/util.js';
import { AMP, COLS, CRACKED, PLUG, ROWS, STEEL, board } from './levels.js';

export const W = 384, H = 288, SIDE = 12, ROOF = 26, BW = 30, BH = 13, TOP = 42, DECK = 258, BALL = 3.6, LONG = 56, FUSES = 3;
export const KINDS = ['long', 'three', 'slow', 'cable', 'bass']; // what may fall down
const H1 = 1 / 240, WIDE = 92, MOST = 325, num = (v, a, b, or = a) => (Number.isFinite(v) ? clamp(v, a, b) : or), r1 = (v) => Math.round(v * 10) / 10;
export const place = (i) => [SIDE + (i % COLS) * BW, TOP + Math.floor(i / COLS) * BH];

export class Game {
  constructor(seed = 1) { this.events = []; /** true: this is only a picture of a game that somebody else decides */ this.follow = false; this.seed = seed; this.pads = [0, 1].map((i) => ({ x: W / 2, w: LONG, on: i === 0, v: 0 })); this.fresh(); }
  /** A new game from the first board. */
  fresh(level = 0) { this.score = 0; this.fuses = FUSES; this.time = 0; this.open(level); }
  open(level) { const b = board(level); this.level = level; this.name = b.name; this.cells = b.cells; this.runs = []; this.drops = []; this.fx = { long: 0, slow: 0, cable: 0, bass: 0 }; this.idle = 0; this.serve(); this.tell('board'); }
  /** One spark lies on the plank. */
  serve() { const on = this.pads[0].on ? 0 : 1; this.balls = [{ x: this.pads[on].x + 6, y: DECK - BALL - 0.5, vx: 0, vy: 0, on, at: 6 }]; this.combo = 0; this.mode = 'ready'; this.modeTime = 0; }
  tell(...e) { if (this.events.length < 200) this.events.push(e); }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return (this.seed - 1) / 2147483646; }
  get speed() { return Math.min(MOST, 168 + 9 * Math.min(this.level, 12) + this.modeTime * 1.1) * (this.fx.slow > 0 ? 0.66 : 1); }
  get left() { let n = 0; for (const c of this.cells) if (c && c !== STEEL) n++; return n; }

  /** The button: let the spark go, or go on after the end. */
  go() {
    if (this.mode === 'ready' && this.modeTime > 0.25) { this.modeTime = 0; this.mode = 'play'; for (const b of this.balls) if (b.on >= 0) this.fly(b, b.at / (this.pads[b.on].w / 2)); this.tell('go'); }
    else if (this.mode === 'over' && this.modeTime > 1) this.fresh();
  }
  /** Off a plank: k = where it was hit, -1 its left end, 1 its right end. */
  fly(b, k) { const a = clamp(k, -1, 1) * 1.05, s = this.speed; b.vx = Math.sin(a) * s; b.vy = -Math.cos(a) * s; b.on = -1; }

  step(dt) {
    this.time += dt; this.modeTime += dt; for (const p of this.pads) { const w = this.fx.long > 0 ? WIDE : LONG; p.w += (w - p.w) * Math.min(1, dt * 10); p.x = clamp(p.x, SIDE + p.w / 2, W - SIDE - p.w / 2); }
    for (const b of this.balls) if (b.on >= 0) { const p = this.pads[b.on]; b.x = p.x + b.at; b.y = DECK - BALL - 0.5; }
    if (this.mode === 'clear') { if (this.modeTime > 1.9 && !this.follow) this.open(this.level + 1); return; } if (this.mode !== 'play') return;
    for (const k of ['long', 'slow']) if (this.fx[k] > 0 && (this.fx[k] -= dt) <= 0) { this.fx[k] = 0; this.tell('end', k); }
    for (let i = this.runs.length - 1; i >= 0; i--) { const r = this.runs[i]; if ((r[1] -= dt) <= 0) { this.runs.splice(i, 1); this.pop(r[0]); } }
    this.fall(dt); this.idle += dt; const n = Math.max(1, Math.ceil(dt / H1)); for (let i = 0; i < n; i++) for (const b of this.balls) this.move(b, dt / n);
    if (this.balls.some((b) => b.y > H + 8)) { const up = this.balls.filter((b) => b.y <= H + 8); if (up.length || !this.follow) this.balls = up; if (!this.balls.length) this.lose(); }
    if (this.mode === 'play' && !this.follow && !this.runs.length && !this.left) { this.mode = 'clear'; this.modeTime = 0; this.score += 250; this.drops = []; this.tell('clear'); }
  }
  lose() { this.fuses--; this.drops = []; this.runs = []; this.fx = { long: 0, slow: 0, cable: 0, bass: 0 }; this.idle = 0; this.tell('lost'); if (this.fuses > 0) this.serve(); else { this.mode = 'over'; this.modeTime = 0; this.tell('over'); } }

  // ---- the spark ----
  /** The block at a dot of the picture, or -1. */
  at(x, y) { const cx = Math.floor((x - SIDE) / BW), cy = Math.floor((y - TOP) / BH); return cx < 0 || cx >= COLS || cy < 0 || cy >= ROWS ? -1 : this.cells[cy * COLS + cx] ? cy * COLS + cx : -1; }
  /** The block that a spark there touches; the one nearest to its middle if there are several. */
  touch(x, y) { let hit = -1, near = 1e9; for (const ox of [-BALL, BALL]) for (const oy of [-BALL, BALL]) { const i = this.at(x + ox, y + oy); if (i < 0) continue; const [bx, by] = place(i), d = Math.abs(bx + BW / 2 - x) / BW + Math.abs(by + BH / 2 - y) / BH; if (d < near) { near = d; hit = i; } } return hit; }
  move(b, dt) {
    if (b.on >= 0 || b.y > H + 8) return; let x = b.x + b.vx * dt; // sideways first, then up and down: no spark ever gets caught on the seam between two blocks
    if (x < SIDE + BALL || x > W - SIDE - BALL) { b.vx = Math.abs(b.vx) * (x < W / 2 ? 1 : -1); x = clamp(x, SIDE + BALL, W - SIDE - BALL); this.tell('wall', x, b.y); }
    let i = this.touch(x, b.y); if (i >= 0) { b.vx = -b.vx; this.hit(i); } else b.x = x;
    let y = b.y + b.vy * dt; if (y < ROOF + BALL) { b.vy = Math.abs(b.vy); y = ROOF + BALL; this.tell('wall', b.x, y); }
    i = this.touch(b.x, y); if (i >= 0) { b.vy = -b.vy; this.hit(i); return; }
    if (b.vy > 0 && b.y <= DECK && y + BALL >= DECK) for (let n = 0; n < 2; n++) { // a little kindness at both ends
      const p = this.pads[n]; if (!p.on || Math.abs(b.x - p.x) > p.w / 2 + BALL + 2.5) continue; this.fly(b, (b.x - p.x) / (p.w / 2 + 2)); b.vx += clamp(p.v || 0, -300, 300) * 0.06; y = DECK - BALL; this.combo = 0; this.tell('pad', n, b.x); if (this.fx.bass) this.wave(); break;
    }
    if (this.fx.cable && b.vy > 0 && y > H - 14) { b.vy = -Math.abs(b.vy); y = H - 14; this.fx.cable = 0; this.tell('saved', b.x); }
    b.y = y; const s = this.speed, v = Math.hypot(b.vx, b.vy) || 1; b.vx *= s / v; b.vy *= s / v; if (Math.abs(b.vy) < s * 0.24) { b.vy = (b.vy < 0 ? -1 : 1) * s * 0.24; b.vx = Math.sign(b.vx || 1) * s * 0.97; } // never nearly level: that is boring
    if (this.idle > 9) { this.idle = 5; const a = Math.atan2(b.vy, b.vx) + (this.rnd() < 0.5 ? -0.3 : 0.3); b.vx = Math.cos(a) * s; b.vy = Math.sin(a) * s; } // going round in circles: a nudge
  }

  // ---- blocks ----
  hit(i) {
    const c = this.cells[i]; if (c === STEEL) { this.tell('steel', i); return; } this.idle = 0;
    if (c === AMP) { this.cells[i] = CRACKED; this.score += 5; this.tell('crack', i); return; } this.pop(i);
  }
  /** A block breaks. A plug sends a spark along its cable. */
  pop(i) {
    const c = this.cells[i]; if (!c || c === STEEL) return; this.cells[i] = 0; this.combo++; const points = 10 * Math.min(10, this.combo); this.score += points; this.idle = 0; this.tell('pop', i, c, points, this.combo);
    if (c >= PLUG) { const o = this.cells.indexOf(c); if (o >= 0) { const [x, y] = place(i), [u, v] = place(o), t = 0.16 + Math.hypot(x - u, y - v) / 620; this.runs.push([o, t, i, t]); this.tell('run', i, o, t); } else for (const n of this.beside(i)) this.knock(n); } // at the far end it jumps over to the neighbours too
    if (!this.follow && c < PLUG && this.drops.length < 2 && this.rnd() < 0.13) { const [x, y] = place(i), k = this.which(); this.drops.push({ k, x: x + BW / 2, y: y + BH / 2 }); this.tell('drop', k); }
  }
  knock(i) { const c = this.cells[i]; if (!c || c === STEEL || (c >= PLUG && this.runs.some((r) => r[0] === i))) return; if (c === AMP) { this.cells[i] = CRACKED; this.tell('crack', i); } else this.pop(i); }
  beside(i) { const x = i % COLS, y = Math.floor(i / COLS), l = []; if (x) l.push(i - 1); if (x < COLS - 1) l.push(i + 1); if (y) l.push(i - COLS); if (y < ROWS - 1) l.push(i + COLS); return l; }
  which() { const k = KINDS[Math.floor(this.rnd() * KINDS.length)]; return k === 'three' && this.balls.length > 3 ? 'long' : k; }
  /** Bass drop: a wave rolls up from the plank and knocks on the lowest block of every column. */
  wave() { this.fx.bass = 0; this.tell('wave'); for (let x = 0; x < COLS; x++) for (let y = ROWS - 1; y >= 0; y--) if (this.cells[y * COLS + x]) { this.knock(y * COLS + x); break; } }
  fall(dt) {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]; d.y += 62 * dt;
      if (d.y > DECK - 6 && d.y < DECK + 12 && this.pads.some((p) => p.on && Math.abs(d.x - p.x) < p.w / 2 + 9)) { if (this.follow) continue; this.drops.splice(i, 1); this.take(d.k); this.tell('take', d.k, d.x); } else if (d.y > H + 10) this.drops.splice(i, 1);
    }
  }
  take(k) {
    this.score += 50; if (k === 'long') this.fx.long = 14; else if (k === 'slow') this.fx.slow = 10; else if (k === 'cable') this.fx.cable = 1; else if (k === 'bass') this.fx.bass = 1;
    else { const b = this.balls.find((q) => q.on < 0); if (b) for (const a of [-0.42, 0.42]) { const c = Math.cos(a), s = Math.sin(a); this.balls.push({ ...b, vx: b.vx * c - b.vy * s, vy: b.vx * s + b.vy * c }); } }
  }

  // ---- as one small thing ----
  data() {
    return { l: this.level, s: this.score, f: this.fuses, m: this.mode, t: r1(this.modeTime), r: this.seed, k: this.combo, c: Array.from(this.cells, (c) => c.toString(16)).join(''), b: this.balls.slice(0, 7).map((b) => [r1(b.x), r1(b.y), r1(b.vx), r1(b.vy), b.on, r1(b.at)]),
      p: this.pads.map((p) => [r1(p.x), r1(p.w), p.on ? 1 : 0, Math.round(p.v || 0)]), d: this.drops.map((d) => [KINDS.indexOf(d.k), r1(d.x), r1(d.y)]), e: [r1(this.fx.long), r1(this.fx.slow), this.fx.cable, this.fx.bass], u: this.runs.map((r) => [r[0], Math.round(r[1] * 100) / 100, r[2], Math.round(r[3] * 100) / 100]) };
  }
  /** @returns {boolean} false: that was no game, nothing changed */
  load(d) {
    if (!d || typeof d !== 'object' || typeof d.c !== 'string' || !/^[0-9a-f]{132}$/.test(d.c) || !['b', 'p', 'd', 'e', 'u'].every((k) => Array.isArray(d[k])) || !['ready', 'play', 'clear', 'over'].includes(d.m)) return false;
    const level = Math.floor(num(d.l, 0, 9999)), L = (a) => (Array.isArray(a) ? a : []), cell = (v) => Math.floor(num(v, 0, COLS * ROWS - 1)); if (level !== this.level) this.name = board(level).name;
    this.level = level; this.score = Math.floor(num(d.s, 0, 1e9)); this.fuses = Math.floor(num(d.f, 0, 9)); this.mode = d.m; this.modeTime = num(d.t, 0, 1e6); this.seed = Math.floor(num(d.r, 1, 2147483646)); this.combo = Math.floor(num(d.k, 0, 999)); this.cells = Uint8Array.from(d.c, (c) => parseInt(c, 16));
    this.balls = d.b.slice(0, 7).map(L).map((b) => ({ x: num(b[0], 0, W), y: num(b[1], 0, H + 9), vx: num(b[2], -400, 400), vy: num(b[3], -400, 400), on: b[4] === 0 || b[4] === 1 ? b[4] : -1, at: num(b[5], -50, 50) }));
    this.pads.forEach((p, i) => { const q = L(d.p[i]); p.x = num(q[0], 0, W, W / 2); p.w = num(q[1], 20, 120, LONG); p.on = !!q[2]; p.v = num(q[3], -2000, 2000, 0); });
    this.drops = d.d.slice(0, 4).map(L).map((q) => ({ k: KINDS[Math.floor(num(q[0], 0, KINDS.length - 1))], x: num(q[1], 0, W), y: num(q[2], 0, H + 9) })); this.fx = { long: num(d.e[0], 0, 60), slow: num(d.e[1], 0, 60), cable: d.e[2] ? 1 : 0, bass: d.e[3] ? 1 : 0 }; this.runs = d.u.slice(0, 12).map(L).map((q) => [cell(q[0]), num(q[1], 0, 3), cell(q[2]), num(q[3], 0.05, 3)]);
    return true;
  }
}

/** Plays by itself, well but not perfectly: for the show on the screen while nobody sits there, and for tests. */
export class SelfPlayer {
  constructor(skill = 0.85) { this.skill = skill; this.off = 0; this.t = 0; }
  step(g, dt, pad = 0) {
    const p = g.pads[pad]; if (g.mode === 'ready') { this.t += dt; if (this.t > 1.2) { this.t = 0; g.go(); } } let best = null, soon = 1e9;
    for (const b of g.balls) if (b.on < 0 && b.vy > 0) { const t = (DECK - b.y) / b.vy; if (t < soon) { soon = t; best = b; } }
    let to = W / 2; if (best) { const w = W - 2 * SIDE - 2 * BALL; let x = best.x + best.vx * soon - SIDE - BALL; x = ((x % (2 * w)) + 2 * w) % (2 * w); if (x > w) x = 2 * w - x; if (soon > 0.9) this.off = (Math.sin(g.time * 7.3 + g.score) * p.w * 0.42) / this.skill; to = x + SIDE + BALL + this.off; } else if (g.drops.length) to = g.drops[0].x;
    const d = clamp(to - p.x, -290 * dt, 290 * dt); p.x = clamp(p.x + d, SIDE + p.w / 2, W - SIDE - p.w / 2); p.v = d / dt;
  }
}
