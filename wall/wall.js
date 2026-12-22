// BIG TANGLE, the giant cable synth: up to four friends stand side by side at one wall of modules and patch it together.
// This file is what you see and touch. What it is set to lives in state.js, what it sounds like in sound/, the
// places of everything in plan.js. wall/WIRING.md says how the game uses it.
import * as T from '../lib/three.module.min.js';
import { cyl, lathe, rbox } from '../core/geo.js';
import { canvas, glowTex, toTex } from '../core/textures.js';
import { TAU, clamp, damp, smooth } from '../core/util.js';
import { Many, Piano, Screen, knobGeo, knobTurn, words } from '../gear/parts.js';
import { Hands } from '../gear/hands.js';
import { IN, INS, KNOB, KNOBS, MODULES, OUT, OUTS, SCALES, KEYS_OF, fits, KIND } from './modules.js';
import { BOARDS, CONTROLS, CTRL, METERS, NAMEPLATE, PIANO, STATION, STRIP, W, at, outOf, stationX } from './plan.js';
import { SOCKET, printBoard } from './print.js';
import { SIZE, cabinet } from './cabinet.js';
import { Cables } from './cables.js';
import { PATCHES, surprise } from './patches.js';
import { WallState, asParam } from './state.js';
import { why } from './help.js';

export const info = { id: 'tangle', name: 'Big Tangle, the giant cable synth', short: 'Giant cable synth' };
export const PLAYERS = 4, V3 = T.Vector3, NEAR = 1.30, WHOLE = 3.85, FOV = 54;
const V = (...a) => new V3(...a), names = (list) => list.map((c, i) => [c.id, i]), TYPED = ['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU', 'KeyJ', 'KeyK', 'KeyO', 'KeyL', 'KeyP', 'Semicolon', 'Quote'];
const same = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-6);

export class Wall {
  /** @param {object} o  materials: of the room (core/materials.js); state: a WallState, or one is made; color: of this player's cables; fine: sharper printing */
  constructor({ materials, state = new WallState('me'), color = '#27b1c9', fine = true }) {
    this.state = state; this.color = color; this.group = new T.Group(); this.levels = new Float32Array(16 + MODULES.length * 8); this.port = null; this.time = 0; this.station = 1; this.keptPatches = []; this.at = 0; this.mark = 0; this.tip = null; this.say_ = null; this.listeners = [];
    this.group.add(this.body = cabinet(materials)); this.boards = {}; for (const [n, b] of Object.entries(BOARDS)) { const g = this.boards[n] = new T.Group(); g.position.set(0, b.y, b.z); g.rotation.x = b.lean; this.group.add(g); }
    const K = fine ? 1400 : 900; for (const [n, parts] of [['rack', 4], ['desk', 4], ['strip', 4]]) for (const p of printBoard(n, parts, K)) { const m = new T.Mesh(new T.PlaneGeometry(p.w, BOARDS[n].d), new T.MeshStandardMaterial({ map: p.tex, roughness: 0.46, emissive: '#ffffff', emissiveMap: p.tex, emissiveIntensity: 0.27 })); m.rotation.x = -Math.PI / 2; m.position.x = p.x; m.receiveShadow = true; this.boards[n].add(m); }
    this.parts(); this.lights(); this.cables = new Cables(this.group); this.loose = new Map();
    const view = { x: stationX(1), y: 1.465, far: NEAR, lx: 0, ly: 0 }; this.view = { now: { ...view }, to: { ...view }, whole: false, push: 0, rest: 0, from: [0, 0] }; this.camera = { eye: [0, 1.6, 2], look: [0, 1.4, 0], fov: FOV };
    this.mouse = { eye: V(0, 1.5, 3), ray: V(0, 0, -1), k: 0, in: false, over: null, at: null, x: 0, y: 0 }; this.hold = null; this.press = new Map(); this.shot = {}; this.sounding = [new Map(), new Map()];
    this.hands = null; this.reach = new Hands({ L: [0.2, 1.02, 0.42], R: [0.5, 1.02, 0.42] }, { range: [-W / 2, W / 2] });
    const before = state.onChange; state.onChange = (fields, c) => { before?.(fields, c); this.changed(fields, c); }; this.all(); this.stand(1); this.look(1);
  }
  listen(f) { this.listeners.push(f); }

