// Hearing friends play, at once: every key, pad, bend, ribbon and brake that a hand moves on one of the six tables goes to
// the others and sounds there on arrival, at the same machine. Beats need nothing of this: they run in every studio by themselves.
// The line may lose, double and mix up messages. So every message carries the newest few things again, each has a number,
// and while a key is down a message with everything that is held follows every quarter of a second. Whoever falls silent is let go.
const AGAIN = 14, KEEP = 250, SILENT = 1200, EVERY = 33, ENDS = [90, 240, 500], LATE = 4000; // things repeated; ms: held keys, given up, live knobs, the end said again, a planned note without an end
const num = (v, a, b) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : null), NAME = /^\w{1,24}$/;

export class Live {
  /** o: { spots, sound, line() (StudioLine or null), hear() } */
  constructor(o) { Object.assign(this, o, { n: 0, log: [], mine: new Map(), loose: new Map(), soon: new Map(), who: new Map(), names: new WeakMap(), last: 0, ends: [], flushing: false, sent: 0 }); this.timer = setInterval(() => this.tick(), 45); }
  get on() { const l = this.line(); return !!l && l.status.in && l.crew.players.size > 0; }

  // ---- what my hands do ----
  /** Listens at a machine's way to the sound. */
  wrap(s, p) {
    const { noteOn, noteOff, param, unqueue } = p, i = s.i, wait = (t) => (t === undefined || t === null ? null : Math.max(0, Math.round((t - this.sound.now) * 1000) / 1000)), held = () => this.mine.get(i) || this.mine.set(i, new Set()).get(i);
    // planned notes: of a beat they are at home everywhere; a held arpeggio or a calculator's answer is only here
    const only = () => !s.gear?.running || s.gear.info.id === 'chordsynth';
    p.noteOn = (q, v = 0.8, t, slide, semis) => { noteOn(q, v, t, slide, semis); if (t === undefined || t === null) held().add(q); else if (!only()) return; else s.planned = true; this.say(['n', i, q, v, slide || 0, semis || 0, wait(t), s.gear?.info.id]); };
    p.noteOff = (q, t) => { noteOff(q, t); const h = held(); if (!h.has(q) && t !== undefined && t !== null && !only()) return; h.delete(q); this.say(['f', i, q, wait(t)]); };
    p.param = (id, v, t) => {
      param(id, v, t); if (typeof v !== 'number') return; const key = i + '.' + id, at = this.known(s.gear, id) ? s.gear.data().params[id] : undefined, back = at === undefined ? v === 0 : v === at; // a knob travels as a setting; this is for what springs back
      if (at !== undefined && back && !this.loose.has(key)) return; if (t && !only()) return; if (back) this.loose.delete(key); else this.loose.set(key, v); if (this.on) this.soon.set(key, ['p', i, id, v, wait(t), s.gear?.info.id]);
    };
    p.unqueue = () => { unqueue(); if (s.planned) { s.planned = false; this.say(['x', i]); } }; return p;
  }
  /** Is this one of the settings that are kept? Asked for every movement of a hand, so remembered. */
  known(g, id) { if (!g) return false; let k = this.names.get(g); if (!k) this.names.set(g, (k = new Set(Object.keys(g.data().params || {})))); return k.has(id); }
  say(e) { if (!this.on) return; this.flush(); this.log.push([++this.n, e, performance.now()]); if (!this.flushing) { this.flushing = true; queueMicrotask(() => { this.flushing = false; this.post(AGAIN); }); } }
  flush() { const now = performance.now(); for (const [k, e] of this.soon) { this.soon.delete(k); this.log.push([++this.n, e, now]); } }
  get busy() { for (const h of this.mine.values()) if (h.size) return true; return this.loose.size > 0; }
  post(many) {
    const l = this.line(), now = performance.now(); if (!l || !this.on) return; this.log = this.log.filter((x) => now - x[2] < 600).slice(-many * 2); const h = {}; for (const [i, set] of this.mine) if (set.size) h[i] = [...set];
    this.last = now; this.sent++; l.send(null, { k: 'live', f: l.crew.id, n: this.n, e: this.log.slice(-many).map(([n, e]) => [n, ...e]), h, l: [...this.loose.keys()] }); this.ends = this.busy ? [] : this.ends.length || !this.log.length ? this.ends : ENDS.map((d) => now + d); this.open = true;
  }
  tick() {
    const now = performance.now(); if (this.on) { if (this.soon.size && now - this.last >= EVERY) { this.flush(); this.post(6); } else if (this.busy) { if (now - this.last > KEEP) this.post(4); } else if (this.ends.length && now >= this.ends[0]) { this.ends.shift(); this.post(AGAIN); } } else if (this.log.length) { this.log = []; this.soon.clear(); this.ends = []; }
    for (const [id, w] of this.who) { if (now - w.at > SILENT && (w.held.size || w.loose.size)) this.release(id); for (const [k, till] of w.plan) if (now > till) { w.plan.delete(k); this.off(w, k); } }
  }

