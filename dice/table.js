// The table of the dice orchestra: four cups of dice, a big die, a ring to roll them in. A throw is one number that
// everybody gets; what the dice show and how they roll there follows from it (sets.js, roll.js), and the next bar plays it.
// This file is the picture, the game and the hands. Where things are: plan.js; what they are made of: shapes.js; seats, camera, friends: tables/.
import * as T from '../lib/three.module.min.js';
import { rbox } from '../core/geo.js';
import { TAU, clamp, damp, lerp } from '../core/util.js';
import { Many, knobTurn, words } from '../gear/parts.js';
import { Hands } from '../gear/hands.js';
import { gripFor } from '../robot/sticks.js';
import { diceBar, dicePitch } from '../sound/gear/roomPlay.js';
import { Rest, Words, knob, layStick, plateGeo, stickParts } from '../tables/parts.js';
import { Shared } from '../tables/shared.js';
import { SEATS, turn } from '../tables/station.js';
import { Voice } from '../tables/voice.js';
import { BIG_EDGE, CONTROLS, CTRL, CUP, CUP_AT, DIE_AT, EDGE, FELT, HUB, PLATE, R, RING, STAND, TOP } from './plan.js';
import { along, fall, inside, lying } from './roll.js';
import { BIG, COLORS, CUPS, DICE, GEAR, HIT, K, KINDS, SOUNDS, SPEC, WAITS, cupOfDie, dieId, faceWord, settingsOf, soundFields } from './sets.js';
import { body, cupParts, dash, dice, frame, magnet, print } from './shapes.js';

export const info = { id: 'dice', name: 'Dice Orchestra', short: 'Four cups of dice that play' };
const V = (...a) => new T.Vector3(...a), M = new T.Matrix4(), Q = new T.Quaternion(), S = V(), P = V(), C = new T.Color(), UP = V(0, 1, 0), LAMPS = COLORS.map((c) => new T.Color(c));
const THROWS = { KeyA: 0, KeyS: 1, KeyD: 2, KeyF: 3, KeyG: 4 }, FLIPS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };
const VIEWS = { dice: { eye: [0, 1.76, 0.555], look: [0, 0.73, 0.115], fov: 45 }, plate: { eye: [0, 1.66, 0.545], look: [0, 0.735, 0.450], fov: 38 } };
const num = (v, a) => (Number.isFinite(v) ? clamp(v, -a, a) : 0), whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, HEIGHT = TOP + 0.115, LANDED = 0.24, HOME = 0.40;
const OPEN = new Set(['volume']), CUPS4 = [0, 1, 2, 3], LEVEL = CUPS.map((c) => c.id + '.level');