  // ==== what it is made of ====
  parts() {
    const { rack, desk, strip } = this.boards, lists = this.lists = {}; const pick = (kind, board) => CONTROLS.filter((c) => c.kind === kind && c.board === board), index = this.index = {};
    const many = (key, list, geo, parent, o) => { if (!list.length) return null; const m = new Many(parent, geo, list.length, o); lists[key] = { list, m }; names(list).forEach(([id, i]) => { (index[id] ||= {})[key.split('_')[0]] = [m, i]; }); return m; };
    const kg = knobGeo(0.02, 0.0205, 16, { skirt: '#2a221f', ridge: '#191412', cap: '#f6ead0', mark: '#1b1412', side: '#f6ead0' });
    // a socket: a brass nut around a black hole, and a coloured ring that lights up
    const nut = lathe([[0.0122, 0.0002], [0.0112, 0.0052], [0.0088, 0.0066], [0.0052, 0.0052], [0.0052, -0.004]], 22), hole = new T.CircleGeometry(0.0054, 16).rotateX(-Math.PI / 2).translate(0, 0.0012, 0), ring = lathe([[0.0172, 0.0002], [0.0164, 0.0034], [0.0128, 0.0034], [0.0120, 0.0002]], 30);
    this.tiny = []; const metal = new T.MeshStandardMaterial({ color: '#d8b57c', metalness: 0.85, roughness: 0.32, envMapIntensity: 1.6 }), black = new T.MeshBasicMaterial({ color: '#050303' }), dome = new T.SphereGeometry(0.0052, 12, 8, 0, TAU, 0, Math.PI / 2);
    for (const [bn, parent] of [['rack', rack], ['desk', desk]]) {
      const kn = pick('knob', bn); many('knob_' + bn, kn, kg, parent, { roughness: 0.42 });
      const so = [...pick('in', bn), ...pick('out', bn)]; const a = new Many(parent, nut, so.length, { material: metal, cast: false }), b = new Many(parent, hole, so.length, { material: black }); this.tiny.push(a.mesh, b.mesh); many('ring_' + bn, so, ring, parent, { glow: true, roughness: 0.35, cast: false }); so.forEach((c, i) => { a.put(i, c.x, 0, c.z); b.put(i, c.x, 0, c.z); this.index[c.id].ring[0].put(i, c.x, 0, c.z).color(i, SOCKET[c.s.kind]).glow(i, 0.15); });
      const lamps = so.filter((c) => c.kind === 'out'); const lm = new Many(parent, dome, lamps.length, { glow: true, roughness: 0.25, cast: false }); this.tiny.push(lm.mesh); lamps.forEach((c, i) => { lm.put(i, c.x + 0.0245, 0.0004, c.z - 0.0125).color(i, '#ff7a2a'); this.index[c.id].lamp = [lm, i]; }); this.lampList = [...(this.lampList || []), ...lamps.map((c, i) => ({ m: lm, i, n: 16 + OUT[c.socket].n, kind: c.s.kind, v: 0 }))];
      const bu = pick('button', bn); many('button_' + bn, bu, rbox(0.036, 0.011, 0.022, 0.004, 2).translate(0, 0.0045, 0), parent, { glow: true, roughness: 0.35, cast: false }); bu.forEach((c, i) => this.index[c.id].button[0].put(i, c.x, 0, c.z).color(i, '#f0dfb8'));
    }
    const cells = pick('cell', 'desk'); this.cellM = {}; for (const [type, d] of [['steps', 0.045], ['rhythm', 0.057]]) { const l = cells.filter((c) => c.m.type === type), m = many('cell_' + type, l, rbox(0.0385, 0.012, d, 0.005, 2).translate(0, 0.005, 0), desk, { glow: true, roughness: 0.36, cast: false }); l.forEach((c, i) => m.put(i, c.x, 0, c.z)); }
    const bars = pick('bar', 'desk'); many('bar', bars, new T.BoxGeometry(1, 0.0016, 1).translate(0, 0.0008, 0), desk, { glow: true, cast: false }); many('cap', bars, rbox(0.036, 0.013, 0.014, 0.004, 2).translate(0, 0.0065, 0), desk, { glow: true, roughness: 0.3, cast: false });
    this.pianos = [0, 1].map((k) => new Piano(desk, { from: PIANO.from, count: PIANO.count, x: (k ? stationX(3) : stationX(0)) - 0.186, y: 0.013, z: PIANO.z, unit: PIANO.unit, length: PIANO.length, glow: '#ffb45c' })); this.pianos.forEach((p, k) => { p.show(PIANO.from + 12); for (const c of p.controls) { const id = `key${k}:${c.pitch}`; CTRL[id] ||= { ...c, id, desk: k, board: 'desk' }; } }); this.pianoKeys = [0, 1].map((k) => this.pianos[k].controls.map((c) => CTRL[`key${k}:${c.pitch}`]));
    // the strip: big buttons with words on them
    const sheet = words([...STRIP.map((s) => s[1]), 'IN KEY'], { w: 256, h: 104, size: 58, cols: 4 }), tints = { run: '#5fd07a', prev: '#efe1c2', next: '#efe1c2', surprise: '#ff9440', undo: '#efe1c2', why: '#ffd957', clear: '#e8674a', keep: '#7fd3df', inkey: '#8fd06a' }; this.tints = tints;
    for (const [id, label, , w] of [...STRIP, ['inkey', 'IN KEY', 0, 0.062]]) { const l = CONTROLS.filter((c) => c.cmd === id), t = Math.min(w * 0.92, 0.104), m = many('cmd_' + id, l, rbox(w, 0.016, 0.052, 0.006, 2).translate(0, 0.005, 0), strip, { glow: true, roughness: 0.4, cast: false, labels: { map: sheet.map, rect: [0, 0, t, t * 104 / 256] } }); l.forEach((c, i) => m.put(i, c.x, 0, c.z).color(i, tints[id]).cell(i, sheet.cell(label), '#2a1b14')); }
    const share = (w, xs, o) => { const s = new Screen(strip, w, 0.052, { px: 2000, bright: 1.9, ...o }); s.mesh.position.set(xs[0], 0.0045, 0); for (const x of xs.slice(1)) { const m = s.mesh.clone(); m.position.x = x; strip.add(m); } const f = new T.Mesh(rbox(w + 0.008, 0.008, 0.060, 0.004, 2), new T.MeshStandardMaterial({ color: '#1b1411', roughness: 0.6 })); for (const x of xs) { const q = f.clone(); q.position.set(x, 0, 0); strip.add(q); } return s; }, ofAll = (x) => [0, 1, 2, 3].map((s) => stationX(s) + x);
    this.nameS = share(NAMEPLATE.w, ofAll(NAMEPLATE.x)); this.keyS = share(0.046, ofAll(0.409), { color: '#9fe07a' }); this.moodS = share(0.104, ofAll(0.491), { color: '#9fe07a' });
    // needles
    const nd = new T.BoxGeometry(0.0022, 0.0012, 1).translate(0, 0.004, -0.5), nm = this.needles = new Many(rack, nd, METERS.length, { cast: false, material: new T.MeshBasicMaterial({ color: '#2a1512' }) }), hub = new Many(rack, cyl(0.008, 0.009, 0.007, 16), METERS.length, { roughness: 0.5 }); this.meter = METERS.map((m, i) => { hub.put(i, m.x, 0.0035, m.z + m.d * 0.40, 0, m.w * 5, 1, m.w * 5).color(i, '#1d1512'); return { ...m, v: 0, s: 0 }; }); void nm;
    // plugs at both ends of every cable
    const plug = lathe([[0.0062, -0.002], [0.0095, 0.004], [0.0105, 0.010], [0.0105, 0.030], [0.0088, 0.042], [0.0072, 0.060], [0.0066, 0.066], [0, 0.066]].map(([r, y]) => [r, y]), 16); this.plugs = new Many(this.group, plug, 360, { roughness: 0.38 }); this.plugs.mesh.count = 0; this.plugs.mesh.renderOrder = 4;
  }
  lights() { // the lamps on top: a warm shine on wood and panels; SHOW ME: an arrow; friends: rings around what they hold
    const m = new T.MeshBasicMaterial({ map: glowTex(1.3), color: new T.Color('#ffa65a'), transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.14 }); for (const [x] of this.body.userData.lamps) for (const [w, h, y, z] of [[1.7, 1.9, 2.16, 0.0025], [0.9, 0.16, 2.592, 0.089]]) { const q = new T.Mesh(new T.PlaneGeometry(w, h), m); q.position.set(clamp(x, -W / 2 + w / 2, W / 2 - w / 2), y, z); q.renderOrder = 2; this.group.add(q); }
    const brass = (x) => { const g = x.createLinearGradient(0, 0, 0, 120); g.addColorStop(0, '#f0c878'); g.addColorStop(0.5, '#c8913f'); g.addColorStop(1, '#a8752e'); x.fillStyle = g; }, plate = canvas(1400, 120, (x) => { brass(x); x.beginPath(); x.roundRect(2, 2, 1396, 116, 26); x.fill(); x.strokeStyle = '#6b4319'; x.lineWidth = 5; x.beginPath(); x.roundRect(12, 12, 1376, 96, 18); x.stroke(); x.fillStyle = '#3a2010'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 82px "Trebuchet MS","Segoe UI",sans-serif'; x.letterSpacing = '26px'; x.fillText('BIG TANGLE', 713, 65); for (const a of [44, 1356]) { x.beginPath(); x.arc(a, 60, 9, 0, 7); x.fill(); } }), way = canvas(1400, 170, (x) => { brass(x); const arrow = (d) => { x.beginPath(); x.moveTo(4 + d * 1.5, 85); x.lineTo(130 + d * 0.4, 4 + d * 1.3); x.lineTo(1396 - d, 4 + d); x.lineTo(1396 - d, 166 - d); x.lineTo(130 + d * 0.4, 166 - d * 1.3); x.closePath(); }; x.lineJoin = 'round'; arrow(0); x.fill(); arrow(13); x.strokeStyle = '#6b4319'; x.lineWidth = 5; x.stroke(); x.fillStyle = '#3a2010'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 84px "Trebuchet MS","Segoe UI",sans-serif'; x.letterSpacing = '9px'; x.fillText('PLAY IT ON THE FRONT', 752, 90); });
    // the name in front; on the back an arrow to the open end of the wall, because people come by there first
    for (const [c, h, p, r] of [[plate, 0.084, [0, 2.592, 0.0865], 0], [way, 0.119, [stationX(2), 2.365, SIZE.back + 0.008], Math.PI]]) { const pt = toTex(c, { repeat: false }), q = new T.Mesh(new T.PlaneGeometry(0.98, h), new T.MeshStandardMaterial({ map: pt, transparent: true, metalness: 0.35, roughness: 0.42, emissive: '#ffffff', emissiveMap: pt, emissiveIntensity: 0.22 })); q.position.set(...p); q.rotation.y = r; this.group.add(q); }
    this.arrow = new T.Group(); const a = new T.Mesh(new T.ConeGeometry(0.030, 0.062, 4).rotateX(Math.PI).translate(0, 0.031, 0), new T.MeshBasicMaterial({ color: new T.Color('#ffe04a').multiplyScalar(1.6), depthTest: false, transparent: true })); a.renderOrder = 20; this.arrow.add(a); this.arrow.visible = false; this.group.add(this.arrow);
    this.halo = new Many(this.group, new T.TorusGeometry(1, 0.13, 10, 40).rotateX(Math.PI / 2), 12, { glow: true, cast: false }); this.halo.mesh.renderOrder = 7; for (let i = 0; i < 12; i++) this.halo.put(i, 0, -9, 0);
  }

  // ==== settings -> picture and sound ====
  changed(fields, c) {
    let cables = false; for (const f of fields) { const p = asParam(f, this.state.get(f)); if (p) this.port?.param(p[0], p[1]); if (f[0] === 'k') this.show(f.slice(2)); else if (f[0] === 'c') cables = true; else if (f[0] === 'h') this.sing(); else if (f === 'start') this.beat(); }
    if (fields.includes('k:clock.run') && this.state.knob('clock.run')) { this.port?.wake?.(); this.beat(); } if (fields.includes('k:clock.own')) this.beat(); if (cables) this.wires(); if (cables || fields.length > 20) this.help = null; for (const f of this.listeners) f(fields, c);
  }
  /** The sound: { param(id, value), noteOn(pitch, vel), noteOff(pitch), wake() }. Gets everything at once. */
  plug(port) { this.port = port; for (const k of KNOBS) port.param(k.id, this.state.knob(k.id)); for (const s of INS) port.param(...asParam('c:' + s.id, this.state.cable(s.id))); this.sounding = [new Map(), new Map()]; this.sing(); this.beat(); }
  beat() { this.port?.param('own.at', this.state.position()); this.beaten = this.time; }
  /** Keys that anybody holds down, as notes for the sound. */
  sing() { for (const d of [0, 1]) { const now = this.state.down(d), was = this.sounding[d]; for (const p of was.keys()) if (!now.has(p)) this.port?.noteOff(p + d * 128); for (const [p, v] of now) if (!was.has(p)) this.port?.noteOn(p + d * 128, v); this.sounding[d] = now; } }
  all() { for (const k of KNOBS) this.show(k.id); this.wires(); this.sing(); }
  show(id) {
    const v = this.state.knob(id), ix = this.index[id], k = KNOB[id], u = (v - k.min) / (k.max - k.min); if (id === 'clock.run') for (let i = 0; i < 4; i++) this.lists.cmd_run.m.glow(i, v ? 0.75 : 0); if (id === 'key.on') for (let i = 0; i < 4; i++) this.lists.cmd_inkey.m.glow(i, v ? 0.55 : 0); if (!ix) return; const c = CTRL[id];
    if (ix.knob) ix.knob[0].put(ix.knob[1], c.x, 0, c.z, knobTurn(u), c.r / 0.02, 1.15, c.r / 0.02); if (ix.button) ix.button[0].glow(ix.button[1], v ? 0.8 : 0).color(ix.button[1], v ? '#ffb347' : '#d9c8a2');
    if (ix.cell) { const beat = c.i % 4 === 0; ix.cell[0].color(ix.cell[1], v === 2 ? '#ff6a2c' : v === 1 ? '#ffc04a' : beat ? '#8a7b5e' : '#5d5342'); this.cellGlow = true; } if (ix.bar) { const z = c.z + c.d / 2 - 0.012 - u * (c.d - 0.024), on = this.state.knob('steps.b' + c.i) > 0; ix.cap[0].put(ix.cap[1], c.x, 0, z).color(ix.cap[1], on ? '#ffd27a' : '#a8987a'); ix.bar[0].put(ix.bar[1], c.x, 0, (z + c.z) / 2, 0, 0.026, 1, Math.max(0.001, Math.abs(z - c.z))).color(ix.bar[1], on ? '#e0912c' : '#6b5c40'); }
    if (id.startsWith('steps.b')) this.show('steps.n' + id.slice(7));
  }
  end(id) { const c = CTRL[id]; return { p: at(c.board, c.x, c.z), n: outOf(c.board) }; }
  wires() { // one rope for every socket that has a cable
    const now = new Set(); for (const s of INS) { const v = this.state.cable(s.id); if (!v) continue; const key = s.id; now.add(key); const h = this.hold; if (h?.kind === 'cable' && h.old === s.id) { this.cables.drop(key); continue; } const r = this.cables.set(key, this.end('<' + v[0]), this.end('>' + s.id), v[1]); if (r) { r.from = v[0]; r.into = s.id; } }
    for (const r of [...this.cables.list]) if (!r.loose && !now.has(r.key)) this.cables.drop(r.key); this.plugged = null;
  }

  // ==== the mouse. The game hands over the ray (in the world) and what happens ====
  local(ray) { this.group.updateWorldMatrix(true, false); const m = this.inv = (this.inv || new T.Matrix4()).copy(this.group.matrixWorld).invert(); return { o: ray.origin.clone().applyMatrix4(m), d: ray.direction.clone().transformDirection(m) }; }
  /** Where does the ray meet the wall? { board, x, z, p } */
  meet(r, h = 0.010) { let best = null; for (const [n, b] of Object.entries(BOARDS)) { const N = outOf(n), P = at(n, 0, 0, h), dn = r.d.y * N[1] + r.d.z * N[2]; if (dn > -0.02) continue; const t = ((P[1] - r.o.y) * N[1] + (P[2] - r.o.z) * N[2]) / dn; if (t < 0 || (best && t > best.t)) continue; const p = r.o.clone().addScaledVector(r.d, t), z = (p.z - b.z) * Math.cos(b.lean) - (p.y - b.y) * Math.sin(b.lean); if (Math.abs(p.x) < W / 2 + 0.02 && Math.abs(z) < b.d / 2 + 0.008) best = { board: n, x: p.x, z, p, t }; } return best; }
  /** What is there? ends: only these kinds of sockets, with a generous reach (for a cable in the hand) */
  find(m, ends = null) {
    if (!m) return null; let best = null, far = 9; if (ends) { for (const c of CONTROLS) if (c.board === m.board && ends.includes(c.kind)) { const d = Math.hypot(m.x - c.x, m.z - c.z); if (d < 0.052 && d < far) { far = d; best = c; } } return best; }
    if (m.board === 'desk') for (const k of [0, 1]) { const x = m.x - this.pianos[k].x; if (x < 0 || x > this.pianos[k].width || m.z < PIANO.z || m.z > PIANO.z + PIANO.length) continue; let w = null; for (const c of this.pianoKeys[k]) if (Math.abs(m.x - c.x) <= c.w / 2 + 0.0008 && Math.abs(m.z - c.z) <= c.d / 2 && (!w || c.black || c.h > w.h)) w = c; return w; }
    for (const c of CONTROLS) if (c.board === m.board) { const dx = Math.abs(m.x - c.x), dz = Math.abs(m.z - c.z), s = c.kind === 'in' || c.kind === 'out', room = s ? 0.026 : 0.0035; if (s || c.kind === 'knob' ? Math.hypot(dx, dz) > (s ? room : c.r * 1.2 + room) : dx > c.w / 2 + room || dz > c.d / 2 + room) continue; const d = Math.hypot(dx / c.w, dz / c.d); if (d < far) { far = d; best = c; } } return best;
  }
  /** type: 'hover' 'down' 'move' 'up' 'cancel' 'wheel' 'out'; ray: T.Ray in the world; e: { x, y (place on the screen, -1 to 1), dx, dy (pixels moved), delta (wheel), fine }. @returns the control under the mouse */
  pointer(type, ray, e = {}) {
    const M = this.mouse; if (type === 'out') { M.in = false; M.over = null; return null; } if (type === 'cancel') { this.release(true); return null; }
    if (type === 'wheel') { this.zoom(e.delta || 0); return null; } if (ray) { const r = this.local(ray); M.eye.copy(r.o); M.ray.copy(r.d); M.at = this.meet(r); M.in = true; M.x = e.x ?? M.x; M.y = e.y ?? M.y; }
    const H = this.hold; if (type === 'hover') { M.over = this.find(M.at); return M.over; } if (type === 'down') { this.down(this.find(M.at), e); return this.hold?.c || null; } if (type === 'up') { this.release(); M.over = this.find(M.at); return null; }
    if (!H) return null; const S = this.state;
    if (H.kind === 'view') { const s = this.view.now.far / NEAR * 0.00150; this.view.to.x -= (e.dx || 0) * s; this.view.to.y += (e.dy || 0) * s; this.view.now.x = this.view.to.x; this.view.now.y = this.view.to.y; this.keepIn(); }
    else if (H.kind === 'turn') { const k = H.c.k; H.raw = clamp(H.raw + ((e.dx || 0) - (e.dy || 0)) / (e.fine ? 900 : 190) * (k.steps ? 1.25 : 1), 0, 1); H.moved = (H.moved || 0) + Math.abs(e.dx || 0) + Math.abs(e.dy || 0); S.turn(H.id, k.min + H.raw * (k.max - k.min)); }
    else if (H.kind === 'paint') { const c = this.find(M.at); if (c && c.kind === H.c.kind && c.m === H.c.m && (c.row ?? 0) === (H.c.row ?? 0)) this.paint(c, H.value); else if (H.c.kind === 'bar' && M.at) { const near = CONTROLS.find((q) => q.kind === 'bar' && Math.abs(q.x - M.at.x) < 0.0246); if (near) this.paint(near); } }
    else if (H.kind === 'piano') { const c = this.find(M.at); if (c?.kind === 'piano' && c.id !== H.c.id) { S.note(H.c.desk, H.c.pitch, 0); H.c = c; S.note(c.desk, c.pitch, this.force(c)); this.poke(c); } }
    else if (H.kind === 'cable') this.carry(); return H.c || null;
  }
  force(c) { return clamp(0.45 + 0.55 * ((this.mouse.at?.z ?? c.z) - (c.z - c.d / 2)) / c.d, 0.3, 1); }
  down(c, e) {
    const S = this.state; this.release(); if (!c) { this.hold = { kind: 'view' }; return; } this.press.set(c.id, 1); this.help = null;
    if (c.kind === 'knob' || c.kind === 'pick') { const id = c.param || c.id, k = KNOB[id], now = this.time; if (c.kind === 'knob' && this.last?.id === id && now - this.last.t < 0.32) { S.turn(id, k.default); this.last = null; return; } this.last = { id, t: now }; this.hold = { kind: 'turn', c, id, raw: (S.knob(id) - k.min) / (k.max - k.min), moved: 0 }; S.hand(id, null); }
    else if (c.kind === 'button') { this.hold = { kind: 'touch', c }; const k = KNOB[c.id]; if (c.id === 'clock.run') S.run(!S.knob('clock.run')); else S.turn(c.id, k.max > 1 ? (S.knob(c.id) + 1) % (k.max + 1) : 1 - S.knob(c.id)); }
    else if (c.kind === 'cell') { const v = e.fine ? 0 : (S.knob(c.id) + 1) % 3; this.hold = { kind: 'paint', c, value: v }; this.paint(c, v); } else if (c.kind === 'bar') { this.hold = { kind: 'paint', c }; this.paint(c); S.hand(c.id, null); }
    else if (c.kind === 'piano') { this.hold = { kind: 'piano', c }; S.note(c.desk, c.pitch, this.force(c)); } else if (c.kind === 'cmd') { this.hold = { kind: 'touch', c }; this.do(c.cmd); }
    else if (c.kind === 'out') this.grab({ from: c.socket, c }); else if (c.kind === 'in') { const v = S.cable(c.socket); this.grab(v ? { from: v[0], old: c.socket, c } : { into: c.socket, c }); }
    this.poke(c);
  }
  paint(c, v) { const S = this.state; if (c.kind === 'bar') { const u = clamp((c.z + c.d / 2 - 0.012 - this.mouse.at.z) / (c.d - 0.024), 0, 1), n = SCALES[S.knob('key.scale')].notes.length * 2; S.turn(c.id, Math.round(u * n) / n); if (!S.knob('steps.b' + c.i)) S.turn('steps.b' + c.i, 1); } else if (S.knob(c.id) !== v) S.turn(c.id, v); }
  // ---- cables in the hand ----
  grab(h) { this.hold = { kind: 'cable', ...h }; const r = h.old && this.cables.by.get(h.old); this.lit = null; if (r) { this.cables.rename(h.old, 'mine'); r.loose = true; } this.carry(true); }
  /** The free end follows the mouse, and jumps into a socket that is near. */
  carry(first) {
    const h = this.hold, M = this.mouse, want = h.from ? 'in' : 'out', c = this.find(M.at, [want]), stay = h.from ? '<' + h.from : '>' + h.into; h.target = c; let free;
    if (c) free = this.end(c.id); else { const p = M.at ? M.at.p.clone().addScaledVector(M.ray, -0.075) : M.eye.clone().addScaledVector(M.ray, Math.min(1.6, (M.eye.z - 0.10) / Math.max(0.2, -M.ray.z))), n = M.at ? outOf(M.at.board) : [0, 0.3, 0.9]; free = { p: [p.x, p.y, p.z], n }; } if (!same(h.at || [], free.p)) { h.at = free.p; h.n = free.n; }
    const r = this.cables.set('mine', h.from ? this.end(stay) : { p: h.at, n: h.n }, h.from ? { p: h.at, n: h.n } : this.end(stay), this.color); if (r) { r.loose = true; r.from = h.from; r.into = h.into; } this.state.hand(null, { from: h.from || null, into: h.from ? null : h.into, x: h.at[0], y: h.at[1], z: h.at[2], color: this.color });
  }
  release(cancel = false) {
    const h = this.hold; if (!h) return; this.hold = null; const S = this.state; if (h.c) this.press.set(h.c.id, 0);
    if (h.kind === 'cable') { const t = cancel ? null : h.target, r = this.cables.by.get('mine'), into = h.from ? t?.socket : h.into, from = h.from || t?.socket; S.hand(null, null);
      if (cancel) { this.cables.drop('mine'); } else if (into && from) { if (r) { this.cables.drop(into); this.cables.rename('mine', into); r.loose = false; } if (h.old && h.old !== into) S.replug(from, h.old, into, this.color); else if (!(h.old === into)) S.plug(from, into, this.color); this.spark = { id: '>' + into, t: this.time }; } else { this.cables.drop('mine'); if (h.old) S.unplug(h.old); } this.wires(); return; }
    if (h.kind === 'turn') { if (h.c.kind === 'pick' && h.moved < 4) S.turn(h.id, (S.knob(h.id) + 1) % (KNOB[h.id].max + 1)); S.flush(); } if (h.kind === 'piano') S.note(h.c.desk, h.c.pitch, 0); S.hand(null, null);
  }
  letGo() { this.release(true); for (const c of [...(this.typing || [])]) this.key(c, false); this.state.letGo(); this.mouse.in = false; this.mouse.over = null; }

  // ==== the big buttons ====
  do(cmd) {
    const S = this.state, list = [...PATCHES, ...this.keptPatches];
    if (cmd === 'run') S.run(!S.knob('clock.run')); else if (cmd === 'inkey') S.turn('key.on', 1 - S.knob('key.on')); else if (cmd === 'undo') { const k = S.undo(); this.say(k ? 'Took that back' : 'Nothing left to take back'); }
    else if (cmd === 'prev' || cmd === 'next') { const i = list.findIndex((p) => p.name === S.get('name')); this.patch(list[((i < 0 ? (cmd === 'next' ? -1 : 0) : i) + (cmd === 'next' ? 1 : -1) + list.length) % list.length]); }
    else if (cmd === 'surprise') { const n = Math.floor(Math.random() * 1e9); this.patch(surprise(n), 'surprise'); } else if (cmd === 'clear') { this.say(S.takeAllOut().length ? 'All cables are out. UNDO brings them back' : 'There is no cable to take out'); }
    else if (cmd === 'why') this.showMe(); else if (cmd === 'keep') { const n = Math.max(0, ...this.keptPatches.map((p) => +/^MINE (\d+)/.exec(p.name)?.[1] || 0)) + 1, p = S.patch(`MINE ${n}`); this.keptPatches.push(p); if (this.keptPatches.length > 40) this.keptPatches.shift(); S.do('name', { name: p.name }, { undo: false }); this.onKeep?.(this.keptPatches); this.say(`Kept as ${p.name}. Find it with the arrows`); }
  }
  patch(p, kind) { this.state.load(p, kind); if (!this.state.knob('clock.run')) this.state.run(true); }
  say(t) { this.said = { t, till: this.time + 3.2 }; }
  showMe() { const loud = Math.max(this.levels[0], this.levels[1]), w = why(this.state, (id) => this.levels[16 + OUT[id].n], loud); const id = w.at === null ? `key${w.desk ? 1 : 0}:60` : ['run', 'surprise'].includes(w.at) ? `${w.at}@${this.station}` : w.at; this.help = { ...w, id, till: this.time + 9 }; this.goTo(CTRL[id]); this.said = { t: w.text, till: this.time + 9 }; return this.help; }

  // ==== keys ====
  key(code, down, e = {}) {
    const S = this.state, desk = this.station < 2 ? 0 : 1, i = TYPED.indexOf(code); this.typing ||= new Set(); this.typedAs ||= new Map();
    if (i >= 0) { if (down) { if (this.typing.has(code)) return true; const p = PIANO.from + 12 + i; this.typing.add(code); this.typedAs.set(code, [desk, p]); S.note(desk, p, 0.8); this.poke(CTRL[`key${desk}:${p}`]); } else if (this.typing.delete(code)) { const [d, p] = this.typedAs.get(code); S.note(d, p, 0); } return true; }
    if (!down) return false; const m = /^Digit([1-4])$/.exec(code); if (m) { this.stand(+m[1] - 1); this.look(+m[1] - 1); return true; }
    const C = { Space: 'run', KeyR: 'surprise', KeyZ: 'undo', KeyV: 'why', Comma: 'prev', Period: 'next' }[code]; if (C) { this.do(C); return true; } if (code === 'KeyC') { this.thin = this.thin ? 0 : 1; this.say(this.thin ? 'Cables see-through (C)' : 'Cables solid (C)'); return true; } if (code === 'Digit5' || code === 'Tab') { this.view.whole ? this.look(this.station) : this.whole(); return true; }
    if (code === 'ArrowLeft' || code === 'ArrowRight') { this.look(clamp(Math.round(this.view.to.x / STATION + 1.5) + (code === 'ArrowRight' ? 1 : -1), 0, 3)); return true; } if (code === 'ArrowUp' || code === 'ArrowDown') { this.view.to.y += code === 'ArrowUp' ? 0.35 : -0.35; this.keepIn(); return true; } return false;
  }
  get repeats() { return ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']; }

  // ==== where the camera is ====
  /** My place at the wall, 0 to 3 from the left. */
  stand(s) { this.station = s; this.place = Wall.placeAt(s); }
  /** Where the robot of the player at place s stands: a little to the left, so that the camera looks past it. */
  static placeAt(s) { return { x: stationX(s) - (s ? 0.66 : 0.54), z: 0.98, heading: Math.PI }; }
  look(s) { const t = this.view.to; this.view.whole = false; t.x = stationX(s); t.y = 1.465; t.far = NEAR; }
  whole() { const t = this.view.to; this.view.whole = true; t.x = 0; t.y = 1.45; t.far = WHOLE; }
  zoom(d) { const t = this.view.to; t.far = clamp(t.far * Math.exp(clamp(d, -240, 240) * 0.0011), 0.62, WHOLE); if (d < 0 && this.mouse.at) { t.x += (this.mouse.at.p.x - t.x) * 0.18; t.y += (this.mouse.at.p.y - t.y) * 0.18; } if (t.far > WHOLE * 0.93) { t.x *= 0.5; t.y += (1.45 - t.y) * 0.5; } this.view.whole = t.far > WHOLE * 0.9; this.keepIn(); }
  keepIn() { const t = this.view.to, k = smooth(NEAR, WHOLE, t.far); t.x = clamp(t.x, -(W / 2 - 0.35) * (1 - k), (W / 2 - 0.35) * (1 - k)); t.y = clamp(t.y, 0.90 + 0.5 * k, 2.32 - 0.8 * k); }
  goTo(c) { if (!c) return; const p = at(c.board, c.x, c.z), t = this.view.to; if (Math.abs(p[0] - t.x) > t.far * 0.55 || Math.abs(p[1] - t.y) > t.far * 0.33) { t.x = p[0]; t.y = c.board === 'rack' ? p[1] : 1.25; this.keepIn(); } }
  frame(dt) {
    const v = this.view, { now, to } = v, M = this.mouse, H = this.hold, near = 1 - smooth(NEAR * 1.2, WHOLE * 0.8, now.far), cable = H?.kind === 'cable';
    // The view never moves by itself while the mouse travels or is on a control. Only a mouse that rests at the upper or lower edge, over nothing, slides it there; the next movement stops it at once. A cable in the hand does the same at all four edges.
    if (Math.abs(M.x - v.from[0]) + Math.abs(M.y - v.from[1]) > 0.008) { v.from = [M.x, M.y]; v.rest = v.push = 0; } else v.rest += dt; if (v.asked !== to.x + 9 * to.y + 99 * to.far) { v.rest = -1e9; v.push = 0; } // keys, wheel or a button sent it somewhere: it goes there and stays until the mouse moves
    const ex = cable && Math.abs(M.x) > 0.84 ? Math.sign(M.x) : 0, ey = near > 0.3 && Math.abs(M.y) > 0.90 ? Math.sign(M.y) : 0, still = Math.abs(to.y - now.y) + Math.abs(to.x - now.x) < 0.004;
    if (!M.in || !(ex || ey) || (H && !cable)) v.push = 0; else if (v.push || (v.rest > (cable ? 0.12 : 0.28) && still && !(cable ? H.target : M.over))) { v.push = Math.min(1, v.push + dt * 4); const s = v.push * dt * now.far / NEAR; to.x += ex * 1.4 * s; to.y = ey ? clamp(to.y + ey * 0.75 * s, Math.min(to.y, 1.06), Math.max(to.y, 1.86)) : to.y; this.keepIn(); now.x = to.x; now.y = to.y; }
    v.asked = to.x + 9 * to.y + 99 * to.far;
    if (!H?.c || cable) for (const k of ['x', 'y', 'far']) now[k] = damp(now[k], to[k], 6.5, dt); // a control in the hand: a view that is still travelling waits
    const { x, y } = now, w = smooth(NEAR, WHOLE, now.far); this.camera.eye = [x + 0.04 * near, y + 0.20 + 0.42 * w, now.far]; this.camera.look = [x, y - 0.02, 0]; this.camera.fov = FOV;
  }

  // ==== who is in the way ====
  /** Places that must stay visible (in the world): the middle and the corners of what I look at, and what the mouse is on. */
  sight() { const { now } = this.view, h = Math.tan(FOV * Math.PI / 360) * now.far * 0.92, w = Math.min(h * 1.7, 2.3), { x, y } = now, out = []; for (const [a, b] of [[0, 0], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, 1], [-0.5, -0.5], [0.5, -0.5], [-0.5, 0.4], [0.5, 0.4], [-0.75, -0.8], [0.75, -0.8], [-1, -0.95], [1, -0.95], [0, -0.9]]) { const px = clamp(x + a * w, -W / 2, W / 2), py = clamp(y + b * h, 0.80, 2.5); out.push(this.group.localToWorld(V(px, py, py < 0.95 ? 0.30 : 0.02))); } const m = this.hold?.at ? V(...this.hold.at) : this.mouse.in && this.mouse.at ? this.mouse.at.p.clone() : null; return { see: out, mouse: m && this.group.localToWorld(m) }; }
  /** Which robots stand between the camera and what the player works on? robots: [{ x, z, y? }...]; eye: T.Vector3 of the camera. @returns [{ robot, amount 0..1 }] amount 1 = covers what the mouse is on */
  inTheWay(eye, robots, me = null) {
    const { see, mouse } = this.sight(), pts = [...see.map((p) => [p, 0.8]), ...(mouse ? [[mouse, 1]] : [])], out = [];
    for (const r of robots) { let most = 0; for (const [p, k] of pts) { const dx = p.x - eye.x, dz = p.z - eye.z, l2 = dx * dx + dz * dz || 1e-6, t = clamp(((r.x - eye.x) * dx + (r.z - eye.z) * dz) / l2, 0, 0.985), y = eye.y + (p.y - eye.y) * t - (r.y || 0), off = Math.hypot(eye.x + dx * t - r.x, eye.z + dz * t - r.z), wide = y > 1.38 ? 0.21 : y > 0.75 ? 0.36 : 0.26; if (y > 1.86 || y < 0) continue; most = Math.max(most, k * (1 - smooth(wide, wide + 0.14, off))); } if (Math.hypot(eye.x - r.x, eye.z - r.z) < 0.6) most = 1; if (most > 0.01 && (r !== me || most > 0)) out.push({ robot: r, amount: most }); } return out;
  }

  // ==== the robot's hands ====
  poke(c) { if (!c) return; const p = at(c.board, c.x, c.z, c.kind === 'piano' ? 0.014 : 0.018); this.reach.poke(this.arm(p), c.kind === 'piano' ? 1.6 : 0.8); }
  arm([x, y, z], s = this.place) { return [clamp(x, s.x - 0.55, s.x + 0.86), Math.min(y, 1.80), z + 0.01]; }
  handsNow(dt) { const h = this.reach, s = this.place, H = this.hold; h.home = { L: [s.x - 0.17, 0.93, 0.50], R: [s.x + 0.20, 0.93, 0.50] }; h.shoulders = [s.x - 0.165, s.x + 0.165]; if (H?.kind === 'cable') h.near(this.arm(H.at)); else if (H?.c && H.kind !== 'view') h.near(this.arm(at(H.c.board, H.c.x, H.c.z, 0.03))); this.hands = h.update(dt); }

  /** The hands of a friend's robot at place s, worked out from what the friend holds. */
  handsOf(w, s, dt) { const all = this.others ||= new Map(), p = Wall.placeAt(s), home = { L: [p.x - 0.17, 0.93, 0.50], R: [p.x + 0.20, 0.93, 0.50] }; let h = all.get(w); if (!h) all.set(w, h = new Hands(home, { range: [-W / 2, W / 2] })); h.home = home; h.shoulders = [p.x - 0.165, p.x + 0.165]; const m = this.state.hands.get(w), c = m?.hold && CTRL[m.hold]; if (m?.cable) h.near(this.arm([m.cable.x, m.cable.y, m.cable.z], p)); else if (c) h.near(this.arm(at(c.board, c.x, c.z, 0.03), p)); else for (const d of [0, 1]) { const now = this.state.holds(d, w).map((q) => q[0]), key = d + now.join(); if (now.length && h.said !== key) { h.said = key; const k = CTRL[`key${d}:${now.at(-1)}`]; if (k) h.poke(this.arm(at('desk', k.x, k.z, 0.014), p), 1.6); } } return h.update(dt); }

  // ==== every picture ====
  /** levels: what WallSynth.look() wrote, or null. seen: false when nobody can see the wall: then only the state goes on. */
  update(dt, levels = null, seen = true, away = 0) {
    const far = away > 9; if (far !== this.far) { this.far = far; for (const m of this.tiny) m.visible = !far; }
    this.time += dt; const S = this.state, L = this.levels; if (levels) L.set(levels); S.update(dt); if (this.time - (this.beaten || 0) > 2 && S.knob('clock.run')) this.beat(); this.frame(dt); this.handsNow(dt); if (!seen) return;
    const M = this.mouse, H = this.hold, lit = (list, id) => list[id]; M.k = damp(M.k, M.in && M.at && !(H?.kind === 'view') ? 1 : 0, 10, dt);
    for (const l of this.lampList) { const raw = L[l.n], to = l.kind === 's' ? clamp(raw * 1.7, 0, 1) : l.kind === 'b' ? (raw > 0.3 ? raw : 0) : clamp(Math.abs(raw) * 0.9, 0, 1); l.v = to > l.v ? to : damp(l.v, to, 14, dt); l.m.glow(l.i, l.v * 1.5); }
    for (const m of this.meter) { const raw = typeof m.src === 'number' ? L[m.src] : L[16 + OUT[m.src].n], to = raw > 1e-4 ? clamp(1 + 20 * Math.log10(raw * 1.25) / 38, 0, 1.06) : 0, a = 190, h = Math.min(dt, 0.04); m.s += ((to - m.v) * a - m.s * 19) * h; m.v += m.s * h; const i = this.meter.indexOf(m), g = -0.88 + clamp(m.v, -0.03, 1.08) * 1.72; this.needles.put(i, m.x, 0.001, m.z + m.d * 0.40, -g, 1, 1, m.d * 0.70); }
    // sockets: calm, or lit because the cable in the hand fits there
    const drag = H?.kind === 'cable', over = drag ? H.target : M.over, src = drag ? (H.from ? OUT[H.from] : IN[H.into]) : null, pulse = 0.5 + 0.5 * Math.sin(this.time * 7), rests = !drag && over && (over.kind === 'in' || over.kind === 'out') ? over : null; if (rests !== this.rests) { this.rests = rests; this.since = this.time; } const alive = this.time - this.since > 0.16 ? rests : null; // only when the mouse rests there, or cables would flicker while it passes
    for (const key of ['ring_rack', 'ring_desk']) { const { list, m } = this.lists[key]; list.forEach((c, i) => { let g = 0.16; if (drag) { const good = c.kind === (H.from ? 'in' : 'out') ? (H.from ? fits(src, c.s) : fits(c.s, src)) : 0; g = c === H.target ? 2.2 : good === 2 ? 1.1 + 1.3 * pulse : good === 1 ? 0.12 : 0; } else if (c === over) g = 1.4; if (this.spark?.id === c.id) g += 2 * Math.max(0, 1 - (this.time - this.spark.t) * 3); if (this.help && (this.help.id === c.id || this.help.from === c.id)) g = 0.6 + 1.2 * pulse; m.glow(i, g, 18, dt); }); }
    void lit; this.steps(dt); this.ropes(dt, alive, drag); this.friends(dt); this.words(); this.buttons(dt);
    for (const k of [0, 1]) { const now = this.sounding[k]; this.pianos[k].update(dt, { has: (p) => now.has(p) }); } this.pointAt(dt, pulse);
  }
  steps(dt) { const L = this.levels, run = this.state.knob('clock.run'), at16 = run ? Math.floor(L[2] + 1e-3) : -1, st = run ? L[4] : -1, len = this.state.knob('steps.len') + 1; for (const key of ['cell_steps', 'cell_rhythm']) { const { list, m } = this.lists[key], now = key === 'cell_steps' ? st : at16 < 0 ? -1 : at16 % 16; list.forEach((c, i) => { const v = this.state.knob(c.id), g = c.i === now ? (v ? 1.5 : 0.5) : v ? 0.22 : 0; m.glow(i, key === 'cell_steps' && c.i >= len ? 0 : g, c.i === now ? 0 : 12, dt); }); } this.lists.bar.list.forEach((c, i) => { this.lists.cap.m.glow(i, c.i === st ? 1.2 : 0.05, c.i === st ? 0 : 10, dt); this.lists.bar.m.glow(i, c.i === st ? 0.8 : 0.1, c.i === st ? 0 : 10, dt); }); }
  buttons(dt) { const S = this.state, over = this.mouse.over?.id; for (const c of CONTROLS) if (c.kind === 'cmd') { const [m, i] = Object.values(this.index[c.id])[0], p = this.press.get(c.id) || 0, was = this.shot[c.id] || 0, now = damp(was, p ? 1 : 0, 26, dt); if (Math.abs(now - was) > 1e-4) { this.shot[c.id] = now; m.put(i, c.x, -0.0055 * now, c.z); } const on = c.cmd === 'run' ? (S.knob('clock.run') ? 0.55 : 0.05) : c.cmd === 'inkey' ? (S.knob('key.on') ? 0.45 : 0) : c.cmd === 'why' && this.help ? 0.6 : 0.04; m.glow(i, on + (over === c.id ? 0.28 : 0), 16, dt); } }
  ropes(dt, alive, drag) { // cables and their plugs
    const L = this.levels, list = this.cables.list, P = this.plugs; for (const r of list) { const src = r.from && OUT[r.from], raw = src ? L[16 + src.n] : 0; r.level = r.loose && !this.hold?.target ? 0.15 : src ? (src.kind === 's' ? clamp(raw * 1.5, 0, 1) : src.kind === 'b' ? (raw > 0.3 ? 1 : 0) : clamp(Math.abs(raw) * 0.5, 0, 0.6)) : 0; const mine = r.loose || (alive && (alive.kind === 'out' ? r.from === alive.socket : r.into === alive.socket)); r.solid = mine || r.friend ? 1 : 0; r.faded = !mine && !r.friend && alive && list.some((q) => (alive.kind === 'out' ? q.from === alive.socket : q.into === alive.socket)) ? 1 : 0; r.fat = (drag || !mine ? 0.0058 : 0.0074) * (1 + 0.45 * smooth(NEAR * 1.15, WHOLE, this.view.now.far)); }
    this.cables.update(dt, this.mouse, this.thin ? 1 : 0); let n = 0; for (const r of list) for (const e of [r.a, r.b]) { if (n >= 358) break; const lean = Math.atan2(e.n[2], e.n[1]); P.put(n, e.p[0], e.p[1], e.p[2], 0, 1, 1, 1, lean + 0.10).color(n, r.color); n++; } P.mesh.count = n;
  }
  friends(dt) { // what the others hold: a ring in their colour, and the loose end of their cable. These never turn see-through.
    let n = 0; const seen = new Set(); for (const [w, h] of this.state.hands) { const col = this.colorOf?.(w) || h.cable?.color || '#efe2c6'; if (h.hold && CTRL[h.hold]) { const c = CTRL[h.hold], p = at(c.board, c.x, c.z, 0.004), r = (c.r || 0.022) * 1.32; this.halo.put(n, ...p, 0, r, r, r, BOARDS[c.board].lean).color(n, col).glow(n, 1.3); n++; }
      const q = h.cable; if (q && (q.from || q.into)) { const key = 'of:' + w; seen.add(key); const f = this.ends ||= new Map(), was = f.get(key) || [q.x, q.y, q.z], now = [q.x, q.y, q.z].map((v, i) => damp(was[i], v, 14, dt)); f.set(key, now); const loose = { p: now, n: [0, 0.3, 0.95] }, r = this.cables.set(key, q.from ? this.end('<' + q.from) : loose, q.from ? loose : this.end('>' + q.into), q.color); if (r) { r.loose = r.friend = true; r.from = q.from; r.into = q.into; } if (n < 11) { this.halo.put(n, now[0], now[1], now[2] + 0.03, 0, 0.022, 0.022, 0.022, Math.PI / 2).color(n, col).glow(n, 1.1); n++; } } if (n > 10) break; }
    for (const r of [...this.cables.list]) if (r.friend && !seen.has(r.key)) { this.cables.drop(r.key); this.ends.delete(r.key); } for (let i = n; i < (this.halos || 0); i++) this.halo.put(i, 0, -9, 0); this.halos = n;
  }
  words() { const S = this.state, t = this.said && this.time < this.said.till ? this.said.t : null, name = S.get('name') || 'EMPTY WALL', n = S.cables().length; if (t) { const w = t.split(' '), a = []; let l = ''; for (const q of w) { if ((l + ' ' + q).length > 34 && l) { a.push(l); l = q; } else l = l ? l + ' ' + q : q; } a.push(l); const h = a.length > 2 ? 0.25 : 0.29; this.nameS.show(a.slice(0, 3).map((q, i) => [q, 0.5, 0.5 + (i - (Math.min(3, a.length) - 1) / 2) * 0.31, h * 0.86])); } else this.nameS.show([[name.toUpperCase(), 0.5, 0.40, 0.44], [`${n} ${n === 1 ? 'cable' : 'cables'}`, 0.5, 0.80, 0.21]]); this.keyS.show([['KEY', 0.5, 0.20, 0.20], [KEYS_OF[S.knob('key.root')], 0.5, 0.63, 0.50]]); this.moodS.show([['MOOD', 0.5, 0.20, 0.20], [SCALES[S.knob('key.scale')].name, 0.5, 0.63, 0.38]]); }
  pointAt(dt, pulse) { const h = this.help; if (h && this.time > h.till) this.help = null; this.arrow.visible = !!this.help; if (!this.help) return; const c = CTRL[h.id], p = at(c.board, c.x, c.z, 0.05); this.arrow.position.set(p[0], p[1] + 0.045 + 0.022 * pulse, p[2] + 0.02); this.arrow.children[0].rotation.y += dt * 2.5; }

  // ==== words for the game ====
  /** What to say about the control under the mouse: { label, value, tip } */
  text(c = this.hold?.c || this.mouse.over) {
    if (!c) return null; const S = this.state; if (c.kind === 'piano') return null; if (c.kind === 'in' || c.kind === 'out') { const m = c.m.title, what = { sound: 'sound', control: 'control', beat: 'beat' }[KIND[c.s.kind]], v = c.kind === 'in' ? S.cable(c.socket) : null, has = v ? `. From ${OUT[v[0]].m.title}, ${OUT[v[0]].label}` : ''; return { label: `${m}: ${c.s.label}`, value: `${what} ${c.kind === 'in' ? 'in' : 'out'}`, tip: c.s.tip + has + (c.kind === 'out' ? '. Drag to pull a cable out of here' : v ? '. Drag to pull the cable out' : '') }; }
    const id = c.param || c.id, k = c.k, v = k && S.knob(id); return { label: c.m ? `${c.m.title}: ${c.label}` : c.label, value: !k ? '' : k.steps ? String(k.steps[v]) : k.min < 0 ? String(Math.round(v * 100)) : String(Math.round((v - k.min) / (k.max - k.min) * 100)), tip: c.tip };
  }
  controlAt(id) { return CTRL[id]; }
  placeOf(c) { return V(...at(c.board, c.x, c.z, 0.008)); }
  get hint() { return 'Drag cables from cream sockets to dark ones. Wheel: closer or further. Drag the wood: move along. Rest at the lower or upper edge: keys, top row. 1 to 4: places, 5: whole wall. Space: run. R: surprise. Z: undo. C: thin cables. Esc: leave'; }
  data() { return { v: 1, state: this.state.patch(), kept: this.keptPatches, own: { own: this.state.knob('clock.own'), tempo: this.state.knob('clock.tempo'), level: this.state.knob('speaker.level') } }; }
  load(d) { if (Array.isArray(d?.kept)) this.keptPatches = d.kept.filter((p) => p && typeof p.name === 'string' && p.knobs && p.cables).slice(-40); if (d?.state?.cables) this.state.load({ ...d.state, knobs: { ...d.state.knobs, 'clock.own': d.own?.own ?? 0, 'clock.tempo': d.own?.tempo ?? 0.35, 'speaker.level': d.own?.level ?? 0.8 } }, 'load'); else this.state.load(PATCHES[0], 'load'); this.state.back.length = 0; }
}
export { SIZE, CTRL, CONTROLS };
