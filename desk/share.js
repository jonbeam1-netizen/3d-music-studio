// A player's own pad recordings, to friends. A machine only carries the names of its recordings (gear/takes.js). Whoever
// has a name without its sound asks for it, and gets it in small numbered pieces; what the line loses is asked for again.
// Each computer gets a recording once and keeps it: from its owner to the host, and from the host to everybody else.
//   new TakeShare({ line, spots, takes, parent })     line: StudioLine, takes: the module gear/takes.js, parent: where the small note goes
const PART = 6000, AHEAD = 16, AGAIN = 450, WAIT = 1500, GIVE_UP = 25000, FULL = 16000; // bytes in a piece; pieces asked for at once; ms: ask again, not there yet, nobody has it; bytes waiting in the line: more would hold up the robots and the beat
export const MOST = 2.4e6; // bytes: 25 seconds. A recording of two bars is at most 8 seconds
const PACE = 260; // bytes in a millisecond, all friends together
const isId = (id) => typeof id === 'string' && /^t[a-z0-9]{6,30}$/.test(id), whole = (n, a, b) => Number.isSafeInteger(n) && n >= a && n <= b;
const sum = (b) => { let h = 0x811c9dc5; for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 0x01000193); return h >>> 0; };
const text = (b) => { let s = ''; for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096)); return btoa(s); }, bytes = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
export const SAYS = {
  get: (p, n) => `Getting ${n > 1 ? n + ' pad recordings' : 'a pad recording'} from your friends: ${p} %`, give: (p) => `Your friends are getting a pad recording: ${p} %`,
  big: 'This pad recording is too long to send. Your friends hear the pad\'s own sound instead.', bigHere: 'A friend\'s pad recording is too long to travel. You hear the pad\'s own sound instead.',
  none: 'A pad recording is missing: whoever made it is not here. You hear the pad\'s own sound instead.', full: 'There is no room to keep a friend\'s pad recording on this computer. You have it until you reload the page.',
  lost: 'There is no room to keep a friend\'s pad recording on this computer. You hear the pad\'s own sound instead.',
};

export class TakeShare {
  /** @param {object} o  @param {(words: string|null) => void} [o.onWords] instead of the small note on the page  @param {(id: string, take: object) => void} [o.onTake] a recording is here (left out: the machines that use it are loaded anew) */
  constructor({ line, spots = null, takes, parent = null, onWords = null, onTake = null }) {
    Object.assign(this, { line, crew: line.crew, spots, takes, onWords, onTake }); /** what I still need: id -> { got: [], ... } */ this.want = new Map(); /** what I can give, packed: id -> { b, n, sum, rate, name } */ this.pack = new Map(); this.queue = []; this.given = new Map(); this.over = new Map(); this.here = new Set(); this.sent = { parts: 0, bytes: 0 }; this.words = null; this.note = null; this.credit = 0; this.patience = GIVE_UP; this.at = this.now();
    if (!onWords && parent) this.note = this.paper(parent); const c = this.crew, ear = this.ear = c.receive; this.mine = c.receive = (link, m) => { if (m?.k === 'tape') this.receive(link, m); else ear.call(c, link, m); }; this.timer = setInterval(() => this.tick(), 40);
  }
  dispose() { clearInterval(this.timer); if (this.crew.receive === this.mine) this.crew.receive = this.ear; this.note?.remove(); }
  now() { return performance.now(); }
  get on() { return this.crew.role !== 'none' && !!this.crew.room && this.crew.players.size > 0; }
  send(to, m) { this.line.send(to, { k: 'tape', f: this.crew.id, ...m }); }

