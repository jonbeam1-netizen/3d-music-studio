// The floor over the line of the studio, the way wall/net.js does it: messages of kind 'floor' are its own, everything
// else goes on as before. Every message is { w: who, ... } with one of
//   q, steps, held    steps just made [[tile, strength, kind, x, z, turn], ...] and the tiles under that player's feet now
//   up                a jump begins (its strength)
//   set               settings { id: [number, who, value] }; the higher number wins, then the later name: so all end up the same
//   band              the host tells how much of the band plays and on which tiles: [bar, level, tiles]
//   stop              everything is quiet for everybody; the band until nobody is on the floor any more. e in every message = how many stops its
//                     sender knows of: steps from before a stop are not played
//   here, sum         twice a second: I am here, and a check sum of my settings; ask: send me all of them
// A step is said three times because the line may lose it; q (counted up) lets everybody take it only once.
const AGAIN = [45, 120], HERE = 500, ASK = 500, SILENT = 4000, num = Number.isFinite;

export class Shared {
  /** The settings all have in common. values: gear/parts.js Values; onChange(id, value, who, whole): somebody else turned it; whole: it was so when we came */
  constructor(values, onChange) { Object.assign(this, { values, onChange, n: new Map(), top: 0, me: 'me' }); }
  /** I turned it. */
  mine(id) { const r = [++this.top, this.me, this.values.v[id]]; this.n.set(id, r); return { [id]: r }; }
  take(set, whole = false, from = '') {
    for (const [id, r] of Object.entries(set || {})) {
      if (!this.values.has(id) || !Array.isArray(r) || !num(r[0]) || typeof r[1] !== 'string' || !num(r[2])) continue; const was = this.n.get(id) || [0, '']; this.top = Math.max(this.top, r[0]);
      if (!(r[0] > was[0] || (r[0] === was[0] && r[1] > was[1]) || (whole && !was[0]))) continue; const v = this.values.fit(this.values.k.get(id), r[2]); this.n.set(id, [r[0], r[1], v]); if (this.values.v[id] !== v) { this.values.v[id] = v; this.onChange(id, v, r[1] || from, whole); }
    }
  }
  all() { return Object.fromEntries([...this.values.k.keys()].map((id) => { const r = this.n.get(id) || [0, '']; return [id, [r[0], r[1], this.values.v[id]]]; })); }
  sum() { let h = 7; for (const [id] of this.values.k) { const r = this.n.get(id); h = (Math.imul(h, 31) + (r ? r[0] : 0) * 7 + Math.round(this.values.v[id] * 1000)) | 0; } return h; }
  fresh(me) { this.me = me; this.n.clear(); this.top = 0; }
}

export class FloorNet {
  /** friends(): the game's Friends or null; me: { shared, steps(who, list, held), up(who, power), left(who), band(b), enter(host), out() } */
  constructor({ friends, me }) { Object.assign(this, { friends, me, crew: null, line: null, in: '', q: 0, era: 0, synced: false, whole: false, asked: 0, said: 0, odd: 0, held: [], got: new Map(), heard: new Map() }); }
  get host() { return !this.in || this.crew.role === 'host'; }
  get id() { return this.in ? this.crew.id : 'me'; }
  hook(line) { this.line = line; const c = this.crew = line?.crew || null; if (!c) return; const old = c.receive.bind(c); c.receive = (link, m) => (m?.k === 'floor' ? this.receive(link, m) : old(link, m)); }
  send(d, must = false) { const c = this.crew; if (!this.in || !c?.links.size) return; const m = { k: 'floor', f: c.id, r: c.room, d: { w: c.id, e: this.era, ...d } }; c.send(null, m); if (must) for (const t of AGAIN) setTimeout(() => { if (this.in === m.r) c.send(null, m); }, t); }
  steps(list, held) { this.held = held; this.send({ q: ++this.q, steps: list, held }, true); }
  /** Quiet for everybody. Steps made before it count for nothing, however late they arrive. */
  stop() { this.era++; this.send({ stop: this.era }, true); }
  up(power) { this.send({ q: ++this.q, up: power }, true); }
  set(set) { this.send({ set }, true); }
  receive(link, m) {
    const c = this.crew, l = c.links.get(link), d = m.d; if (!l || typeof m.f !== 'string' || m.f === c.id || !this.in || m.r !== this.in || !d || typeof d !== 'object' || d.w !== m.f) return; const host = c.role === 'host';
    if (host && l.id !== m.f) return; const p = c.players.get(m.f); if (!p) return; p.heard = c.now(); this.heard.set(m.f, performance.now()); // nobody speaks for somebody else
    if (d.ask) { if (host) c.send(link, { k: 'floor', f: c.id, r: c.room, d: { w: c.id, set: this.me.shared.all(), whole: 1 } }); return; }
    if (host) c.send(null, m, link); if (d.set) { this.me.shared.take(d.set, !!d.whole && !!p.host, m.f); if (d.whole && p.host) this.whole = true; }
    if (num(d.e) && d.e > this.era) { this.era = d.e; if (this.synced) this.me.stop(); } this.synced = true;
    if (d.band && p.host && Array.isArray(d.band) && num(d.band[1]) && Array.isArray(d.band[2])) this.me.band(d.band);
    if (num(d.q)) { const g = this.got.get(m.f) || { top: 0, last: new Set() }; this.got.set(m.f, g); if (g.last.has(d.q) || d.q < g.top - 40) return; g.last.add(d.q); if (g.last.size > 80) g.last.delete(g.last.values().next().value); const news = d.q > g.top; g.top = Math.max(g.top, d.q);
      if (num(d.up)) this.me.up(m.f, d.up); else if (Array.isArray(d.steps)) this.me.steps(m.f, d.e < this.era ? [] : d.steps.filter((s) => Array.isArray(s) && s.every(num)).slice(0, 4), news && Array.isArray(d.held) ? d.held.filter(num).slice(0, 4) : null); }
    else if (d.here) { if (Array.isArray(d.held) && d.q0 >= (this.got.get(m.f)?.top || 0)) this.me.steps(m.f, [], d.held.filter(num).slice(0, 4)); if (p.host && num(d.sum)) this.odd = d.sum === this.me.shared.sum() ? 0 : this.odd + 1; if (this.odd > 3) { this.odd = 0; this.whole = false; } }
  }
  update() {
    const f = this.friends?.() || null, line = f?.line || null; if (line !== this.line) { if (this.in) this.out(); this.hook(line); } const c = this.crew, room = c && c.role !== 'none' ? c.room : '';
    if (room !== this.in) { if (this.in) this.out(); if (room) { this.in = room; this.q = this.era = 0; this.synced = false; this.whole = c.role === 'host'; this.asked = this.said = 0; this.me.enter(c.id, c.role === 'host'); } }
    if (!this.in) return; const now = performance.now(); if (c.role === 'host') this.whole = true; else if (!this.whole && now - this.asked > ASK) { this.asked = now; this.send({ ask: 1 }); }
    if (now - this.said > HERE) { this.said = now; this.send({ here: 1, held: this.held, q0: this.q, sum: this.me.shared.sum() }); }
    for (const [id, t] of this.heard) if (!c.players.has(id) || now - t > SILENT) { this.heard.delete(id); if (!c.players.has(id)) this.got.delete(id); this.me.left(id); }
  }
  out() { for (const id of this.heard.keys()) this.me.left(id); this.in = ''; this.got.clear(); this.heard.clear(); this.held = []; this.odd = 0; this.me.out(); }
}
