// The table of the singing bowls: four seats, four bowls. Hold the mouse on a rim and go round, and the bowl begins to hum;
// a tap strikes it, a hand in it quiets it. This file is the picture and the hands. What it is set to: sets.js; where
// things are: plan.js; what it is made of: shapes.js; seats, camera, friends: tables/.
import * as T from '../lib/three.module.min.js';
import { rbox } from '../core/geo.js';
import { TAU, clamp, damp, lerp, smooth, wrapAngle } from '../core/util.js';
import { glowTex } from '../core/textures.js';
import { Many, knobTurn, words } from '../gear/parts.js';
import { Hands } from '../gear/hands.js';
import { gripFor } from '../robot/sticks.js';
import { BowlGlow } from '../sound/gear/roomPlay.js';
import { Shared } from '../tables/shared.js';
import { Voice } from '../tables/voice.js';
import { SEATS, turn } from '../tables/station.js';
import { BOWL, CENTER, CONTROLS, CTRL, CUSHION, PLATE, R, SHOW, STAND, TOP } from './plan.js';
import { BEST, BREATH, COLORS, GEAR, K, LOOKS, NOTE, SOUNDS, SPEC, STICKS, breathe, rubs, soundFields, speedWord, wavesOf } from './sets.js';
import { WATER, Words, body, bowlSet, knob, plateGeo, print, ripples, stickParts, water } from './shapes.js';

export const info = { id: 'bowls', name: 'Singing Bowls', short: 'Four singing bowls' };
const UP = new T.Vector3(0, 1, 0), M = new T.Matrix4(), Q = new T.Quaternion(), D = new T.Vector3(), S = new T.Vector3(), P = new T.Vector3(), C = new T.Color();
const KEYS = { KeyA: 0, KeyS: 1, KeyD: 2, KeyF: 3 }, KEEPS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }, REST = [0.232, 0.553], GRIP = 0.052; // where a stick lies on the diagonal: tip and end; how far the head stands off the rim
const VIEWS = { bowls: { eye: [0, 1.75, 0.575], look: [0, 0.735, 0.105], fov: 44 }, plate: { eye: [0, 1.65, 0.575], look: [0, 0.735, 0.425], fov: 37 } };
const num = (v, a) => (Number.isFinite(v) ? clamp(v, -a, a) : 0), OPEN = ['volume'];