  // ---- what friends do ----
  /** Stands in front of the crew's own ear. true = it was for us */
  receive(link, m) {
    if (m?.k !== 'live') return false; const line = this.line(), { crew } = line; if (typeof m.f !== 'string' || m.f === crew.id || !crew.players.has(m.f) || !Number.isSafeInteger(m.n) || !Array.isArray(m.e) || m.e.length > 40) return true;
    if (crew.role === 'host') { if (crew.links.get(link)?.id !== m.f) return true; line.send(null, m, link); } // nobody plays for somebody else; the others get it from here
    let w = this.who.get(m.f); if (!w) { w = { n: Math.max(0, m.e.length ? m.e[0][0] - 1 : m.n), at: 0, held: new Map(), loose: new Map(), plan: new Map() }; this.who.set(m.f, w); } if (m.n < w.n) return true; w.at = performance.now(); if (!this.hear()) { w.n = m.n; return true; }
    for (const x of m.e) if (Array.isArray(x) && Number.isSafeInteger(x[0]) && x[0] > w.n && x[0] <= m.n) { w.n = x[0]; try { this.play(w, x.slice(1)); } catch (e) { console.warn('A friend\'s note did not fit:', e); } }
    w.n = m.n; const h = m.h && typeof m.h === 'object' ? m.h : {}, l = Array.isArray(m.l) ? m.l : []; // what they no longer hold ends here too, also when the message about it was lost
    for (const [k, [i, q]] of w.held) if (!Array.isArray(h[i]) || !h[i].includes(q)) { w.held.delete(k); this.off(w, k); } for (const k of [...w.loose.keys()]) if (!l.includes(k)) this.back(w, k); return true;
  }
  spot(i) { const s = Number.isInteger(i) ? this.spots.list[i] : null; return s && !s.loading && this.sound.ready ? s : null; }
  at(wait) { return wait === null || wait === undefined ? undefined : this.sound.now + (num(wait, 0, 2) ?? 0); }
  play(w, [k, i, a, b, c, d, e, g]) {
    const s = this.spot(i); if (!s) return; if (k === 'x') { this.sound.unqueue(s.id); return; }
    if (k === 'p') { const v = num(b, -1000, 1000); if (!NAME.test(a) || v === null || d !== s.gear.info.id || a === 'volume' || a === 'kit') return; w.loose.set(i + '.' + a, [i, a]); this.sound.param(s.id, a, v, this.at(c)); return; }
    const q = num(a, 0, 127); if (q === null) return; const key = i + ':' + q;
    if (k === 'n') { if (g !== s.gear.info.id) return; if (e === null) w.held.set(key, [i, q]); else w.plan.set(key, performance.now() + LATE); s.awake = Math.max(s.awake, 1); this.sound.noteOn(s.id, q, num(b, 0, 1) ?? 0.8, this.at(e), num(c, -8, 8) ?? 0, num(d, -48, 48) ?? 0); }
    else if (k === 'f') { w.held.delete(key); w.plan.delete(key); this.off(w, key, this.at(b)); }
  }
  /** A key goes up, unless somebody else still holds it down. */
  off(w, key, time) { const [i, q] = key.split(':').map(Number), s = this.spots.list[i]; if (!s || this.mine.get(i)?.has(q)) return; for (const o of this.who.values()) if (o !== w && o.held.has(key)) return; if (this.sound.ready) this.sound.noteOff(s.id, q, time); }
  /** A ribbon, a bend, a brake springs back. */
  back(w, key) { const [i, a] = w.loose.get(key), s = this.spots.list[i]; w.loose.delete(key); if (s && this.sound.ready && !this.loose.has(key)) this.sound.param(s.id, a, s.gear.data().params?.[a] ?? 0); }
  /** Everything this friend holds is let go: they left, or their line fell silent. */
  release(id) { const w = this.who.get(id); if (!w) return; for (const k of [...w.held.keys(), ...w.plan.keys()]) { w.held.delete(k); w.plan.delete(k); this.off(w, k); } for (const k of [...w.loose.keys()]) this.back(w, k); }
  gone(id) { this.release(id); this.who.delete(id); }
  silence() { for (const id of this.who.keys()) this.release(id); }
}
