// What the giant cable synth is set to, shared by up to four players. No network and no picture in here.
//
// Everything is a field with a name and a value:
//   k:filter1.cut   a knob, a button, a step         number
//   c:filter1.in    the cable into this socket       null, or [socket it comes from, its colour]
//   h:<player>:0    keys this player holds down      [[pitch, how hard], ...]  (0 left keyboard, 1 right)
//   name            the name of the patch            text
//   start           when RUN was pressed             milliseconds on the clock all friends share
// Every field remembers its stamp: [number, player]. A change carries a number one higher than anything its
// sender has seen. THE RULE when two friends touch the same thing: the higher number wins; with the same number, the
// player whose id comes later in the alphabet. So it does not matter in which order changes arrive, or how often:
// everybody ends up the same. A socket takes one cable, so the later plug pushes the earlier one out.
//
// A change:      { n, w, kind, set: { field: value, ... } }     should arrive (in any order, also twice)
// A hand:        { w, hand: { hold, cable }, sum, n }           may get lost: which knob a friend holds, and
//                                                               where the loose end of a cable is right now
// The hand also carries a check sum of the whole wall. If two friends differ for longer than a moment, they send each
// other all they have, so even lost changes heal by themselves.
// Whoever is silent for 4 seconds lets go of all keys, knobs and loose cables, at every friend's by itself.
import { GLOBAL, IN, INS, KNOB, KNOBS, OUT, fitKnob } from './modules.js';