export class Bowls {
  constructor({ materials }) {
    this.info = info; this.radius = R; this.stand = STAND; this.group = new T.Group(); this.view = { ...VIEWS.bowls, eye: [...VIEWS.bowls.eye], look: [...VIEWS.bowls.look] }; this.near = 0; this.time = 0; this.seat = -1; this.sound = null; this.level = 2;
    this.state = new Shared(SPEC, { events: { tap: (d) => (Array.isArray(d) && Number.isInteger(d[0]) && d[0] >= 0 && d[0] < 4 ? [d[0], clamp(num(d[1], 1), 0.05, 1), clamp(num(d[2], 1), 0, 1), num(d[3], 9)] : undefined), hush: (d) => (Number.isInteger(d) && d >= -1 && d < 4 ? d : undefined) },
      cleanHand: (h) => ({ b: Number.isInteger(h.b) && h.b >= 0 && h.b < 4 ? h.b : -1, a: num(h.a, 9), s: num(h.s, 9), p: [0, 1, 2].map((i) => num(h.p?.[i], 2)), q: Number.isInteger(h.q) && h.q >= 0 && h.q < 4 ? h.q : -1, c: CTRL[h.c] ? h.c : null }) });
    this.state.onChange = (fields) => this.changed(fields); this.state.onEvent = (name, d, w, ago) => this.event(name, d, w, ago);
    this.glow = new BowlGlow(); this.b = [0, 1, 2, 3].map(() => ({ hum: 0, struck: 9, hard: 0, phase: Math.random(), at: 0, turns: 0, last: BEST, hand: 0, light: 0, run: 0, bead: 0, sent: 0, sentHand: 0, wave: 0 }));
    /** what every robot at the table does; the key is a friend, or 'me' */ this.players = new Map(); this.mouse = { in: false, at: null, over: null, zone: null, p: null, since: 0 }; this.hold = null; this.pressed = new Map(); this.sweep = 0;
    this.group.add(this.body = body(materials)); this.sets = new Map(); this.build(); this.changed([...this.state.f.keys()]);
  }
  // ==== what it is made of ====
  build() {
    const g = this.group, K = 2300, n4 = (list) => SEATS.flatMap((a, s) => list.map((c, i) => ({ c, i: s * list.length + i, s, a }))), M4 = new T.Matrix4(); this.index = {};
    const plate = (mat, y) => { const m = new T.InstancedMesh(plateGeo(), mat, 4); SEATS.forEach((a, i) => m.setMatrixAt(i, M4.makeRotationY(a).setPosition(0, y, 0))); m.frustumCulled = false; m.renderOrder = 1; g.add(m); return m; }, tex = print(K);
    const pm = plate(new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.30 }), PLATE.y + 0.0006); pm.receiveShadow = true;
    this.words_ = new Words(K); plate(new T.MeshBasicMaterial({ map: this.words_.t, transparent: true, color: new T.Color(1.5, 1.5, 1.5) }), PLATE.y + 0.0011).renderOrder = 2;
    const all = (kind, shape) => CONTROLS.filter((c) => c.kind === kind && (!shape || c.shape === shape)), put = (list, m, f) => n4(list).forEach((q) => { const p = turn([q.c.x, PLATE.y, q.c.z], q.a); m.put(q.i, p[0], p[1], p[2], q.a); (this.index[q.c.id] ||= { m, n: [] }).n.push(q.i); f?.(q, m); });
    const knobs = all('knob'); put(knobs, this.knobs = new Many(g, knob(), knobs.length * 4, { roughness: 0.42, cast: false }), (q, m) => m.color(q.i, q.c.color || COLORS[q.c.id.slice(-1) - 1]));
    const sheet = words(['\u25c0', '\u25b6', 'QUIET', 'HUM 1', 'HUM 2', 'HUM 3', 'HUM 4'], { w: 256, h: 128, size: 78, cols: 4 });
    for (const [shape, w, t] of [['arrow', 0.034, 0.044], ['keep', 0.070, 0.054], ['quiet', 0.088, 0.062]]) { const list = all('button', shape); put(list, new Many(g, rbox(w, 0.012, 0.036, 0.005, 2).translate(0, 0.0045, 0), list.length * 4, { glow: true, roughness: 0.4, cast: false, labels: { map: sheet.map, rect: [0, 0, t, t / 2] } }), (q, m) => m.color(q.i, q.c.bowl !== undefined ? COLORS[q.c.bowl] : shape === 'quiet' ? '#e9d8b8' : '#d8c6a4').cell(q.i, sheet.cell(q.c.label), '#23161a').glow(q.i, 0.12)); }
    // light on the rims, a little light that runs round for you, rings that rise, drops that jump
    const shine = () => new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), many = (geo, n, o) => { const m = new Many(g, geo, n, { material: shine(), cast: false }); m.mesh.renderOrder = 5; void o; for (let i = 0; i < n; i++) m.put(i, 0, -9, 0); return m; };
    this.rims = many(new T.TorusGeometry(1, 0.020, 6, 56).rotateX(Math.PI / 2), 4); this.rise = many(new T.TorusGeometry(1, 0.012, 4, 48).rotateX(Math.PI / 2), 12); this.beads = many(new T.SphereGeometry(0.0062, 10, 8), 4 * 7);
    this.drops = new Many(g, new T.SphereGeometry(0.0034, 6, 5), 32, { material: new T.MeshStandardMaterial({ color: '#d8f2f6', roughness: 0.05, envMapIntensity: 2 }), cast: false }); for (let i = 0; i < 32; i++) this.drops.put(i, 0, -9, 0);
    this.water = water(); g.add(this.water.mesh); this.ripples = ripples(); g.add(this.ripples.mesh);
    // the moon in the middle: it glows with everything that hums
    this.moon = new T.Mesh(new T.SphereGeometry(0.0665, 32, 12, 0, TAU, 0, Math.PI / 2).scale(1, 0.42, 1), new T.MeshStandardMaterial({ color: '#efe6d4', roughness: 0.6, emissive: '#ffffff' })); this.moon.position.y = TOP + 0.004; g.add(this.moon);
    this.halo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: glowTex(1.3), transparent: true, blending: T.AdditiveBlending, depthWrite: false })); this.halo.rotation.x = -Math.PI / 2; this.halo.position.y = TOP + 0.036; this.halo.renderOrder = 4; g.add(this.halo);
    // four sticks
    const s = stickParts(); this.sticks = { grip: new Many(g, s.grip, 4, { roughness: 0.5 }), rod: new Many(g, s.rod, 8, { material: new T.MeshStandardMaterial({ color: '#d2a75c', metalness: 0.9, roughness: 0.28 }) }), head: new Many(g, s.head, 4, { roughness: 0.6 }) }; this.seats = SEATS.map(() => ({ k: 0, ready: false, tip: null, hand: null, spin: 0, dip: 0 })); for (let i = 0; i < 4; i++) this.sticks.grip.color(i, '#33262c');
    this.left = SEATS.map(() => { const h = new Hands({ L: [-0.345, TOP + 0.022, 0.520], R: [0.9, 1, 0.5] }, { shoulders: [-0.165, 0.165], look: [0, 0.80, 0.20] }); return h; });
  }
  set3(n) { if (!this.sets.has(n)) { const g = bowlSet(n); this.sets.set(n, g); this.group.add(g); } for (const [k, g] of this.sets) g.visible = k === n; }

  // ==== settings -> picture and sound ====
  get rim() { return CUSHION + LOOKS[this.state.get('set')].rim; }
  params() { const p = {}; for (const k of GEAR.knobs) p[k.id] = this.state.get(k.id); return p; }
  changed(fields) {
    const S = this.state; this.p = this.params(); for (const f of fields) { const k = K[f] || (f === 'breath' && BREATH); if (k && f !== 'breath') this.sound?.param(f, S.get(f)); if (k && !k.steps) this.showKnob(f, (S.get(f) - k.min) / (k.max - k.min)); }
    if (fields.includes('set')) this.set3(S.get('set')); if (fields.includes('stick')) for (let i = 0; i < 4; i++) this.sticks.head.color(i, STICKS[S.get('stick')]);
    const W = (id, text, color) => ({ ...SHOW[id], text, color }); this.words_.show([W('sound', S.get('sound') < 0 ? 'MY OWN' : SOUNDS[S.get('sound')].name.toUpperCase(), '#ffcf86'), W('set', K.set.steps[S.get('set')], '#ffc27a'), W('stick', K.stick.steps[S.get('stick')], '#ffb594')]);
  }
  showKnob(id, u) { const x = this.index[id], c = CTRL[id]; if (!x) return; SEATS.forEach((a, s) => { const p = turn([c.x, PLATE.y, c.z], a); x.m.put(x.n[s], p[0], p[1], p[2], a + knobTurn(u)); }); }
  /** A setting turned by hand: the table is not any more the sound it was. */
  turn(id, v, soft) { const set = { [id]: v }; if (this.state.get('sound') >= 0 && !OPEN.includes(id) && id !== 'breath') set.sound = -1; this.state.set(set, soft); }
  choose(i) { const n = SOUNDS.length; this.state.set(soundFields(((i % n) + n) % n)); }
  /** Bowls that hum by themselves begin when somebody asks for it, not when the studio is opened. */
  forget(d) { for (const i of [1, 2, 3, 4]) d['keep' + i] = 0; return d; }
  data() { return this.state.data(); }
  /** Until the engine is there the music box taps the bowls; it cannot hum. */
  async listen(sound) { this.sound = new Voice(sound, 'bowls', this.params(), { kind: 'musicbox', note: (n) => [60, 67, 72, 76][n - NOTE] }); for (const b of this.b) { b.sent = b.sentHand = -1; } }
  event(name, d, w, ago) {
    if (name === 'hush') { for (let i = 0; i < 4; i++) if (d < 0 || d === i) this.b[i].hush = 0.7; if (w !== this.state.me && d < 0) this.sweep = 1; return; }
    const [i, vel, low, a] = d, b = this.b[i]; if (ago < 1.5) this.sound?.noteOn(NOTE + i, vel, 0, low); this.glow.strike(i, vel); b.struck = 0; b.hard = vel; b.hush = 0; b.at = a; const pl = this.player(w === this.state.me ? 'me' : w); pl.b = i; pl.a = a; pl.dip = 1; pl.low = low;
  }

  // ==== the mouse, seen from my seat ====
  /** Table -> my seat and back. */
  mine(p) { return turn(p, -SEATS[Math.max(0, this.seat)]); } ours(p) { return turn(p, SEATS[Math.max(0, this.seat)]); }
  at(ray, y) { const t = (y - ray.origin.y) / ray.direction.y; return t > 0 ? [ray.origin.x + ray.direction.x * t, y, ray.origin.z + ray.direction.z * t] : null; }
  /** What is under the mouse: { bowl, zone: 'rim' | 'in' | 'side', a, low } or { c } or null */
  find(ray) {
    let best = null; const rim = this.rim; for (const [y, max] of [[rim, 1.16], [CUSHION + (rim - CUSHION) * 0.5, 1.03], [CUSHION + 0.012, 0.86]]) { const h = this.at(ray, y); if (!h) continue; const p = this.ours(h); for (let i = 0; i < 4; i++) { const x = p[0] - CENTER[i][0], z = p[2] - CENTER[i][1], r = Math.hypot(x, z) / BOWL[i]; if (r > max || (best && best.bowl === i)) continue; const top = y === rim; best ||= { bowl: i, zone: top ? (r < 0.62 ? 'in' : 'rim') : 'side', a: Math.atan2(x, z), low: top ? 0 : clamp((rim - y) / (rim - CUSHION), 0, 1), p: h, r }; } if (best) return best; }
    const h = this.at(ray, PLATE.y + 0.006); if (!h) return null; let far = 9, hit = null; for (const c of CONTROLS) { const dx = Math.abs(h[0] - c.x), dz = Math.abs(h[2] - c.z), room = 0.004; if (c.kind === 'knob' ? Math.hypot(dx, dz) > c.r + 0.010 : dx > c.w / 2 + room || dz > c.d / 2 + room) continue; const d = Math.hypot(dx, dz); if (d < far) { far = d; hit = c; } } if (hit) return { c: hit, p: h };
    return Math.hypot(h[0], h[2]) < R ? { p: h, plate: h[2] > PLATE.z0 && Math.abs(h[0]) < h[2] } : null;
  }
  pointer(type, ray, e) {
    const m = this.mouse; if (type === 'out') { m.in = false; m.over = null; return null; } if (type === 'cancel') { this.release(); return null; }
    if (ray) { m.in = true; m.p = this.at(ray, this.rim); const f = this.find(ray); if ((f?.c?.id ?? f?.bowl) !== (m.over?.c?.id ?? m.over?.bowl) || f?.zone !== m.over?.zone) m.since = this.time; m.over = f; m.ray = { o: ray.origin.toArray(), d: ray.direction.toArray() }; }
    if (type === 'wheel') { const f = m.over, id = f?.c?.kind === 'knob' ? f.c.id : f?.bowl !== undefined ? 'water' + (f.bowl + 1) : null; if (id) { const k = K[id] || BREATH; this.turn(id, this.state.get(id) - clamp(e.delta, -120, 120) / 120 * 0.05 * (k.max - k.min), true); } return null; }
    const H = this.hold; if (type === 'hover') return m.over; if (type === 'down') { this.press(m.over, e); return this.hold; } if (type === 'up') { this.release(); return null; } if (!H) return null;
    if (H.kind === 'rub' && m.p) { const p = this.ours(m.p), x = p[0] - CENTER[H.i][0], z = p[2] - CENTER[H.i][1]; if (Math.hypot(x, z) > BOWL[H.i] * 0.16) { const a = Math.atan2(x, z), d = wrapAngle(a - H.a); H.a = a; H.sum += d; H.way += Math.abs(d); } }
    else if (H.kind === 'turn') { H.raw = clamp(H.raw + ((e.dx || 0) - (e.dy || 0)) / (e.fine ? 900 : 200), 0, 1); H.way += Math.abs(e.dx || 0) + Math.abs(e.dy || 0); this.turn(H.c.id, H.k.min + H.raw * (H.k.max - H.k.min), true); }
    return H;
  }
  press(f, e) {
    this.release(); if (!f) return; const S = this.state, me = this.player('me'); me.dip = 0;
    if (f.bowl !== undefined) {
      if (f.zone === 'in') { this.hold = { kind: 'hand', i: f.bowl }; S.fire('hush', f.bowl); if (S.get('keep' + (f.bowl + 1))) S.set({ ['keep' + (f.bowl + 1)]: 0 }); return; }
      this.hold = { kind: 'rub', i: f.bowl, a: f.a, sum: 0, way: 0, v: 0 }; if (!e.fine) S.fire('tap', [f.bowl, f.zone === 'side' ? 0.8 : 0.55, Math.round(f.low * 100) / 100, Math.round(f.a * 100) / 100]); return;
    }
    const c = f.c; if (!c) return; this.pressed.set(c.id, 1); this.poke(c);
    if (c.kind === 'knob') { if (this.last?.id === c.id && this.time - this.last.t < 0.32) { this.turn(c.id, c.k.default); this.last = null; return; } this.last = { id: c.id, t: this.time }; this.hold = { kind: 'turn', c, k: c.k, raw: (S.get(c.id) - c.k.min) / (c.k.max - c.k.min), way: 0 }; return; }
    this.hold = { kind: 'touch', c }; this.do(c.id);
  }
  do(id) {
    const S = this.state, now = S.get('sound'); if (id === 'before') this.choose(now < 0 ? SOUNDS.length - 1 : now - 1); else if (id === 'next' || id === 'sound') this.choose(now + 1);
    else if (id === 'quiet') this.quiet(); else if (id === 'set' || id === 'stick') this.turn(id, (S.get(id) + 1) % K[id].steps.length); else if (id.startsWith('keep')) this.keep(+id.slice(4) - 1);
  }
  keep(i) { const f = 'keep' + (i + 1); this.state.set({ [f]: this.state.get(f) ? 0 : Math.round(clamp(this.b[i].last, 0.5, 2.2) * 100) / 100 }); }
  quiet() { this.state.set({ keep1: 0, keep2: 0, keep3: 0, keep4: 0 }); this.state.fire('hush', -1); this.sweep = 1; }
  release() { const H = this.hold; this.hold = null; if (!H) return; if (H.c) this.pressed.set(H.c.id, 0); if (H.kind === 'turn') this.state.flush(); if (H.kind === 'rub') this.player('me').low = 0; }
  letGo() { this.release(); this.mouse.in = false; this.mouse.over = null; }
  tap(i, vel = 0.65) { const a = Math.atan2(...((q) => [q[0], q[2]])(turn([0.35, 0, 1], SEATS[Math.max(0, this.seat)]))); this.state.fire('tap', [i, vel, 0, a]); }
  key(code, down) {
    if (code in KEYS) { if (down) this.tap(KEYS[code]); return true; } if (!down) return code in KEEPS; if (code in KEEPS) { this.keep(KEEPS[code]); this.poke(CTRL['keep' + (KEEPS[code] + 1)]); return true; }
    if (code === 'Space') { this.quiet(); this.poke(CTRL.quiet); return true; } if (code === 'ArrowLeft' || code === 'ArrowRight') { const id = code === 'ArrowLeft' ? 'before' : 'next'; this.do(id); this.poke(CTRL[id]); return true; } return false;
  }
  get hint() { return 'Hold the mouse on a rim and go round. Tap: strike. Press inside: quiet. Wheel over a bowl: water. A S D F: strike. 1 to 4: hum by themselves. Space: all quiet. Esc: leave'; }
  words() {
    const m = this.mouse, H = this.hold, S = this.state, pct = (v) => Math.round(v * 100) + ' %';
    if (H?.kind === 'rub') return H.way > 1.2 ? { label: 'BOWL ' + (H.i + 1), value: speedWord(H.v), tip: null } : null; if (H?.kind === 'hand') return { label: 'BOWL ' + (H.i + 1), value: 'quiet', tip: null };
    const f = H?.c ? { c: H.c } : m.in ? m.over : null; if (!f) return null;
    if (f.bowl !== undefined) { const i = f.bowl, w = S.get('water' + (i + 1)); return { label: 'BOWL ' + (i + 1), value: f.zone === 'in' ? (this.b[i].hum > 0.02 || S.get('keep' + (i + 1)) ? 'press: quiet' : w > 0.005 ? 'water ' + pct(w) : 'no water') : this.b[i].hum > 0.02 ? 'hums ' + pct(this.b[i].hum) : 'silent', tip: f.zone === 'in' ? 'Press: a hand stops it. Wheel: more or less water, which makes it lower' : 'Hold and go round and round: it begins to hum. A short tap strikes it' }; }
    const c = f.c; if (!c) return null; const k = c.k || K[c.param]; if (c.kind === 'knob') { const v = S.get(c.id); return { label: k.label, value: k.min < 0 ? (v > 0.05 ? '+' : '') + v.toFixed(1) + ' half steps' : pct(v), tip: k.tip }; }
    if (c.kind === 'show') return { label: c.name, value: c.id === 'sound' ? (S.get('sound') < 0 ? 'My own' : SOUNDS[S.get('sound')].name) : k.steps[S.get(c.id)], tip: c.tip }; if (c.bowl !== undefined) return { label: c.name, value: S.get(c.id) ? 'on' : 'off', tip: c.tip }; return { label: c.name, value: '', tip: c.tip };
  }
  see() { const rim = this.rim, pts = [[0, TOP, 0], [0, PLATE.y, 0.41], [-0.32, PLATE.y, 0.44], [0.32, PLATE.y, 0.44], [0, PLATE.y, 0.56]]; for (const [x, z] of CENTER) pts.push([x, rim, z]); const H = this.hold, m = this.mouse; return { see: pts, mouse: H?.kind === 'rub' ? this.mine([CENTER[H.i][0], rim, CENTER[H.i][1]]) : m.in && m.over ? m.over.p : null }; }
  sit(s) { if (s === this.seat) return; if (s < 0) { this.letGo(); this.state.hand(null); this.players.delete('me'); } this.seat = s; this.near = 0; }
  get running() { return this.b.some((b, i) => this.state.get('keep' + (i + 1)) > 0); }
  stop() { if (this.running || this.b.some((b) => b.hum > 0.01)) this.quiet(); }
  quality(l) { this.level = l; }

  // ==== robots ====
  player(w) { let p = this.players.get(w); if (!p) this.players.set(w, p = { b: -1, a: 0, low: 0, dip: 0, s: 0, at: null, q: -1, c: null, seen: 9 }); return p; }
  poke(c) { if (this.seat < 0) return; const h = this.left[this.seat], at = [c.x, PLATE.y + 0.012, c.z]; h.aim(h.L, at); h.L.tap = 1; h.L.busy = 0.9; h.quiet = 0; h.eyes = [...at]; this.player('me').c = c.id; this.touched = this.time; }
  /** Where the head of a stick is that touches bowl i at angle a. */
  contact(i, a, up = 0, off = GRIP * 0.24) { const r = BOWL[i] + off; return [CENTER[i][0] + Math.sin(a) * r, this.rim + 0.004 + up, CENTER[i][1] + Math.cos(a) * r]; }
  /** The hands of the robot on seat s, as seen from there; who: a friend, or null = me. Also where its stick is. */
  hands(s, who, dt) {
    const pl = this.player(who || 'me'), st = this.seats[s], L = this.left[s], back = (p) => turn(p, -SEATS[s]); st.live = 2; const aside = !who && this.near > 0.4 && !this.hold?.i; let tip;
    if (who) { const h = this.state.hands.get(who)?.v; if (h) { const same = pl.b === h.b && pl.rub; pl.rub = h.b >= 0 && h.q < 0; pl.s = h.s; if (pl.rub) { pl.a = same ? pl.a + h.s * TAU * dt + wrapAngle(h.a - pl.a) * (1 - Math.exp(-7 * dt)) : h.a; pl.b = h.b; } else pl.at = h.p; pl.q = h.q; if (h.c && h.c !== pl.c) { const c = CTRL[h.c]; L.aim(L.L, [c.x, PLATE.y + 0.012, c.z]); L.L.tap = 1; L.L.busy = 0.9; } pl.c = h.c; } else { pl.rub = false; pl.at = null; pl.q = -1; pl.c = null; } }
    else { const H = this.hold, m = this.mouse; pl.rub = H?.kind === 'rub'; if (pl.rub) { pl.b = H.i; pl.a = H.a; pl.s = H.v; } pl.q = H?.kind === 'hand' ? H.i : -1; const p = m.in && m.p && this.near < 0.5 && !(m.over?.c) ? this.ours([m.p[0], this.rim + 0.045, m.p[2]]) : null; pl.at = p && Math.hypot(p[0], p[2]) < 0.42 ? p : null; if (this.time - (this.touched ?? -9) > 0.8 && H?.kind !== 'turn') pl.c = null; if (H?.kind === 'turn') { L.L.goal = [H.c.x - 0.004, PLATE.y + 0.030, H.c.z + 0.006]; L.L.busy = 0.5; L.quiet = 0; } }
    pl.dip = Math.max(0, pl.dip - dt * 3.4); const hit = pl.dip > 0 && !pl.rub ? Math.sin(Math.min(1, (1 - pl.dip) * 1.15 + 0.25) * Math.PI) : 0;
    if (pl.rub) tip = this.contact(pl.b, pl.a, -0.008); else if (pl.dip > 0) tip = this.contact(pl.b, pl.a, 0.012 + 0.075 * (1 - Math.max(0, 1 - Math.abs(pl.dip - 0.86) * 8)) * (0.4 + hit)); else tip = pl.at || turn(aside ? [0.44, this.rim + 0.13, 0.22] : [0.215, this.rim + 0.10, 0.30], SEATS[s]);
    tip = back(tip); const k = pl.rub ? 30 : pl.dip > 0 ? 34 : 12, T_ = st.tip ||= [...tip]; for (let i = 0; i < 3; i++) T_[i] = damp(T_[i], tip[i], k, dt);
    // the hand follows as far as the arm likes; the stick pulls out for bowls on the far side
    const home = aside ? [0.56, 1.03, 0.62] : [0.215, 1.045, 0.600], d = [0, 1, 2].map((i) => home[i] - T_[i]), l = Math.hypot(...d), want = [0, 1, 2].map((i) => T_[i] + d[i] / l * Math.min(l, 0.31)), to = [clamp(want[0], -0.12, aside ? 0.56 : 0.40), clamp(want[1], 0.955, 1.08), clamp(want[2], 0.43, 0.66)], H = st.hand ||= [...home]; for (let i = 0; i < 3; i++) H[i] = damp(H[i], to[i], pl.rub ? 20 : 11, dt);
    const along = [0, 1, 2].map((i) => T_[i] - H[i]), n = Math.hypot(...along), w = along.map((v) => v / n), grip = gripFor('R', [0, 1, 2].map((i) => H[i] + w[i] * 0.285), w); if (pl.q >= 0) { const c = back([CENTER[pl.q][0], this.rim + 0.030, CENTER[pl.q][1]]); L.L.goal = [clamp(c[0], -0.45, 0.2), c[1], clamp(c[2] + 0.05, 0.12, 0.6)]; L.L.busy = 0.4; L.quiet = 0; L.eyes = [...c]; }
    const h = L.update(dt); h.R = { p: grip.p, dir: grip.dir, palm: grip.palm, curl: 0.95, spread: 0.02, press: [0, 0, 0], own: true }; const eye = pl.rub || pl.dip > 0 ? T_ : L.quiet > 1.2 ? T_ : L.eyes; h.look = [eye[0], eye[1] - 0.02, eye[2]]; return h;
  }
  /** main.js asks for the hands only once the robot stands there: then it takes its stick. */
  taken(s) { this.seats[s].ready = 3; }

  // ==== every moment ====
  /** How fast every bowl is circled, by whom ever. Runs also while nothing is drawn. */
  idle(dt) {
    const S = this.state, H = this.hold, t = S.now() / 1000; this.time += dt; if (H?.kind === 'rub') { const v = dt > 0 ? Math.abs(H.sum) / TAU / dt : 0; H.sum = 0; H.v = damp(H.v, Math.min(v, 6), v > H.v ? 9 : 5, dt); if (H.v > 0.4) this.b[H.i].last = damp(this.b[H.i].last, H.v, 2, dt); }
    for (let i = 0; i < 4; i++) {
      const b = this.b[i]; let v = H?.kind === 'rub' && H.i === i ? H.v : 0, hand = H?.kind === 'hand' && H.i === i ? 1 : 0; for (const h of S.hands.values()) { if (h.v.b === i && h.v.q < 0 && S.time - h.at < 0.5) v = Math.max(v, Math.abs(h.v.s)); if (h.v.q === i) hand = 1; }
      const keep = S.get('keep' + (i + 1)); let r = rubs(v); if (keep) r = Math.max(r, rubs(keep) * breathe(t, i, S.get('breath'))); if (b.hush > 0) { b.hush -= dt; hand = 1; } if (hand) r = 0; b.rub = r; b.turns = v || keep; b.hand = hand;
      if (this.sound) { if (Math.abs(r - b.sent) > 0.004 || (r === 0 && b.sent !== 0)) { b.sent = r; this.sound.param('rub' + (i + 1), r); } if (hand !== b.sentHand) { b.sentHand = hand; this.sound.param('hand' + (i + 1), hand); } }
    }
    const l = this.glow.step(dt, this.b.map((b) => b.rub), this.b.map((b) => b.hand), this.p); this.b.forEach((b, i) => { b.hum = l[i] < 0.002 ? 0 : l[i]; b.struck += dt; b.phase = (b.phase + dt * wavesOf(this.p.waves, i)) % 1; b.wave += dt * (5 + 2.2 * wavesOf(this.p.waves, i)); });
    const me = this.players.get('me'); if (this.seat >= 0 && me) S.hand(me.rub ? { b: me.b, a: Math.round(H.a * 100) / 100, s: Math.round(H.v * 100) / 100 * (Math.sign(H.dir || 1)) } : me.q >= 0 ? { b: -1, q: me.q } : me.at ? { b: -1, p: me.at.map((v) => Math.round(v * 100) / 100), c: me.c } : me.c ? { b: -1, p: [0, 1, 0.4], c: me.c } : null);
  }
  update(dt, { seat, away, seen, taken }) {
    const H = this.hold; if (H?.kind === 'rub' && Math.abs(H.sum) > 0.001) H.dir = Math.sign(H.sum); this.idle(dt); this.state.update(dt); for (const w of this.players.keys()) if (w !== 'me' && ![...(taken?.values() || [])].includes(w)) this.players.delete(w);
    // the view leans to the plate while the mouse is there
    if (seat >= 0) { const m = this.mouse, f = m.over, on = m.in && f ? (f.c || f.plate ? 1 : f.bowl !== undefined ? 0 : null) : null; if (!H && on !== null && on !== this.goal && this.time - m.since > 0.22) this.goal = on; if (H?.kind === 'rub') this.goal = 0; this.near = damp(this.near, this.goal || 0, 4.2, dt); const a = VIEWS.bowls, b = VIEWS.plate, k = this.near; for (let i = 0; i < 3; i++) { this.view.eye[i] = lerp(a.eye[i], b.eye[i], k); this.view.look[i] = lerp(a.look[i], b.look[i], k); } this.view.fov = lerp(a.fov, b.fov, k); } else this.goal = 0;
    if (!seen) return; this.draw(dt, away);
  }
  draw(dt, away) {
    const near = away < 6; if (near !== this.close) { this.close = near; for (const m of [this.knobs, this.beads, this.drops, this.rise]) m.mesh.visible = near; }
    const S = this.state, set = S.get('set'), look = LOOKS[set], rim = this.rim, t = this.time, small = away < 7; const A = this.ca = (this.ca || new T.Color(look.glow[0])).lerp(C.set(look.glow[0]), 1 - Math.exp(-3 * dt)), Z = this.cz = (this.cz || new T.Color(look.glow[1])).lerp(C.set(look.glow[1]), 1 - Math.exp(-3 * dt));
    const W = this.water.u, U = this.ripples.u, wl = WATER[set]; W.uT.value = t % 600; W.uC.value.copy(A); U.uA.value.copy(A); U.uZ.value.copy(Z); let sum = 0;
    for (let i = 0; i < 4; i++) {
      const b = this.b[i], beat = 0.78 + 0.22 * Math.cos(b.phase * TAU), l = b.light = b.hum * beat, [x, z] = CENTER[i], f = damp(b.fill ?? 0, S.get('water' + (i + 1)), 5, dt); b.fill = f; sum += l; const rub = this.stickAngle(i); if (rub !== null) b.at = rub;
      const q = 0.10 + 0.90 * f; this.water.mesh.setMatrixAt(i, M.makeScale(BOWL[i] * lerp(wl[1], wl[3], smooth(0, 0.5, q) * 0.6 + q * 0.4), 1, BOWL[i] * lerp(wl[1], wl[3], smooth(0, 0.5, q) * 0.6 + q * 0.4)).setPosition(x, f < 0.004 ? -9 : CUSHION + lerp(wl[0], wl[2], q), z)); W.uB.value[i].set(l, b.struck, b.hard * smooth(3, 0.4, b.struck), b.at);
      U.uL.value.setComponent(i, clamp(l * 1.15 + (b.struck < 1.2 ? 0.5 * b.hard * (1 - b.struck / 1.2) : 0), 0, 1)); U.uP.value.setComponent(i, b.wave % (TAU * 50));
      const shake = l * 0.0012 * Math.sin(t * 71 + i); this.rims.put(i, x + shake, rim, z, 0, BOWL[i] * 1.0, BOWL[i], BOWL[i]).rgb(i, ...this.tint(A, l * 1.5 + 0.7 * b.hard * Math.exp(-b.struck * 5)));
      for (let k = 0; k < 3; k++) { const j = i * 3 + k, u = ((b.run = b.run + (k ? 0 : dt * (0.16 + 0.10 * Math.min(2, b.turns || 0.6)))) + k / 3) % 1, r = BOWL[i] * (1 + 0.42 * u); l > 0.03 && small ? this.rise.put(j, x, rim + 0.012 + 0.125 * u, z, 0, r, r, r).rgb(j, ...this.tint(k % 2 ? Z : A, l * 0.60 * Math.sin(Math.PI * Math.sqrt(u)))) : this.rise.put(j, 0, -9, 0); }
      // the helper, or "follow me" while the mouse rests on a silent rim
      const keep = S.get('keep' + (i + 1)), show = keep ? 1 : this.seat >= 0 && !this.hold && this.mouse.in && this.mouse.over?.bowl === i && this.mouse.over.zone !== 'in' && b.hum < 0.25 ? 0.55 : 0; b.helper = damp(b.helper || 0, show, 6, dt); b.bead += dt * TAU * (keep || BEST);
      for (let k = 0; k < 7; k++) { const j = i * 7 + k, a = b.bead - k * 0.115, s = b.helper * (1 - k * 0.12); s > 0.02 ? this.beads.put(j, x + Math.sin(a) * BOWL[i], rim + 0.007 + 0.003 * Math.sin(a * 3), z + Math.cos(a) * BOWL[i], 0, s, s, s).rgb(j, ...this.tint(C.set(COLORS[i]).lerp(A, 0.4), (k ? 0.9 : 2.2) * (1 - k / 7))) : this.beads.put(j, 0, -9, 0); }
      for (let k = 0; k < 8; k++) { const j = i * 8 + k, on = f > 0.02 && small ? smooth(0.55, 0.95, l) : 0, u = (t * (1.7 + 0.23 * k) + k * 0.37) % 1, n = Math.floor(t * (1.7 + 0.23 * k) + k * 0.37), a = b.at + Math.PI / 4 * (2 * ((k + n) % 4) + 1) + 0.25 * Math.sin(n * 7.1), r = BOWL[i] * wl[3] * (0.80 + 0.12 * Math.sin(n * 3.3)); on > 0.01 ? this.drops.put(j, x + Math.sin(a) * r, CUSHION + lerp(wl[0], wl[2], q) + 0.040 * on * 4 * u * (1 - u), z + Math.cos(a) * r, 0, on, on, on) : this.drops.put(j, 0, -9, 0); }
    }
    this.water.mesh.instanceMatrix.needsUpdate = true; this.moon.material.emissive.copy(A).lerp(Z, 0.3); this.moon.material.emissiveIntensity = 0.16 + 0.75 * Math.min(1, sum * 0.6); this.halo.material.color.copy(A); this.halo.material.opacity = 0.05 + 0.20 * Math.min(1, sum * 0.5); this.halo.scale.setScalar(0.50 + 0.35 * Math.min(1, sum * 0.5)); this.ripples.mesh.visible = sum > 0.004 || this.b.some((b) => b.struck < 1.2);
    // buttons
    const over = this.mouse.in ? this.mouse.over?.c : null; for (const c of CONTROLS) if (c.kind === 'button') { const { m, n } = this.index[c.id], on = c.bowl !== undefined && S.get(c.id) ? 0.85 + 0.25 * this.b[c.bowl].light : 0.12, down = this.pressed.get(c.id) ? 0.5 : 0; n.forEach((i, s) => m.glow(i, on + (s === this.seat ? (over === c ? 0.22 : 0) + down : 0), 14, dt)); }
    // sticks: on their pegs, or in a hand
    for (let s = 0; s < 4; s++) {
      const st = this.seats[s], live = st.live > 0 && st.ready > 0; st.live = Math.max(0, (st.live || 0) - 1); st.ready = Math.max(0, st.ready - 1); st.k = damp(st.k, live ? 1 : 0, live ? 9 : 7, dt); if (st.k < 0.002 && !live) { st.k = 0; st.tip = st.hand = null; }
      const y = TOP + 0.0175, tip0 = [REST[0] * Math.SQRT1_2 * 1.32, y, REST[0] * Math.SQRT1_2 * 1.32], end0 = [REST[1] * Math.SQRT1_2 * 0.92, y - 0.002, REST[1] * Math.SQRT1_2 * 0.92], k = st.k, e = st.tip || tip0, h = st.hand || end0, lift = Math.sin(k * Math.PI) * 0.04;
      const a = turn([0, 1, 2].map((i) => lerp(tip0[i], e[i], k) + (i === 1 ? lift : 0)), SEATS[s]), b = turn([0, 1, 2].map((i) => lerp(end0[i], h[i], k) + (i === 1 ? lift : 0)), SEATS[s]); this.lay(s, b, a);
    }
  }
  tint(c, k) { return [c.r * k, c.g * k, c.b * k]; }
  /** Where a stick touches bowl i right now, or null. */
  stickAngle(i) { for (const p of this.players.values()) if (p.rub && p.b === i) return p.a; return this.state.get('keep' + (i + 1)) ? this.b[i].bead : null; }
  /** A stick from the hand to its head. */
  lay(i, from, to) {
    D.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]); const l = D.length(); Q.setFromUnitVectors(UP, D.multiplyScalar(1 / l)); const { grip, rod, head } = this.sticks, at = (m, n, d, r, len) => { m.mesh.setMatrixAt(n, M.compose(P.set(from[0] + D.x * d, from[1] + D.y * d, from[2] + D.z * d), Q, S.set(r, len, r))); m.mesh.instanceMatrix.needsUpdate = true; };
    at(grip, i, 0, 1, 1); const a = 0.072, b = l - 0.030, mid = a + Math.min((b - a) * 0.5, 0.16); at(rod, i * 2, a, 0.0052, Math.max(0.001, mid - a)); at(rod, i * 2 + 1, mid, 0.0038, Math.max(0.001, b - mid)); at(head, i, l, 1, 1);
  }
}