export class DiceTable {
  constructor({ materials, clock }) {
    this.info = info; this.radius = R; this.stand = STAND; this.clock = clock; this.group = new T.Group(); this.view = { ...VIEWS.dice, eye: [...VIEWS.dice.eye], look: [...VIEWS.dice.look] }; this.near = 0; this.time = 0; this.seat = -1; this.sound = null;
    this.state = new Shared(SPEC, { events: { throw: cleanThrow }, cleanHand: (h) => ({ g: whole(h.g, 0, 16) ? h.g : -1, p: [0, 1, 2].map((i) => num(h.p?.[i], 2)), s: clamp(num(h.s, 1), 0, 1), c: CTRL[h.c] ? h.c : null }) });
    this.state.onChange = (fields, w) => this.changed(fields, w); this.state.onEvent = (name, d, w, ago) => this.thrown(d, w, ago);
    /** what the sound plays right now; what was thrown gets in here at the next bar */ this.playing = this.params(); this.bars = []; this.soon = []; this.open = new Map(); this.fresh = true;
    /** dice: home (where they lie), cup, pole (hangs on a stick), roll, back */ this.d = Array.from({ length: DICE }, (_, i) => ({ i, mode: 'home', t: 0, pos: V(), q: new T.Quaternion(), from: V(), fq: new T.Quaternion(), face: 0, size: 1, hop: 0, glow: 0, loose: 0, roll: null }));
    this.c = CUPS4.map((i) => ({ pos: V(CUP_AT[i][0], TOP + 0.003, CUP_AT[i][1]), q: new T.Quaternion(), was: V(), lean: V(), toss: 0, flash: 0, over: 0 })); this.shown = this.d.map((d) => this.face(d.i)); this.falls = []; /** until when the dice of a cup are in the air */ this.air = [0, 0, 0, 0, 0];
    this.players = new Map(); this.mouse = { in: false, over: null, p: null, since: 0 }; this.rest = new Rest(); this.hold = null; this.pressed = new Map(); this.shake = 0; this.sent = [0, 0, 0, 0];
    this.group.add(this.body = body(materials)); this.build(); this.changed([...this.state.f.keys()], this.state.me); for (const d of this.d) this.lie(d);
  }
  // ==== what it is made of ====
  build() {
    const g = this.group, K_ = 2300, n4 = (list) => SEATS.flatMap((a, s) => list.map((c, i) => ({ c, i: s * list.length + i, a }))), M4 = new T.Matrix4(); this.index = {};
    const plate = (mat, y) => { const m = new T.InstancedMesh(plateGeo(PLATE), mat, 4); SEATS.forEach((a, i) => m.setMatrixAt(i, M4.makeRotationY(a).setPosition(0, y, 0))); m.frustumCulled = false; m.renderOrder = 1; g.add(m); return m; }, tex = print(K_);
    plate(new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.30 }), PLATE.y + 0.0006).receiveShadow = true;
    this.words_ = new Words(PLATE, K_); plate(new T.MeshBasicMaterial({ map: this.words_.t, transparent: true, color: new T.Color(1.5, 1.5, 1.5) }), PLATE.y + 0.0011).renderOrder = 2;
    const all = (kind, shape) => CONTROLS.filter((c) => c.kind === kind && (!shape || c.shape === shape)), put = (list, m, f) => n4(list).forEach((q) => { const p = turn([q.c.x, PLATE.y, q.c.z], q.a); m.put(q.i, p[0], p[1], p[2], q.a); (this.index[q.c.id] ||= { m, n: [] }).n.push(q.i); f?.(q, m); });
    const knobs = all('knob'); put(knobs, this.knobs = new Many(g, knob(), knobs.length * 4, { roughness: 0.42, cast: false }), (q, m) => m.color(q.i, q.c.color || COLORS[q.c.cup]));
    const sheet = this.sheet = words(['\u25c0', '\u25b6', 'PLAY', 'STOP', 'THROW ALL', ...CUPS.map((c) => c.name)], { w: 256, h: 96, size: 60, cols: 3 });
    for (const [shape, w, d, t] of [['arrow', 0.030, 0.032, 0.056], ['big', 0.112, 0.034, 0.090], ['cup', 0.106, 0.027, 0.070]]) { const list = all('button', shape); put(list, new Many(g, rbox(w, 0.012, d, 0.005, 2).translate(0, 0.0045, 0), list.length * 4, { glow: true, roughness: 0.4, cast: false, labels: { map: sheet.map, rect: [0, 0, t, t * 0.375] } }), (q, m) => m.color(q.i, q.c.cup !== undefined ? COLORS[q.c.cup] : q.c.id === 'run' ? '#e9c46a' : q.c.id === 'all' ? '#efe0c4' : '#d8c6a4').cell(q.i, sheet.cell(q.c.label), '#23161a').glow(q.i, 0.12)); }
    this.dice = dice(g, DICE); const cup = cupParts(); this.leather = new Many(g, cup.leather, 4, { roughness: 0.62 }); this.band = new Many(g, cup.band, 4, { roughness: 0.5, cast: false }); CUPS4.forEach((i) => { this.leather.color(i, '#6d4029'); this.band.color(i, COLORS[i]); });
    // the bar as a ring of lights: sixteen steps around, a row for every cup; it begins at the big mark in the north
    this.lamps = new Many(g, dash(), 64, { material: new T.MeshBasicMaterial({ toneMapped: false }), cast: false }); this.lit = new Float32Array(64); this.hand = new Many(g, new T.BoxGeometry(0.0052, 0.0030, RING.out - RING.wall - 0.006), 1, { material: new T.MeshBasicMaterial({ toneMapped: false, color: new T.Color(2.4, 2.3, 2.0) }), cast: false });
    for (let r = 0; r < 4; r++) for (let s = 0; s < 16; s++) { const a = (s + 0.5) / 16 * TAU, q = RING.rows[3 - r]; this.lamps.put(r * 16 + s, Math.sin(a) * q, TOP + RING.h + 0.0006, -Math.cos(a) * q, -a, (q * TAU / 16 - 0.016) / 0.058, 1, 1); }
    this.frames = new Many(g, frame(), 12, { glow: true, roughness: 0.3, cast: false }); for (let i = 0; i < 12; i++) this.frames.put(i, DIE_AT[i][0], TOP + 0.0026, DIE_AT[i][1], 0).color(i, '#d8a64a').glow(i, 0);
    const s = stickParts(); this.sticks = { grip: new Many(g, s.grip, 4, { roughness: 0.5 }), rod: new Many(g, s.rod, 8, { material: new T.MeshStandardMaterial({ color: '#c9ced6', metalness: 0.9, roughness: 0.25 }) }), head: new Many(g, magnet(), 4, { roughness: 0.35 }) }; this.seats = SEATS.map(() => ({ k: 0, ready: 0, tip: null, hand: null })); for (let i = 0; i < 4; i++) { this.sticks.grip.color(i, '#33262c'); this.sticks.head.color(i, '#d9584a'); }
    this.left = SEATS.map(() => new Hands({ L: [-0.405, TOP + 0.030, 0.560], R: [0.9, 1, 0.5] }, { shoulders: [-0.165, 0.165], look: [0, 0.80, 0.20] }));
  }

  // ==== settings -> picture and sound ====
  /** A setting as the sound gets it: a cup that lies upside down is silent. */
  heard(k) { const i = LEVEL.indexOf(k); return i >= 0 && !this.state.get('on' + (i + 1)) ? 0 : this.state.get(k); }
  params() { const p = {}; for (const k of GEAR.knobs) p[k.id] = this.heard(k.id); return p; }
  face(i) { return this.state.get(dieId(i)); }
  changed(fields, w) {
    const S_ = this.state, run = S_.get('run') === 1, all = fields.includes('sound') && S_.get('sound') >= 0; if (!this.d) return;
    for (const f of fields) { const k = K[f]; if (k && !k.steps && !k.hidden) this.showKnob(f, (S_.get(f) - k.min) / (k.max - k.min)); }
    if (run !== this.clock.machines.has(this)) { if (!run) this.halt(); else { this.fresh = true; this.take(0); if (w === S_.me || !this.clock.join) this.clock.start(this); else this.clock.join(null, () => this.clock.start(this)); } } else if (!run || !all) this.take(0, run ? (k) => !WAITS.has(k) : null); // a ready tune and a throw wait for the bar, a knob does not
    this.preview = null; for (const d of this.d) if (d.mode !== 'roll' && this.time >= this.air[cupOfDie(d.i)]) this.shown[d.i] = this.face(d.i); this.write();
  }
  /** Gives the sound what is new. time: at which moment, 0 = now; only(setting) */
  take(time, only) { for (const k of GEAR.knobs) { if (only && !only(k.id)) continue; const v = this.heard(k.id); if (v !== this.playing[k.id]) { this.playing[k.id] = v; this.sound?.param(k.id, v, time); } } }
  write() {
    const S_ = this.state, W = (id, text, color) => { const c = CTRL[id]; return { x: c.x, z: c.z, w: c.w, d: c.d, text, color }; }, list = [W('sound', S_.get('sound') < 0 ? 'MY OWN' : SOUNDS[S_.get('sound')].name.toUpperCase(), '#ffcf86'), W('chords', this.shown[BIG] < 0 ? '. . .' : faceWord(BIG, this.shown[BIG]), '#ffe0a0'), ...['lasts', 'key', 'mood'].map((id) => W(id, K[id].steps[S_.get(id)], '#ffd9b0'))];
    for (let i = 0; i < 12; i++) { const c = CTRL[dieId(i)]; list.push({ x: c.x + 0.0070, z: c.z, w: 0.086, d: 0.0170, text: this.shown[i] < 0 ? '. . .' : faceWord(i, this.shown[i]), color: S_.get('on' + (cupOfDie(i) + 1)) ? (this.held(i) ? '#ffd97a' : '#f7ecd8') : '#7d6b78' }); } this.words_.show(list);
  }
  showKnob(id, u) { const x = this.index[id], c = CTRL[id]; if (!x) return; SEATS.forEach((a, s) => { const p = turn([c.x, PLATE.y, c.z], a); x.m.put(x.n[s], p[0], p[1], p[2], a + knobTurn(u)); }); }
  /** A setting turned by hand: the table is not any more the tune it was. */
  turn(id, v, soft) { const set = { [id]: v }; if (this.state.get('sound') >= 0 && !OPEN.has(id)) set.sound = -1; this.state.set(set, soft); }
  choose(i) { const n = SOUNDS.length; this.state.set(soundFields(((i % n) + n) % n)); for (const d of this.d) d.hop = Math.max(d.hop, 0.7); }
  /** The music begins when somebody asks for it, not when the studio is opened. */
  forget(d) { if (!d) return this.jump(); d.run = 0; return d; }
  data() { return this.state.data(); }
  /** Until the engine is there one of the chord machines plays all four cups, without the drums. */
  async listen(sound) { this.playing = this.params(); this.sound = new Voice(sound, 'dice', this.playing, { kind: 'chordsynth', note: (n) => dicePitch(this.playing, n) }); }

  // ==== the music (as machine of the studio's clock) ====
  play(step, time, len) {
    const bar = this.clock.barAt?.(time) ?? 0; if (step === 0 || this.fresh) { const first = this.fresh; this.fresh = false; const left = time - this.clock.time(), late = (k) => { const c = k === 'chords' ? 4 : CUPS.findIndex((q) => k.startsWith(q.id + '.')); return !first && WAITS.has(k) && c >= 0 && this.air[c] - this.time > left + 0.12; }; this.take(first ? 0 : time, (k) => !late(k)); this.list = diceBar(this.playing, bar); this.bars.push({ bar, list: this.list }); if (this.bars.length > 4) this.bars.shift(); }
    for (const e of this.list) { if (Math.floor(e.at) !== step || !this.state.get('on' + (e.cup + 1))) continue; const t = time + (e.at - step) * len, end = t + e.length * len; this.sound?.noteOn(e.pitch, e.vel, t); this.sound?.noteOff(e.pitch, end); this.open.set(e.pitch, end); this.soon.push({ t, cup: e.cup, vel: e.vel }); }
    if (this.soon.length > 300) this.soon.splice(0, 100);
  }
  /** The song jumped, or all stops: nothing that was planned plays on. */
  jump() { this.sound?.quiet(); const now = this.clock.time() ?? 0; for (const [p, end] of this.open) if (end > now - 0.05) this.sound?.noteOff(p); this.open.clear(); this.soon.length = 0; this.bars.length = 0; this.fresh = true; }
  halt() { this.clock.stop(this); this.jump(); this.take(0); }
  get running() { return this.state.get('run') === 1; }
  stop() { if (this.running) this.state.set({ run: 0 }); }

  // ==== throwing ====
  held(i) { return i < BIG && !!(this.state.get('hold' + (cupOfDie(i) + 1)) & (1 << (i % 3))); }
  /** The dice of a cup that are not held. */
  loose(cup) { return cup === 4 ? 1 : 7 & ~this.state.get('hold' + (cup + 1)); }
  /** list: [{ cup, mask, x, z, vx, vz, quick }] */
  fling(list) {
    list = list.filter((q) => q.mask); if (!list.length) return false; const n = Math.floor(Math.random() * 1e9), mm = (v) => Math.round(v * 1000), set = {}; this.state.fire('throw', [n, list.map((q) => [q.cup, q.mask, mm(q.x), mm(q.z), mm(q.vx), mm(q.vz), q.quick ? 1 : 0])]);
    for (const q of list) { Object.assign(set, settingsOf(q.cup, q.mask, n)); if (q.cup < 4) set['on' + (q.cup + 1)] = 1; } if (this.state.get('sound') >= 0) set.sound = -1; this.state.set({ ...set, run: 1 }); return true;
  }
  /** A throw for somebody who only taps: from the cup's corner across the ring. */
  easy(cup, mask = this.loose(cup)) { const at = cup === 4 ? [0.02, 0.01] : CUP_AT[cup], a = Math.atan2(-at[0], -at[1]) + (Math.random() - 0.5) * (cup === 4 ? 6 : 1.3), v = 1.0 + Math.random() * 0.9; return { cup, mask, x: at[0] * 0.44, z: at[1] * 0.44, vx: Math.sin(a) * v, vz: Math.cos(a) * v, quick: true }; }
  toss(cup) { if (this.fling([this.easy(cup)])) this.poke(null); }
  all() { this.fling(CUPS4.filter((i) => this.state.get('on' + (i + 1))).map((i) => this.easy(i))); }
  /** Somebody threw. Everybody works out the same fall. */
  thrown([n, list], w, ago) {
    const bodies = [], who = [], big = list.some((q) => q[0] === 4), now = this.time; for (const [cup, mask, x, z, vx, vz, quick] of list) {
      let X = x / 1000, Z = z / 1000, k = 0; const l = Math.hypot(X, Z); if (l > 0.20) { X *= 0.20 / l; Z *= 0.20 / l; } const v = Math.hypot(vx, vz) || 1, set = settingsOf(cup, mask, n), wait = quick ? 0.17 : 0.04;
      if (cup === 4) { bodies.push({ edge: BIG_EDGE, x: X, y: 0.13, z: Z, vx: vx / 1000, vy: 0.3, vz: vz / 1000 }); who.push({ i: BIG, face: set.chords, wait }); } else for (let j = 0; j < 3; j++) if (mask & (1 << j)) { const u = (k - 1) * 0.052; bodies.push({ edge: EDGE, x: X - vz / v * u, y: 0.085 + 0.045 * k, z: Z + vx / v * u, vx: vx / 1000 * (1 - 0.13 * k), vy: 0.25, vz: vz / 1000 * (1 - 0.13 * k) }); who.push({ i: cup * 3 + j, face: set[dieId(cup * 3 + j)], wait }); k++; }
      if (cup < 4) { const c = this.c[cup]; c.toss = quick ? 0.42 : 0.26; c.lean.set(vx / v, 0, vz / v); c.spot = quick ? [CUP_AT[cup][0] * 0.62, CUP_AT[cup][1] * 0.62] : [X * 1.1, Z * 1.1]; } const pl = this.player(w === this.state.me ? 'me' : w); pl.toss = 0.42; pl.g = cup === 4 ? 4 + BIG : cup;
    }
    const f = fall(bodies, { seed: n, wall: RING.wall - 0.001, hub: big ? 0 : HUB, hubTop: BIG_EDGE }), end = now + f.seconds + who[0].wait - ago; this.falls.push({ t: ago - who[0].wait, hits: f.hits, who, next: 0 });
    who.forEach((q, k) => { const d = this.d[q.i], path = f.dice[k]; d.roll = { path, rate: f.rate, end: f.end, seconds: f.seconds, face: q.face, t: ago - q.wait, turn: inside(path, f.end, q.face, lying(q.face, this.towards(q.i))) }; d.loose = 0; if (d.mode === 'home' || d.mode === 'back') d.mode = cupOfDie(q.i) === 4 || d.mode === 'pole' ? 'pole' : 'cup'; this.shown[q.i] = -1; this.air[cupOfDie(q.i)] = end; }); this.write();
  }

  // ==== the mouse, seen from my seat ====
  mine(p) { return turn(p, -SEATS[Math.max(0, this.seat)]); } ours(p) { return turn(p, SEATS[Math.max(0, this.seat)]); }
  at(ray, y) { const t = (y - ray.origin.y) / ray.direction.y; return t > 0 ? [ray.origin.x + ray.direction.x * t, y, ray.origin.z + ray.direction.z * t] : null; }
  /** What is under the mouse: { cup } or { die } or { c: control } or { ring } or null */
  find(ray) {
    const at = (y) => { const h = this.at(ray, y); return h && this.ours(h); }, square = (y, e) => { const p = at(y); if (!p) return -1; for (let i = 0; i < DICE; i++) if ((i === BIG) === (e === BIG_EDGE) && this.d[i].mode === 'home' && Math.abs(p[0] - (DIE_AT[i]?.[0] || 0)) < e / 2 + 0.005 && Math.abs(p[2] - (DIE_AT[i]?.[1] || 0)) < e / 2 + 0.005) return i; return -1; };
    for (const y of [CUP.h, CUP.h * 0.5, 0.012]) { const p = at(TOP + y); if (p) for (let i = 0; i < 4; i++) if (Math.hypot(p[0] - CUP_AT[i][0], p[2] - CUP_AT[i][1]) < CUP.r + 0.006) return { cup: i, id: 'c' + i }; }
    for (const [y, e] of [[BIG_EDGE, BIG_EDGE], [EDGE, EDGE], [BIG_EDGE / 2, BIG_EDGE], [EDGE / 2, EDGE]]) { const i = square(TOP + y, e); if (i >= 0) return { die: i, id: 'd' + i }; }
    const h = this.at(ray, PLATE.y + 0.006); if (!h) return null; let far = 9, hit = null; for (const c of CONTROLS) { const dx = Math.abs(h[0] - c.x), dz = Math.abs(h[2] - c.z), room = c.die !== undefined ? 0.0008 : 0.004; if (c.kind === 'knob' ? Math.hypot(dx, dz) > c.r + 0.010 : dx > c.w / 2 + room || dz > c.d / 2 + room) continue; const d = Math.hypot(dx, dz); if (d < far) { far = d; hit = c; } } if (hit) return { c: hit, id: hit.id, p: h };
    const l = Math.hypot(h[0], h[2]); return l < R ? { p: h, id: l < RING.out ? 'ring' : 'wood', ring: l < RING.out, plate: h[2] > PLATE.z0 && Math.abs(h[0]) < h[2] } : null;
  }
  pointer(type, ray, e) {
    const m = this.mouse; if (type === 'out') { m.in = false; m.over = null; return null; } if (type === 'cancel') { this.drop(); return null; }
    if (ray) { m.in = true; const p = this.at(ray, HEIGHT); if (p) m.p = this.ours(p); const f = this.rest.over(e, this.find(ray), this.near, (q) => q.c || q.cup !== undefined || q.die !== undefined); if (f?.id !== m.over?.id) m.since = this.time; m.over = f; }
    if (type === 'wheel') { const f = m.over, k = K[f?.c?.id]; if (f?.die !== undefined || f?.c?.die !== undefined) { if (this.time - (this.wheeled || -9) > 0.11) { this.wheeled = this.time; this.byHand(f.die ?? f.c.die, e.delta > 0 ? 1 : -1); } } else if (k && !k.steps) this.turn(k.id, this.state.get(k.id) - clamp(e.delta, -120, 120) / 120 * 0.05 * (k.max - k.min), true); return null; }
    const H = this.hold; if (type === 'hover') return m.over; if (type === 'down') { this.press(m.over, e); return this.hold; } if (type === 'up') { this.release(); return null; } if (!H) return null; const way = Math.abs(e.dx || 0) + Math.abs(e.dy || 0); H.way += way;
    if (H.kind === 'turn') { H.raw = clamp(H.raw + ((e.dx || 0) - (e.dy || 0)) / (e.fine ? 900 : 200), 0, 1); this.turn(H.c.id, H.k.min + H.raw * (H.k.max - H.k.min), true); } else if ((H.kind === 'die' || H.kind === 'cup') && H.way > 7) { H.up = true; this.track(H); }
    return H;
  }
  /** Where the hand was in the last moments: that is how fast it throws. */
  track(H) { const p = this.mouse.p; if (!p) return; const now = performance.now() / 1000; H.trail.push([now, p[0], p[2]]); while (H.trail.length > 2 && now - H.trail[0][0] > 0.10) H.trail.shift(); }
  press(f, e) {
    this.drop(); if (!f) return; const S_ = this.state, now = this.time; if (f.cup !== undefined) { this.hold = { kind: 'cup', cup: f.cup, g: f.cup, way: 0, trail: [], at: now }; return; } if (f.die !== undefined) { this.hold = { kind: 'die', die: f.die, cup: cupOfDie(f.die), g: 4 + f.die, way: 0, trail: [], at: now }; return; }
    const c = f.c; if (!c) return; this.pressed.set(c.id, 1); this.poke(c); void e;
    if (c.kind === 'knob') { if (this.last?.id === c.id && now - this.last.t < 0.32) { this.turn(c.id, c.k.default); this.last = null; return; } this.last = { id: c.id, t: now }; this.hold = { kind: 'turn', c, k: c.k, raw: (S_.get(c.id) - c.k.min) / (c.k.max - c.k.min), way: 0 }; return; }
    this.hold = { kind: 'touch', c, way: 0 }; this.do(c);
  }
  release() {
    const H = this.hold; this.hold = null; if (!H) return; if (H.c) this.pressed.set(H.c.id, 0); if (H.kind === 'turn') this.state.flush(); if (H.kind !== 'cup' && H.kind !== 'die') return;
    if (!H.up) { if (H.kind === 'cup' || H.die === BIG) this.toss(H.cup); else { const f = 'hold' + (H.cup + 1); this.state.set({ [f]: this.state.get(f) ^ (1 << (H.die % 3)) }); this.d[H.die].hop = 0.5; } return; }
    this.track(H); const a = H.trail[0], b = H.trail.at(-1), dt = Math.max(0.02, b[0] - a[0]); let vx = (b[1] - a[1]) / dt, vz = (b[2] - a[2]) / dt, v = Math.hypot(vx, vz); if (v < 0.45) { const c = Math.hypot(b[1], b[2]) > 0.05 ? Math.atan2(-b[1], -b[2]) : Math.random() * TAU; vx = Math.sin(c) * 0.75; vz = Math.cos(c) * 0.75; v = 0.75; } const k = Math.min(v, 2.3) / v;
    const l = Math.hypot(b[1], b[2]); if (l > 0.24 && (b[1] * vx + b[2] * vz) > 0) { const s = Math.min(v, 1.4); vx = -b[1] / l * s; vz = -b[2] / l * s; } // let go outside: it still falls into the ring
    this.fling([{ cup: H.cup, mask: H.kind === 'cup' ? this.loose(H.cup) : H.die === BIG ? 1 : 1 << (H.die % 3), x: b[1], z: b[2], vx: vx * k, vz: vz * k }]);
  }
  /** Lets go without a throw. */
  drop() { const H = this.hold; this.hold = null; if (H?.c) this.pressed.set(H.c.id, 0); if (H?.kind === 'turn') this.state.flush(); }
  letGo() { this.drop(); this.mouse.in = false; this.mouse.over = null; }
  byHand(i, by) { const id = dieId(i); this.turn(id, (this.state.get(id) + by + 6) % 6); this.d[i].hop = 0.6; }
  do(c) {
    const S_ = this.state, now = S_.get('sound'), id = c.id; if (id === 'before') this.choose(now < 0 ? SOUNDS.length - 1 : now - 1); else if (id === 'next' || id === 'sound') this.choose(now + 1); else if (id === 'run') S_.set({ run: 1 - S_.get('run') }); else if (id === 'all') this.all();
    else if (c.die !== undefined) this.byHand(c.die, 1); else if (c.cup !== undefined && c.kind === 'button') S_.set({ [id]: 1 - S_.get(id) }); else if (K[id]?.steps) this.turn(id, (S_.get(id) + 1) % K[id].steps.length);
  }
  key(code, down) {
    if (code in THROWS) { if (down) this.toss(THROWS[code]); return true; } if (code in FLIPS) { if (down) { const c = CTRL['on' + (FLIPS[code] + 1)]; this.do(c); this.poke(c); } return true; } const id = { Space: 'run', Enter: 'all', ArrowLeft: 'before', ArrowRight: 'next' }[code]; if (!id) return false; if (down) { this.do(CTRL[id]); this.poke(CTRL[id]); } return true;
  }
  get hint() { return 'Drag a cup, shake, let go. Click a die: hold it. Drag a die: throws only that. A S D F G: throw. Enter: all. Space: play. Esc: leave'; }
  words() {
    const m = this.mouse, H = this.hold, S_ = this.state, pct = (v) => Math.round(v * 100) + ' %', count = (c) => [0, 1, 2].filter((j) => this.loose(c) & (1 << j)).length, f = H ? (H.c ? { c: H.c } : H.kind === 'cup' ? { cup: H.cup } : { die: H.die }) : m.in ? m.over : null; if (!f) return null;
    if (f.cup !== undefined) { const n = count(f.cup), name = CUPS[f.cup].name + ' CUP'; if (H?.up) return n ? { label: name, value: 'let go to throw', tip: null } : { label: name, value: 'all three are held', tip: null }; return { label: name, value: n ? (n === 3 ? 'three dice' : n === 2 ? 'two dice' : 'one die') : 'all three are held', tip: n ? 'Drag it, shake, and let go: its dice roll, and the next bar plays them. A click throws it for you' : 'Click a die to let it go again' }; }
    if (f.die !== undefined) { const i = f.die, face = this.face(i); if (H?.up) return { label: i === BIG ? 'BIG DIE' : 'ONE DIE', value: 'let go to throw', tip: null }; if (i === BIG) return { label: 'BIG DIE', value: faceWord(i, face).toLowerCase(), tip: K.chords.tip + '. Drag or click: throw it. Wheel: turn it by hand' }; const c = CUPS[cupOfDie(i)].name; return { label: `${c}: ${KINDS[i % 3].toUpperCase()}`, value: faceWord(i, face).toLowerCase() + (this.held(i) ? ', held' : ''), tip: (this.held(i) ? 'Click: let it go again.' : 'Click: hold it, then it stays when the cup is thrown.') + ' Drag: throws only this one. Wheel: turn it by hand' }; }
    const c = f.c; if (!c) return null; const k = c.k || K[c.id]; if (c.kind === 'knob') { const v = S_.get(c.id); return { label: c.cup !== undefined ? `${CUPS[c.cup].name}: ${k.label}` : k.label, value: k.min < 0 ? (v > 0.05 ? '+' : '') + v.toFixed(1) + ' half steps' : pct(v), tip: k.tip }; }
    if (c.kind === 'show') { const face = c.die !== undefined; return { label: c.name, value: c.id === 'sound' ? (S_.get('sound') < 0 ? 'My own' : SOUNDS[S_.get('sound')].name) : face ? faceWord(c.die, this.face(c.die)).toLowerCase() : k.steps[S_.get(c.id)], tip: c.tip + (face ? '. Click or wheel: turn this die by hand' : '') }; } if (c.cup !== undefined) return { label: c.name, value: S_.get(c.id) ? 'plays' : 'upside down', tip: c.tip }; return { label: c.id === 'run' && this.running ? 'STOP' : c.name, value: '', tip: c.tip };
  }
  see() { const pts = [[0, TOP, 0], [0, PLATE.y, 0.42], [-0.32, PLATE.y, 0.45], [0.32, PLATE.y, 0.45], [0, PLATE.y, 0.57]]; for (const i of [0, 3, 6, 9]) pts.push(this.mine([DIE_AT[i + 1][0], TOP + EDGE, DIE_AT[i + 1][1]])); const m = this.mouse, f = m.in ? m.over : null, on = this.hold?.up ? m.p && this.mine([m.p[0], TOP + 0.05, m.p[2]]) : f?.cup !== undefined ? this.mine([CUP_AT[f.cup][0], TOP + 0.05, CUP_AT[f.cup][1]]) : f?.die !== undefined ? this.mine([DIE_AT[f.die]?.[0] || 0, TOP + 0.05, DIE_AT[f.die]?.[1] || 0]) : f?.p || null; return { see: pts, mouse: on }; }
  sit(s) { if (s === this.seat) return; if (s < 0) { this.letGo(); this.state.hand(null); this.players.delete('me'); } this.seat = s; this.near = 0; }

  // ==== robots ====
  player(w) { let p = this.players.get(w); if (!p) this.players.set(w, p = { g: -1, p: null, s: 0, c: null, toss: 0 }); return p; }
  poke(c) { if (this.seat < 0 || !c) return; const h = this.left[this.seat], at = [c.x, PLATE.y + 0.012, c.z]; h.aim(h.L, at); h.L.tap = 1; h.L.busy = 0.9; h.quiet = 0; h.eyes = [...at]; this.player('me').c = c.id; this.touched = this.time; }
  /** The hands of the robot on seat s, as seen from there; who: a friend, or null = me. Also where its stick is. */
  hands(s, who, dt) {
    const pl = this.player(who || 'me'), st = this.seats[s], L = this.left[s], back = (p) => turn(p, -SEATS[s]); st.live = 2; const aside = !(who ? pl.p : this.near < 0.4 && pl.p) && pl.g < 0; pl.toss = Math.max(0, pl.toss - dt); let tip = null;
    if (who) { const h = this.state.hands.get(who)?.v; if (h) { if (pl.toss <= 0 || h.g >= 0) pl.g = h.g; pl.p = h.p; pl.s = h.s; if (h.c && h.c !== pl.c) { const c = CTRL[h.c]; L.aim(L.L, [c.x, PLATE.y + 0.012, c.z]); L.L.tap = 1; L.L.busy = 0.9; } pl.c = h.c; } else { pl.p = null; pl.c = null; if (pl.toss <= 0) pl.g = -1; } }
    else { const H = this.hold, m = this.mouse; if (H?.up) pl.g = H.g; else if (pl.toss <= 0) pl.g = -1; pl.s = this.shake; pl.p = H?.up ? m.p : m.in && m.p && this.near < 0.5 && !m.over?.c && Math.hypot(m.p[0], m.p[2]) < 0.48 ? [m.p[0], TOP + (m.over?.cup !== undefined ? 0.13 : 0.10), m.p[2]] : null; if (this.time - (this.touched ?? -9) > 0.8 && H?.kind !== 'turn') pl.c = null; if (H?.kind === 'turn') { L.L.goal = [H.c.x - 0.004, PLATE.y + 0.030, H.c.z + 0.006]; L.L.busy = 0.5; L.quiet = 0; } }
    if (pl.g >= 0 && pl.g < 4) { const c = this.c[pl.g].pos; tip = back([c.x, c.y, c.z]); tip = [tip[0], tip[1] + CUP.h * 0.72, tip[2] + CUP.r + 0.004]; } else if (pl.g >= 4 && (pl.p || this.d[pl.g - 4].mode === 'pole')) { const d = this.d[pl.g - 4].pos; tip = back([d.x, d.y, d.z]); tip[1] += (pl.g - 4 === BIG ? BIG_EDGE : EDGE) / 2 + 0.013; } else tip = pl.p ? back(pl.p) : [0.47, TOP + 0.20, 0.24];
    const k = pl.g >= 0 ? 34 : 12, T_ = st.tip ||= [...tip]; for (let i = 0; i < 3; i++) T_[i] = damp(T_[i], tip[i], k, dt);
    const home = aside ? [0.56, 1.03, 0.64] : [0.215, 1.045, 0.62], d = [0, 1, 2].map((i) => home[i] - T_[i]), l = Math.hypot(...d) || 1, want = [0, 1, 2].map((i) => T_[i] + d[i] / l * Math.min(l, 0.31)), to = [clamp(want[0], -0.12, aside ? 0.56 : 0.40), clamp(want[1], 0.955, 1.08), clamp(want[2], 0.45, 0.68)], H = st.hand ||= [...home]; for (let i = 0; i < 3; i++) H[i] = damp(H[i], to[i], pl.g >= 0 ? 20 : 11, dt);
    const reach = [0, 1, 2].map((i) => T_[i] - H[i]), n = Math.hypot(...reach), w = reach.map((v) => v / n), grip = gripFor('R', [0, 1, 2].map((i) => H[i] + w[i] * 0.285), w), h = L.update(dt); h.R = { p: grip.p, dir: grip.dir, palm: grip.palm, curl: 0.95, spread: 0.02, press: [0, 0, 0], own: true };
    const roll = this.d.find((q) => q.mode === 'roll'), eye = roll ? back([roll.pos.x, roll.pos.y, roll.pos.z]) : pl.g >= 0 || L.quiet > 1.2 ? T_ : L.eyes; h.look = [eye[0] * 0.7, eye[1] + 0.22, eye[2] - 0.30]; return h; // a little beyond it: looking straight down, the cables of the head would hang in the picture
  }
  taken(s) { this.seats[s].ready = 3; }

  // ==== every moment ====
  /** What goes on also while nothing is drawn: the knocks of the dice, my hand for the others, the shaking. */
  idle(dt) {
    this.time += dt; const S_ = this.state, H = this.hold, sound = this.sound;
    if (H?.up) { const p = this.mouse.p, v = [(p[0] - (H.lx ?? p[0])) / Math.max(dt, 0.004), (p[2] - (H.lz ?? p[2])) / Math.max(dt, 0.004)], a = Math.hypot(v[0] - (H.vx || 0), v[1] - (H.vz || 0)); H.lx = p[0]; H.lz = p[2]; H.vx = v[0]; H.vz = v[1]; this.track(H); this.shake = Math.max(damp(this.shake, 0, 4.5, dt), clamp(a * 0.55, 0, 1)); } else this.shake = damp(this.shake, 0, 14, dt);
    const shakes = [0, 0, 0, 0]; if (H?.up && H.kind === 'cup') shakes[H.cup] = this.shake; for (const h of S_.hands.values()) if (h.v.g >= 0 && h.v.g < 4 && S_.time - h.at < 0.5) shakes[h.v.g] = Math.max(shakes[h.v.g], h.v.s); this.shakes = shakes;
    shakes.forEach((v, i) => { v = v < 0.03 ? 0 : Math.round(v * 50) / 50; if (v !== this.sent[i]) { this.sent[i] = v; if (sound && !sound.stand) sound.param('shake' + (i + 1), v); } });
    for (const f of this.falls) { f.t += dt; while (f.next < f.hits.length && f.hits[f.next].t <= f.t) { const h = f.hits[f.next++], q = f.who[h.i]; if (f.t - h.t < 0.25 && sound && !sound.stand) sound.noteOn(HIT + Math.min(3, cupOfDie(q.i)), h.strength, 0, h.left); } } if (this.falls.length) this.falls = this.falls.filter((f) => f.next < f.hits.length);
    for (const d of this.d) if (d.roll) { d.roll.t += dt; if (d.roll.t > d.roll.seconds && this.shown[d.i] < 0) { this.shown[d.i] = this.face(d.i); d.glow = 1; this.news = true; } } if (this.news) { this.news = false; this.write(); }
    const me = this.players.get('me'), r = (v) => Math.round(v * 1000) / 1000; if (this.seat >= 0 && me) S_.hand(H?.up ? { g: H.g, p: this.mouse.p.map(r), s: r(this.shake) } : me.p ? { g: -1, p: me.p.map(r), c: me.c } : me.c ? { g: -1, p: [0.3, 1, 0.4], c: me.c } : null);
  }
  update(dt, { seat, away, seen, taken }) {
    this.idle(dt); this.state.update(dt); for (const w of this.players.keys()) if (w !== 'me' && ![...(taken?.values() || [])].includes(w)) this.players.delete(w);
    if (seat >= 0) { const m = this.mouse, f = m.over, H = this.hold, on = m.in && f ? (f.c || f.plate ? 1 : 0) : null; if (!H && on !== null && on !== this.goal && this.time - m.since > 0.22) this.goal = on; if (H?.up || this.air.some((t) => t > this.time)) this.goal = 0; this.near = damp(this.near, this.goal || 0, 4.2, dt); const a = VIEWS.dice, b = VIEWS.plate, k = this.near; for (let i = 0; i < 3; i++) { this.view.eye[i] = lerp(a.eye[i], b.eye[i], k); this.view.look[i] = lerp(a.look[i], b.look[i], k); } this.view.fov = lerp(a.fov, b.fov, k); } else this.goal = 0;
    const now = this.clock.time(); if (now !== null) while (this.soon.length && this.soon[0].t <= now) { const e = this.soon.shift(); this.c[e.cup].flash = Math.max(this.c[e.cup].flash, e.vel); const d = this.d[e.cup * 3]; d.hop = Math.max(d.hop, 0.25 * e.vel); } this.move(dt); if (seen) this.draw(dt, away);
  }
  /** Which way the pictures on the dice stand: for me the right way round, wherever they lie. */
  towards(i) { return this.seat >= 0 ? SEATS[this.seat] : i === BIG ? 0 : SEATS[cupOfDie(i)]; }
  place(d, p, q) { const i = d.i, s = i === BIG ? BIG_EDGE : EDGE; p.set(i === BIG ? 0 : DIE_AT[i][0], (i === BIG ? FELT : TOP + 0.002) + s / 2 - (this.held(i) ? 0.012 : 0), i === BIG ? 0 : DIE_AT[i][1]); lying(this.face(i), this.towards(i), q); }
  lie(d) { d.mode = 'home'; this.place(d, d.pos, d.q); }
  /** Who has cup or die g in the hand: { p, s } */
  grabbed(g) { const H = this.hold; if (H?.up && H.g === g && this.mouse.p) return { p: this.mouse.p, s: this.shake }; for (const [w, h] of this.state.hands) if (h.v.g === g && this.state.time - h.at < 0.7) { void w; return h.v; } return null; }
  move(dt) {
    const t = this.time, G = V(), GQ = new T.Quaternion();
    this.c.forEach((c, i) => { // cups: in their ring, in a hand, tipping out
      const h = this.grabbed(i), on = this.state.get('on' + (i + 1)); c.toss = Math.max(0, c.toss - dt); c.over = damp(c.over, on || h || c.toss > 0 ? 0 : 1, 9, dt); let k = 13;
      if (c.toss > 0) { G.set(c.spot[0], TOP + 0.125, c.spot[1]); const tip = clamp((0.34 - c.toss) * 9, 0, 1) * 1.9; GQ.setFromAxisAngle(P.set(c.lean.z, 0, -c.lean.x).normalize(), tip); k = 22; }
      else if (h) { const j = h.s * 0.010; G.set(h.p[0] + j * Math.sin(t * 61), HEIGHT - 0.035 + j * Math.sin(t * 47 + 1), h.p[2] + j * Math.cos(t * 53)); const vx = (c.pos.x - c.was.x) / Math.max(dt, 0.004), vz = (c.pos.z - c.was.z) / Math.max(dt, 0.004), v = Math.hypot(vx, vz); GQ.identity(); if (v > 0.02) GQ.setFromAxisAngle(P.set(vz / v, 0, -vx / v), Math.min(0.6, v * 0.35)); k = 34; c.carried = true; }
      else { const d = Math.hypot(c.pos.x - CUP_AT[i][0], c.pos.z - CUP_AT[i][1]); G.set(CUP_AT[i][0], TOP + 0.003 + Math.min(0.12, d * 0.8), CUP_AT[i][1]); GQ.setFromAxisAngle(P.set(1, 0, 0), Math.PI * c.over); G.y += c.over * CUP.h + Math.sin(c.over * Math.PI) * 0.07; k = 14; c.carried = false; }
      c.was.copy(c.pos); c.pos.lerp(G, 1 - Math.exp(-k * dt)); c.q.slerp(GQ, 1 - Math.exp(-(k + 4) * dt)); c.flash = damp(c.flash, 0, 7, dt);
    });
    for (const d of this.d) {
      const i = d.i, cup = cupOfDie(i), edge = i === BIG ? BIG_EDGE : EDGE, c = this.c[cup], r = d.roll, alone = this.grabbed(4 + i), inCup = cup < 4 && !this.held(i) && this.grabbed(cup); d.hop = Math.max(0, d.hop - dt * 2.6); d.glow = damp(d.glow, 0, 2.2, dt);
      if (r && r.t >= 0) d.mode = 'roll'; else if (!r && d.mode !== 'roll') { if (alone) { d.mode = 'pole'; d.loose = 0; } else if (inCup) { if (d.mode !== 'cup') d.t = 0; d.mode = 'cup'; d.loose = 0; } else if ((d.mode === 'cup' || d.mode === 'pole') && (d.loose += dt) > 0.35) this.goHome(d); }
      d.t += dt; let size = 1;
      if (d.mode === 'roll') { along(r.path, r.rate, r.end, r.t, d.pos, d.q); d.pos.y += FELT; d.q.multiply(r.turn); if (r.t > r.seconds + LANDED) { d.roll = null; this.goHome(d); } }
      else if (d.mode === 'cup') { const j = i % 3, a = j * 2.1 + t * 2, s = (inCup?.s || 0) * 0.010; G.set(Math.sin(a) * 0.011 + s * Math.sin(t * 57 + j * 2), 0.030 + j * 0.031 + s * Math.sin(t * 67 + j * 4), Math.cos(a) * 0.011 + s * Math.cos(t * 49 + j)).applyQuaternion(c.q).add(c.pos); const k = 1 - Math.exp(-(d.t < 0.14 ? 20 : 60) * dt); d.pos.lerp(G, k); d.q.premultiply(Q.setFromAxisAngle(P.set(Math.sin(j * 3 + t), 0.5, Math.cos(j + t)).normalize(), dt * (1 + 20 * (inCup?.s || 0)))); size = 0.76; }
      else if (d.mode === 'pole') { const h = alone || { p: [d.pos.x, HEIGHT, d.pos.z], s: 0 }; G.set(h.p[0], HEIGHT, h.p[2]); const vx = G.x - d.pos.x, vz = G.z - d.pos.z; d.pos.lerp(G, 1 - Math.exp(-24 * dt)); lying(this.face(i), this.towards(i), GQ); GQ.premultiply(Q.setFromAxisAngle(P.set(vz, 0.001, -vx).normalize(), Math.min(1.2, Math.hypot(vx, vz) * 9))); d.q.slerp(GQ, 1 - Math.exp(-10 * dt)); }
      else if (d.mode === 'back') { const u = clamp(d.t / HOME, 0, 1), e = u * u * (3 - 2 * u); this.place(d, G, GQ); d.pos.lerpVectors(d.from, G, e); d.pos.y += Math.sin(e * Math.PI) * 0.075; d.q.copy(d.fq).slerp(GQ, Math.min(1, e * 1.15)); if (u >= 1) { this.lie(d); d.glow = Math.max(d.glow, 0.5); if (this.sound && !this.sound.stand) this.sound.noteOn(HIT + Math.min(3, cup), 0.10, 0, 0); } }
      else { this.place(d, G, GQ); d.pos.lerp(G, 1 - Math.exp(-16 * dt)); d.pos.y = G.y + Math.sin(Math.min(1, d.hop) * Math.PI) * 0.026 * Math.min(1, d.hop * 2.5) * (this.held(i) ? 0.3 : 1); d.q.slerp(GQ, 1 - Math.exp(-13 * dt)); }
      d.size = damp(d.size, size, 18, dt); this.dice.mesh.setMatrixAt(i, M.compose(d.pos, d.q, S.setScalar(edge * d.size)));
      const over = this.mouse.in && !this.hold && (this.mouse.over?.die === i || this.mouse.over?.c?.die === i) ? 0.30 : 0, on = cup === 4 || this.state.get('on' + (cup + 1)); this.dice.glows.array[i] = Math.max(on ? 0 : -0.10, d.glow * 0.8, over, cup < 4 && i % 3 === 0 ? c.flash * 0.45 : 0);
    } this.dice.mesh.instanceMatrix.needsUpdate = this.dice.glows.needsUpdate = true;
  }
  goHome(d) { d.mode = 'back'; d.t = -0.03 * (d.i % 3); d.from.copy(d.pos); d.fq.copy(d.q); d.loose = 0; if (this.shown[d.i] < 0) { this.shown[d.i] = this.face(d.i); this.news = true; } }
  draw(dt, away) {
    const near = away < 7; if (near !== this.close) { this.close = near; for (const m of [this.knobs, this.frames]) m.mesh.visible = near; } const S_ = this.state, m = this.mouse;
    this.c.forEach((c, i) => { M.compose(c.pos, c.q, S.set(1, 1, 1)); for (const q of [this.leather, this.band]) { q.mesh.setMatrixAt(i, M); q.mesh.instanceMatrix.needsUpdate = true; } const l = LAMPS[i], k = 1.25 + c.flash * 1.3 + (m.in && !this.hold && m.over?.cup === i ? 0.8 : 0); this.band.rgb(i, l.r * k, l.g * k, l.b * k); });
    // the lights of the bar
    const clock = this.clock, run = this.running && clock.machines.has(this), pos = run ? clock.place(this) : null, bar = run ? clock.bar : null; let list = bar !== null && this.bars.find((b) => b.bar === bar)?.list; if (!list) list = this.preview ||= diceBar(this.params(), 0); if (list !== this.map) { this.map = list; this.lit.fill(0); for (const e of list) { const j = e.cup * 16 + Math.min(15, Math.floor(e.at)); this.lit[j] = Math.max(this.lit[j], e.vel); } }
    const at = pos === null ? -1 : pos % 16, step = Math.floor(at); for (let r = 0; r < 4; r++) { const air = this.air[r] > this.time, on = S_.get('on' + (r + 1)); for (let s = 0; s < 16; s++) { const j = r * 16 + s, v = this.lit[j], c = LAMPS[r]; let k = (s % 4 ? 0.09 : 0.17) + (on ? v * (pos === null ? 0.70 : 1.0) : 0); if (s === step) k += (v && on ? 3.0 * v : 0.25) * (1 - (at - step) * 0.75); if (air) k = 0.05 + 0.9 * Math.max(0, Math.sin(this.time * 13 - s * 0.785)); this.lamps.rgb(j, c.r * k, c.g * k, c.b * k); } }
    if (at >= 0) { const a = at / 16 * TAU, q = (RING.wall + RING.out) / 2; this.hand.put(0, Math.sin(a) * q, TOP + RING.h + 0.004, -Math.cos(a) * q, -a); } else this.hand.put(0, 0, -9, 0);
    for (let i = 0; i < 12; i++) { const h = this.held(i); this.frames.glow(i, h ? 1.1 : 0.0, 12, dt); if (h !== this.d[i].framed) { this.d[i].framed = h; this.frames.put(i, DIE_AT[i][0], h ? TOP + 0.0035 : -9, DIE_AT[i][1], 0); } }
    // buttons
    const over = m.in ? m.over?.c : null; for (const c of CONTROLS) if (c.kind === 'button') { const { m: q, n } = this.index[c.id], lit = c.cup !== undefined ? (S_.get(c.id) ? 0.55 + 0.5 * this.c[c.cup].flash : 0.02) : c.id === 'run' && this.running ? 0.75 : 0.12, down = this.pressed.get(c.id) ? 0.5 : 0; n.forEach((i, s) => q.glow(i, lit + (s === this.seat ? (over === c ? 0.22 : 0) + down : 0), 14, dt)); }
    if (this.running !== this.label) { this.label = this.running; const { m: q, n } = this.index.run; n.forEach((i) => q.cell(i, this.sheet.cell(this.label ? 'STOP' : 'PLAY'), '#23161a')); }
    for (let s = 0; s < 4; s++) { // sticks: on their pegs, or in a hand
      const st = this.seats[s], live = st.live > 0 && st.ready > 0; st.live = Math.max(0, (st.live || 0) - 1); st.ready = Math.max(0, st.ready - 1); st.k = damp(st.k, live ? 1 : 0, live ? 9 : 7, dt); if (st.k < 0.002 && !live) { st.k = 0; st.tip = st.hand = null; }
      const y = TOP + 0.0215, tip0 = [-0.128, y, 0.392], end0 = [-0.243, y, 0.392], k = st.k, e = st.tip || tip0, h = st.hand || end0, lift = Math.sin(k * Math.PI) * 0.05; layStick(this.sticks, s, turn([0, 1, 2].map((i) => lerp(end0[i], h[i], k) + (i === 1 ? lift : 0)), SEATS[s]), turn([0, 1, 2].map((i) => lerp(tip0[i], e[i], k) + (i === 1 ? lift : 0)), SEATS[s]), 0.016);
    }
  }
}
/** Only throws that can be: [number, [[cup, mask, x, z, vx, vz, quick], ...]] in millimetres. */
function cleanThrow(d) {
  if (!Array.isArray(d) || !whole(d[0], 0, 1e9) || !Array.isArray(d[1]) || !d[1].length || d[1].length > 5) return undefined; const seen = new Set(), list = [];
  for (const q of d[1]) { if (!Array.isArray(q) || !whole(q[0], 0, 4) || !whole(q[1], 1, q[0] === 4 ? 1 : 7) || seen.has(q[0])) return undefined; seen.add(q[0]); const v = [Math.round(num(q[4], 3000)), Math.round(num(q[5], 3000))]; list.push([q[0], q[1], Math.round(num(q[2], 700)), Math.round(num(q[3], 700)), ...v, q[6] ? 1 : 0]); } return [d[0], list];
}