const SILENT = 4, later = (n, w, r) => n > r.n || (n === r.n && w > r.w);
const hash = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
const okId = (w) => typeof w === 'string' && w.length > 0 && w.length < 64;
/** The value as it may be kept, or undefined for nonsense. */
export function clean(field, v) {
  const id = field.slice(2);
  if (field.startsWith('k:')) return KNOB[id] && Number.isFinite(v) ? fitKnob(KNOB[id], v) : undefined;
  if (field.startsWith('c:')) { if (!IN[id]) return undefined; if (v === null) return null; return Array.isArray(v) && OUT[v[0]] && /^#[0-9a-f]{6}$/i.test(v[1]) ? [v[0], v[1]] : undefined; }
  if (/^h:.+:[01]$/.test(field)) return Array.isArray(v) ? v.filter((q) => Array.isArray(q) && Number.isInteger(q[0]) && q[0] >= 0 && q[0] < 128 && Number.isFinite(q[1])).slice(0, 16).map((q) => [q[0], Math.max(0, Math.min(1, q[1]))]) : undefined;
  if (field === 'start') return Number.isFinite(v) ? v : undefined;
  return field === 'name' ? String(v ?? '').slice(0, 40) : undefined;
}
/** What a new wall is set to. */
export function empty() { const f = { name: '', start: 0 }; for (const k of KNOBS) f['k:' + k.id] = k.default; for (const s of INS) f['c:' + s.id] = null; return f; }
/** Knobs that stay as they are when a patch is loaded. */
export const KEEP = new Set(['clock.run', 'clock.own', 'clock.tempo', 'speaker.level']);

export class WallState {
  constructor(me = 'me') {
    this.me = me; this.n = 0; this.f = new Map(); for (const [k, v] of Object.entries(empty())) this.f.set(k, { v, n: 0, w: '' });
    this.onChange = null; /** (fields, change) after anything has changed */ this.onSend = null; /** (message, mustArrive) what the friends must get */
    this.hands = new Map(); this.friends = new Map(); this.seen = new Map(); this.back = []; this.wait = new Map(); this.time = 0; this.sent = 0; this.mine = { hold: null, cable: null }; this.odd = new Map(); this.told = -9; this.keys = [new Set(), new Set()]; this.total = null;
    /** the clock all friends share, in milliseconds; the studio's tempo; does the studio run */ this.now = () => performance.now(); this.bpm = 100; this.runs = false;
  }
  get(field) { return this.f.get(field)?.v; }
  knob(id) { return this.f.get('k:' + id).v; }
  cable(into) { return this.f.get('c:' + into).v; }
  cables() { const out = []; for (const s of INS) { const v = this.cable(s.id); if (v) out.push({ into: s.id, from: v[0], color: v[1] }); } return out; }

  // ---- changes ----
  /** Take over a change, my own or a friend's. Returns the fields that are different now. */
  apply(c, heard = true) {
    if (!c || !okId(c.w) || !Number.isFinite(c.n) || c.n < 0 || c.n > 1e12 || typeof c.set !== 'object' || !c.set) return [];
    this.n = Math.max(this.n, c.n); if (heard && c.w !== this.me) this.seen.set(c.w, this.time); const out = [];
    for (const [field, raw] of Object.entries(c.set)) {
      const v = clean(field, raw); if (v === undefined) continue; if (field[0] === 'h' && field.slice(2, -2) !== c.w) continue; // nobody holds keys for somebody else
      const r = this.f.get(field); if (r && !later(c.n, c.w, r)) continue; const same = r && JSON.stringify(r.v) === JSON.stringify(v); this.f.set(field, { v, n: c.n, w: c.w }); this.total = null; if (!same) out.push(field);
    }
    if (out.length) this.onChange?.(out, c); for (const d of [0, 1]) if (out.includes(`k:keys${d + 1}.hold`) && !this.knob(`keys${d + 1}.hold`)) this.free(d); return out;
  }
  /** A change of my own. kind: 'plug', 'unplug', 'knob', 'step', 'note', 'patch', ... ; undo: may it be taken back? */
  do(kind, set, { undo = true, join = null } = {}) {
    const was = {}; for (const k of Object.keys(set)) was[k] = this.get(k) ?? null; const c = { n: ++this.n, w: this.me, kind, set }; const out = this.apply(c); if (!out.length) return out;
    if (undo) { const last = this.back[this.back.length - 1]; if (join && last?.join === join && this.time - last.time < 1.5) { last.n = c.n; last.time = this.time; } else { this.back.push({ n: c.n, was, kind, join, time: this.time }); if (this.back.length > 60) this.back.shift(); } }
    if (kind === 'knob' && join) { for (const k of out) this.wait.set(k, c.n); } else { this.flush(); this.onSend?.(c, true); } return out;
  }
  /** While a knob is being turned only its newest place is sent, 20 times a second. */
  flush() { if (!this.wait.size) return; const all = [...this.wait]; this.wait.clear(); for (const [k, n] of all) { const r = this.f.get(k); if (r.w === this.me && r.n === n) this.onSend?.({ n, w: this.me, kind: 'knob', set: { [k]: r.v } }, true); } }
  /** Take back my own last step. What a friend has changed since then stays as the friend left it. Returns its kind, or null. */
  undo() {
    this.flush(); for (;;) {
      const b = this.back.pop(); if (!b) return null; const set = {}; for (const [k, v] of Object.entries(b.was)) { const r = this.f.get(k); if (r.w === this.me && r.n === (b.stamps?.[k] ?? b.n)) set[k] = v; }
      if (!Object.keys(set).length || !this.do('undo', set, { undo: false }).length) continue;
      // these fields carry a new stamp now: my step before this one must know it, or it could not be taken back
      for (const k of Object.keys(set)) for (let i = this.back.length - 1; i >= 0; i--) if (k in this.back[i].was) { (this.back[i].stamps ||= {})[k] = this.n; break; }
      return b.kind;
    }
  }

  // ---- the beat ----
  get tempo() { return this.knob('clock.own') ? 60 + 100 * this.knob('clock.tempo') : this.bpm; }
  /** Where the wall's own beat is, in sixteenths, the same at every friend's. */
  position(now = this.now()) { return Math.max(0, (now - this.get('start')) / 15000 * this.tempo); }
  run(on) { return this.do('run', { 'k:clock.run': on ? 1 : 0, ...(on ? { start: Math.round(this.now()) } : {}) }, { undo: false }); }
  /** Another tempo from here on, without a jump. */
  steady(set, change) { const at = this.position(); change?.(); const own = set['k:clock.own'] ?? this.knob('clock.own'), t = set['k:clock.tempo'] ?? this.knob('clock.tempo'); set.start = Math.round(this.now() - at * 15000 / (own ? 60 + 100 * t : this.bpm)); return set; }
  /** What the studio's clock does. Only one of us writes the new start down, or four would. */
  studio(bpm, runs) { this.runs = runs; if (bpm === this.bpm) return; const first = [...this.seen.keys()].every((w) => this.me < w); if (first && this.knob('clock.run') && !this.knob('clock.own')) this.do('tempo', this.steady({}, () => { this.bpm = bpm; }), { undo: false }); else this.bpm = bpm; }

  turn(id, v) { if (id === 'clock.run') return this.run(v > 0.5); if (id === 'clock.tempo' || id === 'clock.own') return this.do('tempo', this.steady({ ['k:' + id]: v }), { undo: false }); return this.do(id.startsWith('steps.') || id.startsWith('rhythm.') ? 'step' : 'knob', { ['k:' + id]: v }, { join: KNOB[id].steps ? null : 'k:' + id }); }
  plug(from, into, color) { return this.do('plug', { ['c:' + into]: [from, color] }); }
  /** Move the end of a cable from one socket to another, as one step. */
  replug(from, old, into, color) { return old === into ? [] : this.do('plug', { ['c:' + old]: null, ['c:' + into]: [from, color] }); }
  unplug(into) { return this.cable(into) ? this.do('unplug', { ['c:' + into]: null }) : []; }
  takeAllOut() { const set = {}; for (const s of INS) if (this.cable(s.id)) set['c:' + s.id] = null; return Object.keys(set).length ? this.do('all out', set) : []; }
  /** patch: { name, knobs: {id: value}, cables: {into: [from, colour]} }. Says every field, so two friends who load at the same time end up with one whole patch. */
  load(patch, kind = 'patch') {
    const set = { name: patch.name || '' }; for (const k of KNOBS) if (!KEEP.has(k.id) || patch.knobs?.[k.id] !== undefined) set['k:' + k.id] = clean('k:' + k.id, patch.knobs?.[k.id]) ?? k.default; for (const s of INS) set['c:' + s.id] = clean('c:' + s.id, patch.cables?.[s.id] ?? null) ?? null; return this.do(kind, set);
  }
  /** The patch as it stands, to keep it. */
  patch(name = this.get('name')) { const knobs = {}, cables = {}; for (const k of KNOBS) if (!KEEP.has(k.id) && this.knob(k.id) !== k.default) knobs[k.id] = this.knob(k.id); for (const g of GLOBAL) knobs[g.id] = this.knob(g.id); for (const c of this.cables()) cables[c.into] = [c.from, c.color]; return { name, knobs, cables }; }

  // ---- keys ----
  holds(desk, w = this.me) { return this.get(`h:${w}:${desk}`) || []; }
  say(desk, list) { return this.do('note', { [`h:${this.me}:${desk}`]: list }, { undo: false }); }
  /** vel 0 = let go. With HOLD on, keys stay down until new ones are played. */
  note(desk, pitch, vel) {
    const hold = this.knob(`keys${desk + 1}.hold`), keys = this.keys[desk], list = vel > 0 && hold && !keys.size ? [] : this.holds(desk).filter((q) => q[0] !== pitch);
    if (vel > 0) { keys.add(pitch); return this.say(desk, [...list, [pitch, vel]]); } keys.delete(pitch); return hold ? [] : this.say(desk, list);
  }
  free(desk) { const list = this.holds(desk).filter((q) => this.keys[desk].has(q[0])); if (list.length !== this.holds(desk).length) this.say(desk, list); }
  /** I step away from the wall. Held keys (HOLD) go on. */
  letGo() { for (const d of [0, 1]) { this.keys[d].clear(); if (!this.knob(`keys${d + 1}.hold`)) this.free(d); } this.hand(null, null); this.flush(); }
  /** I leave the game. */
  quit() { for (const d of [0, 1]) { this.keys[d].clear(); this.free(d); } this.hand(null, null); this.flush(); }
  /** Every key that is down on a keyboard, whoever holds it. */
  down(desk) { const out = new Map(); for (const [k, r] of this.f) if (k[0] === 'h' && k.endsWith(':' + desk)) for (const [p, v] of r.v) out.set(p, Math.max(v, out.get(p) || 0)); return out; }

  // ---- hands ----
  /** hold: the control I hold; cable: { from | into, x, y, z, color } the loose end I drag */
  hand(hold, cable) { const was = this.mine; this.mine = { hold, cable }; if (was.hold !== hold || !was.cable !== !cable) { this.sent = 0; this.sendHand(); } }
  sendHand() { this.sent = this.time; this.onSend?.({ w: this.me, hand: this.mine, sum: this.sum(), n: this.n }, false); }
  sum() { if (this.total === null) { let t = 0; for (const [k, r] of this.f) if (r.n) t = (t + hash(k + '|' + r.n + '|' + r.w)) >>> 0; this.total = t; } return this.total; }
  takeHand(m) { if (!okId(m?.w) || m.w === this.me) return; this.seen.set(m.w, this.time); if (Number.isFinite(m.sum) && !this.wait.size) { if (m.sum === this.sum()) this.odd.delete(m.w); else if (!this.odd.has(m.w)) this.odd.set(m.w, this.time); else if (this.time - this.odd.get(m.w) > 1.2 && this.time - this.told > 1.2) { this.told = this.time; this.odd.clear(); this.sendAll(); } } const h = m.hand || {}, c = h.cable, num = (v) => (Number.isFinite(v) ? Math.max(-9, Math.min(9, v)) : 0); this.hands.set(m.w, { hold: typeof h.hold === 'string' ? h.hold.slice(0, 40) : null, cable: c && (OUT[c.from] || IN[c.into]) ? { from: OUT[c.from] ? c.from : null, into: IN[c.into] ? c.into : null, x: num(c.x), y: num(c.y), z: num(c.z), color: /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : '#efe2c6' } : null }); }
  /** Anything that comes in from a friend. */
  take(m) { if (m?.hand) this.takeHand(m); else if (m?.state) this.join(m.state); else this.apply(m); }

  // ---- coming and going ----
  /** Into a room with friends, or back out of it. id: my name there; now(): the clock everybody there shares, in milliseconds.
   *  bring: true (the host, or alone again): the wall stays as it is; false (a guest): it starts empty and takes the host's, nothing of mine gets mixed in. */
  enter({ id, now, bring }) {
    this.wait.clear(); for (const d of [0, 1]) this.keys[d].clear(); this.mine = { hold: null, cable: null }; this.hands.clear(); this.seen.clear(); this.odd.clear(); this.back.length = 0; this.total = null; const gone = [...this.f.keys()].filter((k) => k[0] === 'h'), first = empty();
    for (const k of gone) this.f.delete(k); const shift = Math.round(now() - this.now()); if (bring) for (const [k, r] of this.f) { if (r.n) r.w = id; if (k === 'start' && r.n) r.v += shift; } else { this.n = 0; for (const [k, r] of this.f) { r.v = first[k]; r.n = 0; r.w = ''; } }
    this.me = id; this.now = now; this.sent = 0; this.told = -9; this.onChange?.([...this.f.keys(), ...gone], { n: this.n, w: id, kind: 'room', set: {} });
  }
  /** Everything, for somebody who joins late, or for saving. */
  state() { const f = {}; for (const [k, r] of this.f) if (r.n > 0) f[k] = [r.v, r.n, r.w]; return { v: 1, n: this.n, f }; }
  /** Take over a whole state. Field by field with the same rule, so changes that came before it are not lost. */
  join(s) { if (s?.v !== 1 || !s.f) return; const by = new Map(); for (const [k, q] of Object.entries(s.f)) if (Array.isArray(q) && Number.isFinite(q[1])) { const id = q[1] + '|' + q[2]; if (!by.has(id)) by.set(id, { n: q[1], w: String(q[2] || '?'), kind: 'join', set: {} }); by.get(id).set[k] = q[0]; } for (const c of by.values()) this.apply(c, false); } // what others know of a friend is no sign of life
  /** The state in pieces small enough for any line. */
  sendAll() { const all = Object.entries(this.state().f); for (let i = 0; i < all.length; i += 60) this.onSend?.({ w: this.me, state: { v: 1, n: this.n, f: Object.fromEntries(all.slice(i, i + 60)) } }, false); }
  leave(w) { this.hands.delete(w); this.odd.delete(w); for (const d of [0, 1]) { const k = `h:${w}:${d}`, r = this.f.get(k); if (r?.v.length) this.apply({ n: r.n + 0.5, w, kind: 'gone', set: { [k]: [] } }, false); } }
  /** Once per picture. */
  update(dt) {
    this.time += dt; if (this.time - (this.flushed || 0) > 0.05) { this.flushed = this.time; this.flush(); }
    if (this.time - this.sent > (this.mine.hold || this.mine.cable ? 0.066 : 1)) this.sendHand(); // once a second also says: I am still here
    for (const [k, r] of this.f) if (k[0] === 'h' && r.v.length) { const w = k.slice(2, -2); if (w !== this.me && !this.seen.has(w)) this.seen.set(w, this.time); }
    for (const [w, t] of this.seen) if (this.time - t > SILENT) this.leave(w);
  }
}
/** For the sound thread: a field as the name and number that WallSynth.setParam takes; null for the others. */
export const asParam = (field, v) => (field.startsWith('k:') ? [field.slice(2), v] : field.startsWith('c:') ? ['>' + field.slice(2), v ? OUT[v[0]].n : -1] : null);
