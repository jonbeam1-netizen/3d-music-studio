// What the friends at one table share: a list of fields that ends up the same on every PC, short events that everybody
// hears once (a tap on a bowl, a throw), and where everybody's hand is. No network and no picture in here.
// The same rules as at the giant cable synth (wall/state.js), for tables with their own fields (bowls/, dice/).
//
// Every field remembers its stamp [number, player]. A change carries a number one higher than anything its sender has seen.
// The higher number wins; with the same number the player whose id comes later in the alphabet. So it does not matter in
// which order changes arrive, or how often.
//   A change:  { n, w, set: { field: value } }     must arrive (in any order, also twice)
//   An event:  { w, ev: number, name, d, t }       must arrive, happens once; t = when, on the clock all friends share
//   A hand:    { w, hand, sum, n }                 may get lost. sum = check sum of all fields: who differs for longer than
//                                                  a moment sends all it has, so lost changes heal by themselves
//   All:       { w, state: { v: 1, n, f } }        for somebody who joins late
const later = (n, w, r) => n > r.n || (n === r.n && w > r.w), okId = (w) => typeof w === 'string' && w.length > 0 && w.length < 64;
const hash = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
/** A number between two others. */ export const number = (v, min, max) => ({ v, clean: (q) => (Number.isFinite(q) ? Math.max(min, Math.min(max, q)) : undefined) });
/** One of so many: 0, 1, 2 ... */ export const pick = (v, count, from = 0) => ({ v, clean: (q) => (Number.isInteger(q) && q >= from && q < count ? q : undefined) });
const HAND = 0.066, CALM = 1, SILENT = 1.2;