  // ---- which recordings the machines of this room use ----
  /** all: also those of machines that a friend has put away for the moment */
  names(all) { const c = this.crew, out = new Set(); for (const [key, fields] of c.fields) { const [spot, gear] = key.split('/'); if (!gear || (!all && c.gearOf(spot) !== gear)) continue; for (const [p, f] of fields) if (!f.dead && isId(f.v) && /(^|>)own>/.test(p)) out.add(f.v); } return out; }
  tick() {
    const now = this.now(), gone = now - this.at; this.at = now; if (!this.on) { if (this.want.size || this.queue.length || this.over.size) { this.want.clear(); this.queue = []; this.given.clear(); this.pack.clear(); this.over.clear(); } this.say(null); return; }
    if (!(now < this.nextLook)) { this.nextLook = now + 400; const need = this.names(); for (const id of this.want.keys()) if (!need.has(id)) this.want.delete(id); for (const id of need) if (!this.here.has(id) && !this.want.has(id) && !(now < this.over.get(id)?.till)) this.need(id, now); for (const id of this.pack.keys()) if (!need.has(id) && !this.names(true).has(id)) this.pack.delete(id); }
    let n = 0; for (const [id, w] of this.want) { if (w.busy || w.done || ++n > 2) continue; if (now >= w.ask) this.ask(id, w, now); } // two at a time
    this.credit = Math.min(PART * 3, this.credit + gone * PACE); while (this.queue.length && this.credit > 0) { const q = this.queue[0]; if (this.stuffed(q.to)) break; this.queue.shift(); this.hand(q); }
    this.tell(now);
  }
  stuffed(to) { return (this.line.lines?.get(to)?.dataChannel?.bufferedAmount || 0) > FULL; }

  // ---- asking ----
  need(id, now) {
    const w = { busy: true, since: now, heard: now, ask: 0, got: null, left: 0 }; this.want.set(id, w);
    this.takes.get(id).catch(() => null).then((t) => { if (t) { this.here.add(id); this.want.delete(id); } else w.busy = false; }); // on this computer already, perhaps from another evening
  }
  ask(id, w, now) {
    if (now - w.heard > this.patience) { this.want.delete(id); this.over.set(id, { till: now + 60000, why: 'none' }); this.flash(SAYS.none, now); return; }
    const n = w.got ? [] : null; if (n) for (let i = 0; i < w.got.length && n.length < AHEAD; i++) if (!w.got[i]) n.push(i); w.out = n ? n.length : 1; w.ask = now + (w.wait ? WAIT : AGAIN); this.send(this.crew.role === 'host' ? null : 'host', { w: id, n }); // the host does not know whose it is and asks all
  }
  receive(link, m) {
    const c = this.crew, l = c.links.get(link); if (!l || typeof m.f !== 'string' || m.f === c.id || (c.role === 'host' && l.id !== m.f)) return; const now = this.now(), id = m.w ?? m.h ?? m.p; if (!isId(id)) return;
    if (m.w) { this.asked(link, id, Array.isArray(m.n) ? m.n.filter((i) => whole(i, 0, 1000)).slice(0, AHEAD) : null); return; }
    const w = this.want.get(id); if (!w || w.busy || w.done) return;
    if (m.h) {
      if (m.no === 'big') { this.want.delete(id); this.over.set(id, { till: Infinity, why: 'big' }); this.flash(SAYS.bigHere, now); return; } if (m.no === 'wait') { w.heard = now; w.wait = true; return; }
      if (w.got || !whole(m.n, 1, MOST) || !Number.isFinite(m.r) || m.r < 3000 || m.r > 200000 || !whole(m.s, 0, 2 ** 32)) return; Object.assign(w, { got: Array(Math.ceil(m.n / PART)).fill(null), n: m.n, rate: m.r, sum: m.s, name: String(m.t || '').slice(0, 12), heard: now, ask: 0, wait: false }); w.left = w.got.length; return;
    }
    if (!w.got || !whole(m.i, 0, w.got.length - 1) || w.got[m.i] || typeof m.d !== 'string' || m.d.length > PART * 1.4) return; let b; try { b = bytes(m.d); } catch { return; } if (b.length !== Math.min(PART, w.n - m.i * PART)) return;
    w.got[m.i] = b; w.heard = now; w.left--; if (--w.out <= 2) w.ask = 0; else w.ask = Math.max(w.ask, now + AGAIN * 0.6); if (!w.left) this.finish(id, w, now);
  }
  finish(id, w, now) {
    const b = new Uint8Array(w.n); w.got.forEach((p, i) => b.set(p, i * PART)); if (sum(b) !== w.sum) { w.got = null; w.ask = 0; return; } w.done = true;
    const y = new Int16Array(b.buffer, 0, w.n >> 1), x = new Float32Array(y.length); for (let i = 0; i < x.length; i++) x[i] = y[i] / 32767; const t = { id, x, rate: w.rate, name: w.name || 'TAKE' };
    this.takes.hold?.(t); this.takes.keep([t]).then((how) => { if (how !== 'kept') this.flash(this.takes.hold ? SAYS.full : SAYS.lost, this.now()); this.want.delete(id); this.here.add(id); this.pack.set(id, { b, n: w.n, sum: w.sum, rate: w.rate, name: t.name }); this.got(id, t); });
  }
  got(id, t) {
    if (this.onTake) { this.onTake(id, t); return; }
    for (const s of this.spots?.list || []) { const g = s.gear, d = g?.data?.(); if (!d || !d.pattern?.own?.includes?.(id)) continue; const ran = g.running; g.load(d); if (ran && !g.running) g.start?.(); } // the machine looks into the drawer again
  }

