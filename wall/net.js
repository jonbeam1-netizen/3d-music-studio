// Playing at the giant cable synth over the line of the studio (friends/friends.js, desk/net.js). It listens in on that
// line itself: messages of kind 'wall' are its own, everything else goes on as before. Nothing there has to know about it.
// Who knows what: wall/state.js. Here: who is in the room, one clock for all, the whole wall for late joiners, who stands where.
const WINDOW = 20000, ASK = 400; // ms: how long a time of the host counts; how often a guest asks until the wall has come

export class WallNet {
  /** friends(): the game's Friends, or null; me: the station (station.js); places: its places; color(): the colour of my cables */
  constructor({ friends, me, places, color }) {
    Object.assign(this, { friends, me, places, color, crew: null, line: null, in: '', off: 0, times: [], whole: false, asked: 0, pinged: 0, known: new Set() });
    /** place 0..3 -> the friend who stands there */ this.taken = new Map(); this.both = 0; me.wall.colorOf = (id) => (id === me.state.me ? color() : this.crew?.players.get(id)?.color);
  }
  /** The clock of the room in ms. Without friends, and for the first host: simply the clock of this page. */
  now = () => performance.now() + this.off;
  /** A new line (Wavehouse was loaded afresh): listen in there. */
  hook(line) {
    this.line = line; const c = this.crew = line?.crew || null; if (!c) return; const old = c.receive.bind(c); c.receive = (link, m) => (m?.k === 'wall' ? this.receive(link, m) : old(link, m));
  }
  send(d, must = true) {
    const c = this.crew; if (!this.in || !c?.links.size) return; if (!must && d.hand && [...(this.line.lines?.values() || [])].some((l) => l.dataChannel?.bufferedAmount > 60000)) return; // a slow line: leave out what is said again anyway
    const m = { k: 'wall', f: c.id, r: c.room, d }; c.send(null, m); if (!must || d.state) return; // the line may lose messages, and a change is small: said again, so a note does not wait for the check sums. Hearing it twice does nothing
    for (const wait of d.kind === 'knob' ? [90] : [60, 150]) setTimeout(() => { if (this.in === m.r) c.send(null, m); }, wait);
  }
  receive(link, m) {
    const c = this.crew, l = c.links.get(link), d = m.d; if (!l || typeof m.f !== 'string' || m.f === c.id || !this.in || m.r !== this.in || !d || typeof d !== 'object' || d.w !== m.f) return; const host = c.role === 'host';
    if (host && l.id !== m.f) return; const p = c.players.get(m.f); if (!p) return; p.heard = c.now(); // nobody speaks for somebody else
    if (Number.isFinite(d.ping)) { if (host) c.send(link, { k: 'wall', f: c.id, r: c.room, d: { w: c.id, pong: d.ping, t: this.now() } }); return; } if (Number.isFinite(d.pong)) { if (p.host) this.time(d.pong, d.t); return; }
    if (d.ask) { if (host) this.me.state.sendAll(); return; } if (host) c.send(null, m, link);
    if (d.state) this.whole ||= !!p.host; this.me.state.take(d);
  }
  /** The host's clock t came back on a question I asked at `asked`: the quickest answer of the last while is the nearest to the truth. */
  time(asked, t) {
    const now = performance.now(), trip = now - asked; if (!(trip >= 0 && trip < 4000) || !Number.isFinite(t)) return; const first = !this.times.length; this.times.push({ now, trip, off: t + trip / 2 - now }); while (now - this.times[0].now > WINDOW) this.times.shift();
    const best = this.times.reduce((a, b) => (b.trip < a.trip ? b : a)); if (first || Math.abs(best.off - this.off) > 3) { this.off = best.off; this.me.wall.beat(); }
  }
  /** Often, also while nothing is drawn. */
  update(dt, used) {
    const f = this.friends?.() || null, line = f?.line || null; if (line !== this.line) { if (this.in) this.out(); this.hook(line); } const c = this.crew, { state } = this.me, room = c && c.role !== 'none' ? c.room : '';
    if (room !== this.in) { if (this.in && !room) this.out(); else { const host = c.role === 'host'; this.in = room; this.times.length = 0; if (host) this.off = 0; this.whole = host; this.asked = this.pinged = 0; this.me.enterRoom({ id: c.id, now: this.now, host }); state.onSend = (d, must) => this.send(d, must); } }
    this.taken.clear(); if (!this.in) return; const now = performance.now();
    if (c.role === 'host') this.whole = true; else if (!this.whole && now - this.asked > ASK) { this.asked = now; this.send({ w: c.id, ask: 1 }, false); }
    if (c.role !== 'host' && now - this.pinged > (this.times.length < 6 ? 150 : 1500)) { this.pinged = now; this.send({ w: c.id, ping: now }, false); }
    for (const id of this.known) if (!c.players.has(id)) { this.known.delete(id); state.leave(id); } const all = f.game.stations.places;
    for (const id of c.players.keys()) { this.known.add(id); const at = all[c.where(id)?.spot], s = this.places.indexOf(at); if (s >= 0) this.taken.set(s, id); }
    // two came to the same place in the same moment: the later name goes on to the next free one
    const other = used && this.taken.get(used.s); this.both = other && other < c.id ? this.both + dt : 0; if (this.both > 0.5) { this.both = 0; const free = [0, 1, 2, 3].filter((s) => !this.taken.has(s)).sort((a, b) => Math.abs(a - used.s) - Math.abs(b - used.s))[0]; if (free !== undefined) { this.me.wall.stand(free); this.me.wall.look(free); } }
  }
  out() { this.in = ''; this.off = 0; this.times.length = 0; this.known.clear(); this.taken.clear(); this.me.leaveRoom(); }
}