export class Shared {
  /** spec: { field: { v: at the start, clean(v): as it may be kept, or undefined for nonsense } }; events: { name: clean(d) }; cleanHand(hand) */
  constructor(spec, { events = {}, cleanHand = () => null, me = 'me' } = {}) {
    Object.assign(this, { spec, events, cleanHand, me, n: 0, time: 0, ev: 0, sent: -9, flushed: 0, told: -9, total: null, mine: null });
    this.f = new Map(Object.entries(spec).map(([k, s]) => [k, { v: s.v, n: 0, w: '' }]));
    /** friend -> { v: hand, at: when it came } */ this.hands = new Map(); this.wait = new Map(); this.odd = new Map(); this.heard = new Set(); this.old = [];
    /** (fields, who) */ this.onChange = null; /** (name, d, who, seconds ago) */ this.onEvent = null; /** (message, must arrive) */ this.onSend = null; this.now = () => performance.now();
  }
  get(k) { return this.f.get(k).v; }
  // ---- fields ----
  apply(c) {
    if (!okId(c?.w) || !Number.isFinite(c.n) || c.n < 0 || c.n > 1e12 || !c.set || typeof c.set !== 'object') return []; this.n = Math.max(this.n, c.n); const out = [];
    for (const [k, raw] of Object.entries(c.set)) { const s = Object.hasOwn(this.spec, k) && this.spec[k], v = s ? s.clean(raw) : undefined; if (v === undefined) continue; const r = this.f.get(k); if (!later(c.n, c.w, r)) continue; const same = JSON.stringify(r.v) === JSON.stringify(v); this.f.set(k, { v, n: c.n, w: c.w }); this.total = null; if (!same) out.push(k); }
    if (out.length) this.onChange?.(out, c.w); return out;
  }
  /** A change of my own. soft: it is being turned right now, so only its newest place is sent, 20 times a second. */
  set(set, soft = false) {
    const new_ = {}; for (const [k, v] of Object.entries(set)) { const q = this.spec[k].clean(v); if (q !== undefined && JSON.stringify(q) !== JSON.stringify(this.get(k))) new_[k] = q; } if (!Object.keys(new_).length) return [];
    const c = { n: ++this.n, w: this.me, set: new_ }, out = this.apply(c); if (soft) for (const k of out) this.wait.set(k, c.n); else { this.flush(); this.onSend?.(c, true); } return out;
  }
  flush() { if (!this.wait.size) return; const all = [...this.wait]; this.wait.clear(); for (const [k, n] of all) { const r = this.f.get(k); if (r.w === this.me && r.n === n) this.onSend?.({ n, w: this.me, set: { [k]: r.v } }, true); } }
  sum() { if (this.total === null) { let t = 0; for (const [k, r] of this.f) if (r.n) t = (t + hash(k + '|' + r.n + '|' + r.w)) >>> 0; this.total = t; } return this.total; }
  // ---- events ----
  fire(name, d) { const m = { w: this.me, ev: ++this.ev, name, d, t: Math.round(this.now()) }; this.onEvent?.(name, d, this.me, 0); this.onSend?.(m, true); }
  event(m) { const clean = Object.hasOwn(this.events, m.name) && this.events[m.name], key = m.w + '|' + m.ev; if (!okId(m.w) || m.w === this.me || !clean || !Number.isInteger(m.ev) || this.heard.has(key)) return; this.heard.add(key); this.old.push(key); if (this.old.length > 400) this.heard.delete(this.old.shift()); const d = clean(m.d); if (d !== undefined) this.onEvent?.(m.name, d, m.w, Number.isFinite(m.t) ? Math.max(0, Math.min(9, (this.now() - m.t) / 1000)) : 0); }
  // ---- hands ----
  /** What my hand does, or null. It goes out 15 times a second while there is something. */
  hand(h) { const was = this.mine; this.mine = h; if (!was !== !h) this.sent = -9; }
  sendHand() { this.sent = this.time; this.onSend?.({ w: this.me, hand: this.mine, sum: this.sum(), n: this.n }, false); }
  takeHand(m) {
    if (!okId(m.w) || m.w === this.me) return; const v = m.hand ? this.cleanHand(m.hand) : null; if (v) this.hands.set(m.w, { v, at: this.time }); else this.hands.delete(m.w);
    if (!Number.isFinite(m.sum) || this.wait.size) return; if (m.sum === this.sum()) this.odd.delete(m.w); else if (!this.odd.has(m.w)) this.odd.set(m.w, this.time); else if (this.time - this.odd.get(m.w) > 1.2 && this.time - this.told > 1.2) { this.told = this.time; this.odd.clear(); this.sendAll(); }
  }
  /** Anything that comes in from a friend. */
  take(m) { if ('hand' in m) this.takeHand(m); else if (m.state) this.join(m.state); else if (m.ev) this.event(m); else this.apply(m); }
  // ---- coming and going ----
  /** Into a room with friends or back out. bring: true (the host, or alone again): all stays; false (a guest): starts empty and takes what the host has. */
  enter({ id, now, bring }) {
    for (const m of [this.wait, this.hands, this.odd, this.heard]) m.clear(); this.old.length = 0; this.total = null; this.mine = null; if (bring) { for (const r of this.f.values()) if (r.n) r.w = id; } else { this.n = 0; for (const [k, r] of this.f) { r.v = this.spec[k].v; r.n = 0; r.w = ''; } }
    this.me = id; this.now = now; this.sent = this.told = -9; this.onChange?.([...this.f.keys()], id);
  }
  state() { const f = {}; for (const [k, r] of this.f) if (r.n) f[k] = [r.v, r.n, r.w]; return { v: 1, n: this.n, f }; }
  join(s) { if (s?.v !== 1 || !s.f || typeof s.f !== 'object') return; const by = new Map(); for (const [k, q] of Object.entries(s.f)) if (Array.isArray(q) && Number.isFinite(q[1])) { const id = q[1] + '|' + q[2]; if (!by.has(id)) by.set(id, { n: q[1], w: String(q[2] || '?'), set: {} }); by.get(id).set[k] = q[0]; } for (const c of by.values()) this.apply(c); }
  sendAll() { this.onSend?.({ w: this.me, state: this.state() }, false); }
  leave(w) { this.hands.delete(w); this.odd.delete(w); }
  /** What is remembered on this PC. */
  data() { return Object.fromEntries([...this.f].map(([k, r]) => [k, r.v])); }
  load(d) { const set = {}; for (const k in this.spec) set[k] = this.spec[k].clean(d?.[k]) ?? this.spec[k].v; this.set(set); }
  update(dt) {
    this.time += dt; if (this.time - this.flushed > 0.05) { this.flushed = this.time; this.flush(); } if (this.time - this.sent > (this.mine ? HAND : CALM)) this.sendHand();
    for (const [w, h] of this.hands) if (this.time - h.at > SILENT) this.hands.delete(w); // silent for so long: that hand is not there any more
  }
}