  // ---- giving ----
  async asked(link, id, list) {
    if (!this.names(true).has(id)) return; let p = this.pack.get(id); // only what stands in this room, nothing else from the drawer
    if (!p) { const t = await this.takes.get(id).catch(() => null); if (!t) { if (this.crew.role === 'host') this.send(link, { h: id, no: this.over.get(id)?.why === 'big' ? 'big' : this.over.get(id)?.why ? undefined : 'wait' }); return; }
      const n = t.x.length * 2; if (n > MOST) { this.over.set(id, { till: Infinity, why: 'big' }); this.flash(SAYS.big, this.now()); this.send(link, { h: id, no: 'big' }); return; }
      const y = new Int16Array(t.x.length); for (let i = 0; i < y.length; i++) y[i] = Math.round(Math.max(-1, Math.min(1, t.x[i])) * 32767); const b = new Uint8Array(y.buffer); p = { b, n, sum: sum(b), rate: t.rate, name: t.name }; this.pack.set(id, p); }
    if (!list) { this.send(link, { h: id, n: p.n, r: p.rate, s: p.sum, t: p.name }); return; }
    for (const i of list) if (i * PART < p.n && !this.queue.some((q) => q.i === i && q.id === id && q.to === link)) this.queue.push({ to: link, id, i });
  }
  hand({ to, id, i }) {
    const p = this.pack.get(id); if (!p || !this.crew.links.has(to)) return; const b = p.b.subarray(i * PART, (i + 1) * PART); this.credit -= b.length; this.sent.parts++; this.sent.bytes += b.length; this.send(to, { p: id, i, d: text(b) });
    const k = to + id, g = this.given.get(k) || { all: Math.ceil(p.n / PART), got: new Set() }; g.got.add(i); g.at = this.now(); this.given.set(k, g);
  }

  // ---- words ----
  flash(words, now) { this.flashed = words; this.till = now + 7000; }
  tell(now) {
    for (const [k, g] of this.given) if (now - g.at > (g.got.size < g.all ? 3000 : 300)) this.given.delete(k); if (this.flashed && now < this.till) { this.say(this.flashed); return; } this.flashed = null;
    const part = (l, f) => Math.min(99, Math.floor(l.reduce((a, x) => a + f(x), 0) / l.length * 100)), w = [...this.want.values()].filter((x) => x.got), g = [...this.given.values()];
    this.say(w.length ? SAYS.get(part(w, (x) => 1 - x.left / x.got.length), w.length) : g.length ? SAYS.give(part(g, (x) => x.got.size / x.all)) : null);
  }
  say(words) { if (words === this.words) return; this.words = words; if (this.onWords) this.onWords(words); else if (this.note) { this.note.hidden = !words; if (words) this.note.textContent = words; } }
  paper(parent) { const p = Object.assign(document.createElement('p'), { hidden: true }); p.setAttribute('role', 'status'); p.style.cssText = 'position:absolute;left:50%;bottom:92px;transform:translateX(-50%);margin:0;max-width:min(520px,90vw);padding:8px 16px;border-radius:12px;background:#1b100ee0;color:#fdeedd;font:600 14px "Trebuchet MS","Segoe UI",sans-serif;text-align:center;pointer-events:none;z-index:6'; p.id = 'share-note'; parent.append(p); return p; }
}
