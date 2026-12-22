// Friends in the studio. Wavehouse's own room and code bring everybody together and carry the song; this file carries what
// is the studio's: who is here (name, colour), where the robots walk, and how the machines on the spots are set.
//   Crew         the logic alone: no page, no connection, no clock of its own. Tested with four made-up players.
//   StudioLine   the thin part: joins with Wavehouse, and holds a second line of ours on the very same connections.
// Everybody talks to the host and the host passes it on. The line may lose, double and mix up messages (that keeps it
// quick), so nothing here counts on a message arriving: whoever has missed something is told again within about a second.

export const PER_SECOND = 12, PLAYERS = 4;
const BEAT = 1000, GONE = 6000, GRACE = 8000, PIECE = 60, PATIENT = 8000, AGAIN = [0, 80, 200, 400, 700]; // ms between signs of life; silent this long = gone; patience after a new host; fields in one message; for the rest of a machine; the host says a goodbye this often, because our line may lose it
const KEY = /^[\w-]{1,30}(\/[\w-]{1,30})?$/;
const LIMIT = { name: 20, path: 80, value: 400, fields: 3000, spots: 24 };

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join('') + Date.now().toString(36).slice(-4);
const plain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v), num = (v, most) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-most, Math.min(most, v)) : 0);
const cleanName = (n) => (typeof n === 'string' ? [...n.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, LIMIT.name).join('') : '') || 'Player', cleanWear = (w) => (typeof w === 'string' && /^[a-z]{1,24}$/.test(w) ? w : ''), cleanEmote = (e) => (Array.isArray(e) && e.length === 3 && e.every((v) => Number.isFinite(v) && Math.abs(v) < 1e7) && Number.isInteger(e[0]) && e[0] > 0 && e[0] < 100 ? e : null), cleanColor = (c) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : '#2fa79b');
const hash = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); return (h ^ (h >>> 13)) >>> 0; };
const bent = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const hide = (k) => k.replace(/[%>#]/g, (c) => ({ '%': '%25', '>': '%3E', '#': '%23' })[c]), unhide = (k) => k.replace(/%(25|3E|23)/g, (_, c) => ({ 25: '%', '3E': '>', 23: '#' })[c]);
/** A machine's state as many small values, so two friends at one machine do not wipe out each other's knobs: { gear, params: { cutoff: 1 } } gives [['params>cutoff', 1]]. A place in a list is written #3. */
export function flatten(data, path = '', out = new Map()) {
  const list = Array.isArray(data) || ArrayBuffer.isView(data) ? Array.from(data, (v, i) => ['#' + i, v]) : plain(data) ? Object.entries(data).map(([k, v]) => [hide(k), v]) : null;
  if (!list || !list.length) { if (path) out.set(path, data === undefined ? null : data); return out; }
  for (const [k, v] of list) flatten(v, path ? path + '>' + k : k, out); return out;
}
/** And back. fields: [[path, value]], the oldest change first: where two do not fit together the newer one wins, on every PC alike. */
export function unflatten(fields) {
  const root = { kids: new Map() };
  for (const [path, value] of fields) { let n = root; for (const k of path.split('>')) { if (!n.kids) { n.kids = new Map(); } let next = n.kids.get(k); if (!next) n.kids.set(k, (next = {})); n = next; } n.kids = null; n.value = value; }
  const make = (n) => { if (!n.kids) return n.value; const e = [...n.kids]; if (e.length && e.every(([k]) => k[0] === '#')) return e.sort((a, b) => a[0].slice(1) - b[0].slice(1)).map(([, v]) => make(v)); return Object.fromEntries(e.filter(([k]) => unhide(k) !== '__proto__').map(([k, v]) => [unhide(k), make(v)])); };
  return root.kids.size ? make(root) : {};
}

/** Another player's robot, walking smoothly although its places come only 12 times a second, late and with holes. */
class Walk {
  constructor() { this.list = []; this.lags = []; this.wait = 110; this.shown = null; this.last = 0; }
  add(t, p, now) {
    if (this.list.length && t <= this.list.at(-1).t) return; this.list.push({ t, ...p }); if (this.list.length > 40) this.list.shift(); this.lags.push(now - t); if (this.lags.length > 48) this.lags.shift();
  }
  at(now) {
    const l = this.list; if (!l.length) return null; const dt = Math.min(0.25, Math.max(0, (now - this.last) / 1000)); this.last = now;
    const s = [...this.lags].sort((a, b) => a - b), base = s[0], shake = s[Math.floor(s.length * 0.9)] - base; this.wait += (1000 / PER_SECOND + 20 + Math.max(15, Math.min(220, shake)) - this.wait) * Math.min(1, dt * 1.5);
    const t = now - base - this.wait; let i = l.length - 1; while (i > 0 && l[i].t > t) i--; const a = l[i], b = l[i + 1]; let p;
    if (b && t >= a.t) { const gap = b.t - a.t, k = gap > 400 ? Math.max(0, 1 - (b.t - t) / 100) : (t - a.t) / gap; p = { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, heading: a.heading + bent(b.heading - a.heading) * k, walk: a.walk + (b.walk - a.walk) * k, spot: k < 0.5 ? a.spot : b.spot }; }
    else if (!b && i > 0 && a.walk > 0.05 && t > a.t) { const o = l[i - 1], v = Math.min(120, t - a.t) / Math.max(40, a.t - o.t); p = { ...a, x: a.x + (a.x - o.x) * v, z: a.z + (a.z - o.z) * v }; if (t - a.t > 400) p.walk = 0; } // nothing new: a moment on in the same direction, then stand
    else p = { ...a };
    const q = this.shown; if (!q || Math.hypot(p.x - q.x, p.z - q.z) > 2.5) this.shown = { ...p }; else { const k = 1 - Math.exp(-dt / 0.045); q.x += (p.x - q.x) * k; q.z += (p.z - q.z) * k; q.heading += bent(p.heading - q.heading) * k; q.walk += (p.walk - q.walk) * k; q.spot = p.spot; }
    return this.shown;
  }
}

export class Crew {
  /**
   * @param {object} o
   * @param {(to: string|null, msg: object, except?: string) => void} o.send  to one line, or to all lines (null) but `except`
   * @param {() => number} [o.now]  milliseconds, only ever forward
   * Hears: onCome(player), onGo(player), onLook(player) name, colour or head changed,
   *        onMachine(spot, data, { by, gear, changes }): a friend changed a machine. Put it on the spot at once, before the next put().
   */
  constructor({ id = newId(), name = '', color = '', wear = '', send, now = () => performance.now() }) {
    Object.assign(this, { id, send, now }); this.name = cleanName(name); this.color = cleanColor(color); /** head and hair in a few letters (robot/look.js); '' is the usual robot */ this.wear = cleanWear(wear); /** what my robot is doing for fun (robot/emotes.js, word), or null */ this.emote = null;
    /** the friends here: id -> { id, name, color, wear, host } */ this.players = new Map(); this.role = 'none'; /** which room this is; '' while a friend waits to be let in */ this.room = '';
    this.fields = new Map(); /* 'spot1/drumbox' -> Map(path -> { v, rev, by, dead }) */ this.tick_ = 0; this.dirty = new Map(); this.links = new Map(); /** host: whose line broke: link -> id */ this.broken = new Map(); this.q = 0; this.pose = null; this.sentPose = null; this.repeat = 0; this.nextPose = 0; this.nextSet = 0; this.nextBeat = 0; this.quietTill = 0; this.uneven = -1e9; /* until when we compare machines more often */ this.left = new Map(); /* who said goodbye: id -> the number of the last message; a late one does not bring them back */ this.byes = []; this.sums = new Map(); this.told = new Map();
    this.half = new Map(); /* machines that have not arrived whole: key -> { need, till } */ this.held = new Map(); // what the game has not been told because of that
    this.onCome = this.onGo = this.onLook = this.onMachine = null;
  }
  // ---- me ----
  look(name, color, wear) { this.name = cleanName(name); this.color = cleanColor(color); this.wear = cleanWear(wear); this.nextBeat = 0; }
  /** Where my robot is: { x, z, heading, walk 0..1, spot: the spot I play, or -1 }. Call it as often as you like. */
  place(p) { this.pose = [Math.round(num(p.x, 500) * 100), Math.round(num(p.z, 500) * 100), Math.round(bent(num(p.heading, 1e6)) * 100), Math.round(Math.max(0, Math.min(1, num(p.walk, 1))) * 10), Number.isInteger(p.spot) ? p.spot : -1]; }
  /** My robot dances: [which, since which beat, 1], or null. Said at once when it begins or ends, and then with every sign of life. */
  act(word) { if (!word !== !this.emote || word?.[0] !== this.emote?.[0]) this.nextBeat = 0; this.emote = word; }
  /** Where a friend's robot is now, smoothed; null when not known yet. Ask once for each picture. */
  where(id, now = this.now()) { return this.players.get(id)?.walking.at(now) ?? null; }

  // ---- the room ----
  /** 'host', 'guest' or 'none', as Wavehouse says. A friend who becomes host keeps the room as it is. */
  setRole(role) {
    if (role === this.role) return; const was = this.role; this.role = role; const now = this.now();
    this.broken.clear(); if (role === 'none') { this.links.clear(); this.forgetAll(); this.room = ''; this.dirty.clear(); this.byes = []; return; }
    if (role === 'host' && (was === 'none' || !this.room)) this.room = newId();
    this.patience(now); this.nextBeat = 0;
  }
  forgetAll() { for (const id of [...this.players.keys()]) this.drop(id); }
  patience(now) { this.quietTill = now + GRACE; for (const p of this.players.values()) p.heard = Math.max(p.heard, now); }
  linkUp(link) { this.broken.delete(link); this.links.set(link, { id: '' }); if (this.role !== 'host') this.patience(this.now()); this.nextBeat = 0; }
  linkDown(link) { const l = this.links.get(link); if (!l) return; this.links.delete(link); if (this.role === 'host' && l.id) { this.broken.set(link, l.id); const p = this.players.get(l.id); if (p) p.heard = Math.min(p.heard, this.now() - GONE + 1500); } /* a line that is only being renewed is back by then */ else this.patience(this.now()); }
  /** I leave: tell the others at once. */
  bye() { for (let i = 0; i < 2; i++) this.send(null, { k: 'bye', f: this.id, q: ++this.q }); }
  /** Host: this friend is gone for sure; tell everybody, more than once. */
  gone(id, q, except) { const p = this.players.get(id); this.left.set(id, q ?? p?.last ?? -1); this.drop(id); const m = { k: 'bye', f: id, q: this.left.get(id) }, now = this.now(); for (const t of AGAIN) if (t) this.byes.push({ at: now + t, m, except }); this.send(null, m, except); this.nextBeat = 0; }
  /** Host: Wavehouse says that the friend on this line left the room (its own line loses nothing; a goodbye on ours is mostly cut off, because the lines close in the same moment). */
  linkLeft(link) { const id = this.links.get(link)?.id || this.broken.get(link); this.links.delete(link); this.broken.delete(link); if (id && this.players.has(id) && ![...this.links.values()].some((o) => o.id === id)) this.gone(id); }
  drop(id) { const p = this.players.get(id); if (!p) return; this.players.delete(id); this.onGo?.(p); }

  // ---- machines: for every little value the newest change wins, and "newest" means the same on every PC ----
  store(key) { let m = this.fields.get(key); if (!m) this.fields.set(key, (m = new Map())); return m; }
  gearOf(spot) { return this.fields.get(spot)?.get('gear')?.v ?? null; }
  /** Call it when I changed something on a machine: data = { gear, ... } as Spots keeps it. Only what differs travels. @returns {boolean} false: not now (not let in yet, or this machine is still arriving: onMachine follows in a moment) */
  put(spot, data) {
    if (this.role !== 'none' && !this.room) return false; const set = (key, path, v, dead) => { this.store(key).set(path, { v, rev: ++this.tick_, by: this.id, dead }); this.mark(key, path); };
    const { gear, ...rest } = data, key = spot + '/' + gear; if (this.half.has(key)) return false; const mine = this.store(key), next = flatten(rest); if (this.gearOf(spot) !== gear) set(spot, 'gear', gear);
    for (const [p, v] of next) { const o = mine.get(p); if (!o || o.dead || JSON.stringify(o.v) !== JSON.stringify(v)) set(key, p, v); }
    for (const [p, o] of mine) if (!o.dead && !next.has(p)) set(key, p, null, 1); return true;
  }
  mark(key, path) { let d = this.dirty.get(key); if (!d) this.dirty.set(key, (d = new Set())); d.add(path); this.sums.delete(key); }
  /** A machine as the room has it, or null. Also gives back what a piece was set to when it stood on this spot before: get(spot, 'acidbox'). */
  get(spot, gear = this.gearOf(spot)) {
    const m = gear && this.fields.get(spot + '/' + gear); if (!gear) return null;
    return { gear, ...(m ? unflatten([...m].filter(([, f]) => !f.dead).sort((a, b) => a[1].rev - b[1].rev || (a[1].by < b[1].by ? -1 : 1)).map(([p, f]) => [p, f.v])) : {}) };
  }
  get spots() { return [...this.fields.keys()].filter((k) => !k.includes('/')); }
  sum(key) { let s = this.sums.get(key); if (s === undefined) { s = 0; for (const [p, f] of this.fields.get(key)) s = (s + hash(p + '|' + f.rev + '|' + f.by)) >>> 0; this.sums.set(key, s); } return s; }
  /** The fields as messages that are small enough. */
  *pieces(what) { // what: [[key, [paths]]]
    let d = {}, w = [], c = {}, n = 0; for (const [key, paths] of what) for (const p of paths) { const f = this.fields.get(key)?.get(p); if (!f) continue; c[key] = this.half.get(key)?.need ?? this.fields.get(key).size; let i = w.indexOf(f.by); if (i < 0) i = w.push(f.by) - 1; (d[key] ||= []).push(f.dead ? [p, 0, f.rev, i, 1] : [p, f.v, f.rev, i]); if (++n >= PIECE) { yield { k: 'set', f: this.id, w, d, c }; d = {}; w = []; c = {}; n = 0; } }
    if (n) yield { k: 'set', f: this.id, w, d, c }; // c: how many values the whole machine has
  }
  /** @returns what was news here, as [[key, [paths]]] */
  merge(msg) {
    const news = [], { w, d } = msg; if (!Array.isArray(w) || !plain(d)) return news;
    for (const [key, list] of Object.entries(d)) {
      if (!KEY.test(key) || key.startsWith('__') || !Array.isArray(list) || (!this.fields.has(key) && this.fields.size >= LIMIT.spots * 12)) continue; const isNew = !this.fields.has(key), mine = this.store(key), fresh = [], need = Math.min(LIMIT.fields, num(msg.c?.[key], 1e6)); if (key.includes('/') && (isNew || this.half.has(key))) this.half.set(key, { need, till: this.half.get(key)?.till ?? this.now() + PATIENT });
      for (const e of list) {
        if (!Array.isArray(e)) continue; const [p, v, rev, i, dead] = e, by = w[i]; if (typeof p !== 'string' || !p || p.length > LIMIT.path || !Number.isSafeInteger(rev) || rev < 1 || rev > 1e12 || typeof by !== 'string' || (JSON.stringify(v) ?? '').length > LIMIT.value || (!mine.has(p) && mine.size >= LIMIT.fields)) continue;
        this.tick_ = Math.max(this.tick_, rev); const o = mine.get(p); if (o && (o.rev > rev || (o.rev === rev && o.by >= by))) continue;
        mine.set(p, { v, rev, by, dead: dead ? 1 : 0 }); this.sums.delete(key); this.dirty.get(key)?.delete(p); fresh.push(p);
      }
      if (this.half.has(key) && mine.size >= need) this.half.delete(key); if (fresh.length) { news.push([key, fresh]); const h = this.half.get(key); if (h) h.till = this.now() + PATIENT; }
    }
    return news;
  }
  tell(news = []) { // to the game: once for every spot that changed, and only whole machines (half of one would be filled up with standard values, and those would count as changes)
    const spots = this.held; for (const [key, paths] of news) { const [spot, gear] = key.split('/'), s = spots.get(spot) || spots.set(spot, { swap: false, changes: [], by: '' }).get(spot); const f = this.fields.get(key).get(paths.at(-1)); if (gear === undefined) { s.swap = true; s.by = f.by; } else if (gear === this.gearOf(spot)) { s.by ||= f.by; for (const p of paths) { const q = this.fields.get(key).get(p); s.changes.push([p, q.dead ? undefined : q.v]); } } }
    for (const [spot, s] of [...spots]) {
      const gear = this.gearOf(spot), key = spot + '/' + gear; if (gear && !this.fields.has(key) && !this.half.has(key)) this.half.set(key, { need: 1, till: this.now() + PATIENT }); if (!gear || this.half.has(key)) continue;
      spots.delete(spot); if (s.swap || s.changes.length) this.onMachine?.(spot, this.get(spot), { by: s.by, gear: s.swap, changes: s.changes });
    }
  }

  // ---- messages ----
  receive(link, m) {
    const l = this.links.get(link); if (!l || !plain(m) || typeof m.f !== 'string' || m.f.length > 24 || m.f === this.id) return; const now = this.now(), host = this.role === 'host';
    if (host) { if (!l.id) { if (m.k !== 'me') return; for (const [k, o] of [...this.links]) if (k !== link && o.id === m.f) this.links.delete(k); /* the same friend on a new line */ l.id = m.f; } else if (l.id !== m.f) return; } // nobody speaks for somebody else
    if (m.k === 'when' || m.k === 'then' || m.k === 'beat') { const p = this.players.get(m.f); if (p) { p.heard = Math.max(p.heard, now); this.onBeat?.(link, m); } return; } // desk/together.js
    if (!Number.isSafeInteger(m.q)) { if (m.k !== 'set') return; } else if (m.q <= (this.left.get(m.f) ?? -1)) return; else { const p = this.players.get(m.f); if (p) p.last = Math.max(p.last, m.q); }
    if (m.k === 'bye') { if (m.q < (this.players.get(m.f)?.last ?? -1)) return; /* they are back already */ if (host) this.gone(m.f, m.q, link); else { this.left.set(m.f, m.q); this.drop(m.f); } return; }
    if (m.k === 'me') return this.card(link, m, now, host);
    if (m.k === 'at') { const p = this.players.get(m.f); if (!p || !Number.isSafeInteger(m.q) || m.q <= p.q) return; p.heard = now; p.q = m.q; this.step(p, m, now); if (host) this.send(null, m, link); return; }
    if (m.k === 'set' && this.room && m.r === this.room) { const p = this.players.get(m.f); if (p) p.heard = now; const news = this.merge(m); if (news.length) { if (host) for (const x of this.pieces(news)) this.send(null, { ...x, r: this.room }, link); this.tell(news); } }
  }
  step(p, m, now) { const a = m.p; if (Array.isArray(a) && a.length === 5 && a.every(Number.isFinite) && Number.isFinite(m.t)) p.walking.add(m.t, { x: a[0] / 100, z: a[1] / 100, heading: a[2] / 100, walk: Math.max(0, Math.min(1, a[3] / 10)), spot: a[4] }, now); }
  card(link, m, now, host) {
    if (!Number.isSafeInteger(m.q)) return; let p = this.players.get(m.f); const name = cleanName(m.n), color = cleanColor(m.c), wear = cleanWear(m.w), fresh = !p;
    if (fresh) { if (this.players.size >= PLAYERS - 1 && !this.makeRoom(now)) return; p = { id: m.f, name, color, wear, host: !!m.h, heard: now, q: -1, cq: -1, last: m.q, missing: 0, walking: new Walk() }; }
    p.heard = now; if (m.q <= p.cq) return; p.cq = m.q; const other = p.name !== name || p.color !== color || p.wear !== wear; Object.assign(p, { name, color, wear, emote: cleanEmote(m.e), host: !!m.h });
    if (Array.isArray(m.p) && m.q > p.q) { p.q = m.q; this.step(p, m, now); }
    if (fresh) { this.players.set(p.id, p); this.nextBeat = 0; this.onCome?.(p); } else if (other) this.onLook?.(p);
    if (host) this.send(null, { ...m, d: undefined, h: undefined, l: undefined }, link);
    else if (m.h && Array.isArray(m.l)) for (const o of [...this.players.values()]) if (o !== p) { o.missing = m.l.includes(o.id) ? 0 : o.missing + 1; if (o.missing > 1) this.drop(o.id); } // the host knows who is here
    if (host) { /* my room */ } else if (m.h && typeof m.r === 'string' && m.r && m.r !== this.room) { this.room = m.r; this.fields.clear(); this.half.clear(); this.held.clear(); this.sums.clear(); this.dirty.clear(); this.told.clear(); this.nextBeat = 0; } // a room new to me: its machines count, not mine
    // Do we have the same machines? If not, say all we know about those that differ; the other side does the same.
    if ((host || m.h) && plain(m.d) && this.room && m.r === this.room) { const keys = new Set([...Object.keys(m.d), ...this.fields.keys()]), odd = [...keys].filter((k) => m.d[k] !== (this.fields.has(k) ? this.sum(k) : undefined) && this.fields.has(k)); if (odd.length || Object.keys(m.d).some((k) => !this.fields.has(k))) this.uneven = now + 1200; if (odd.length && now - (this.told.get(link) ?? -1e9) > 350) { this.told.set(link, now); for (const x of this.pieces(odd.map((k) => [k, [...this.fields.get(k).keys()]]))) this.send(link, { ...x, r: this.room }); } }
  }
  makeRoom(now) { for (const p of this.players.values()) if (now - p.heard > 2500) { this.drop(p.id); return true; } return false; }

  /** Call it about 30 times a second. */
  tick(now = this.now()) {
    if (this.role === 'none') return; if (this.byes.length) this.byes = this.byes.filter((b) => { if (now < b.at) return true; this.send(null, b.m, b.except); return false; });
    for (const [key, h] of this.half) if (now > h.till) { this.half.delete(key); this.tell(); } // the rest never came: go on with what there is
    if (now >= this.nextSet && this.dirty.size && this.room) { this.nextSet = now + 1000 / PER_SECOND; for (const m of this.pieces([...this.dirty].map(([k, s]) => [k, [...s]]))) this.send(null, { ...m, r: this.room }); this.dirty.clear(); }
    if (this.pose && now >= this.nextPose && this.links.size) {
      const same = this.sentPose && this.pose.every((v, i) => v === this.sentPose[i]); this.repeat = same ? this.repeat + 1 : 0; // standing still: said three times more, then only with the sign of life
      if (this.repeat <= 3) { this.nextPose = Math.max(this.nextPose + 1000 / PER_SECOND, now); this.sentPose = this.pose; this.send(null, { k: 'at', f: this.id, q: ++this.q, t: Math.round(now), p: this.pose }); } else this.nextPose = now;
    }
    if (now >= this.nextBeat && this.links.size) {
      this.nextBeat = now + (this.half.size || now < this.uneven || !this.room ? BEAT / 4 : BEAT); const m = { k: 'me', f: this.id, q: ++this.q, n: this.name, c: this.color, r: this.room, t: Math.round(now), d: Object.fromEntries([...this.fields.keys()].map((k) => [k, this.sum(k)])) }; if (this.wear) m.w = this.wear; if (this.emote) m.e = this.emote; if (this.pose) m.p = this.pose; if (this.role === 'host') { m.h = 1; m.l = [...this.players.keys()]; } this.send(null, m);
    }
    // Without a line to the host (it is being replaced) nobody can be heard, so nobody is given up.
    if (this.role === 'guest' && !this.links.size) this.patience(now); else if (now > this.quietTill || this.role === 'host') for (const p of [...this.players.values()]) if (now - p.heard > GONE) { if (this.role === 'host') this.gone(p.id); else this.drop(p.id); }
  }
}

// ---- the thin part ----
const WHY = {
  notFound: 'There is no room with that code. Check it with your friend.', full: 'That room is full: four players is the most.', version: 'You and your friend have different versions of the studio. Both reload the page, then try again.',
  cannotConnect: 'The room is there, but your two computers cannot reach each other. Try again, or another network.', unreachable: 'The service that brings players together does not answer. Check your internet and try again in a moment.', taken: 'No free code was found. Try again.', noPeerJs: 'A file for playing together did not load. Reload the page.',
};
/** Reads Wavehouse's room, and keeps one line of our own to whoever hosts it. */
export class StudioLine {
  /** @param {object} desk what desk.js hands over in onReady  @param {{name?: string, color?: string}} me */
  constructor(desk, me = {}) { // me: name, color, wear
    this.desk = desk; this.lines = new Map(); this.out = null; this.key = ''; this.onStatus = null; this.lastStatus = ''; this.sent = { count: 0, bytes: 0 };
    this.crew = new Crew({ ...me, send: (to, m, except) => this.send(to, m, except) });
    desk.onStudio = (c) => this.answer(c); this.timer = setInterval(() => { this.care(); this.crew.tick(); }, 33);
  }
  get status() { const s = this.desk.game.room()?.status(); return s ? { role: s.role, code: s.code || '', in: s.role === 'host' ? s.phase === 'open' : s.role === 'guest' && s.link, reason: s.reason, players: s.players } : { role: 'none', code: '', in: false, reason: '', players: [] }; }

  /** Open a room. @returns {Promise<{ok: true, code: string} | {ok: false, why: string}>} */
  host() { return this.enter('host'); }
  /** Join a friend's room by its code. */
  join(code) { this.desk.game.act('joinCode', { value: String(code) }); return this.enter('join'); }
  async enter(how) {
    const g = this.desk.game; g.act('playerName', { value: this.crew.name }); g.sounds.accept('yes'); // the gear in the song travels as a small sound: without this it would be silent for friends
    if (how === 'join' && !/^[A-Z2-9]{4}$/.test(g.ui().joinCode)) return { ok: false, why: 'A code has four letters or numbers.' }; if (this.status.role !== 'none') return { ok: false, why: 'You are already in a room.' };
    g.act(how); let began = false; for (const end = performance.now() + 45000; performance.now() < end; await new Promise((r) => setTimeout(r, 50))) { const s = g.room()?.status(); if (!s) continue; if (this.status.in && s.code) { if (g.ui().menu === 'online') g.act('menu', { id: 'online' }); return { ok: true, code: s.code }; } began ||= s.role !== 'none';
      if (s.phase === 'failed' || (s.role === 'none' && (began || g.ui().onlineNote?.error))) return { ok: false, why: WHY[s.reason] || g.ui().onlineNote?.text || 'It did not work. Try again.' }; } // from its title screen Wavehouse forgets a failed room within milliseconds and only its note is left
    this.leave(); return { ok: false, why: WHY.unreachable };
  }
  leave() { this.crew.bye(); this.desk.game.act('leave'); this.care(); }
  dispose() { clearInterval(this.timer); this.hang(); for (const c of this.lines.values()) c.close(); this.lines.clear(); if (this.desk.onStudio) this.desk.onStudio = null; }

  send(to, m, except) { const list = to === null ? [...this.lines].filter(([k]) => k !== except) : [[to, this.lines.get(to)]]; let n = 0; for (const [, c] of list) if (c?.open && !(m.k === 'at' && c.dataChannel?.bufferedAmount > 60000)) { c.send(m); this.sent.count++; this.sent.bytes += n ||= JSON.stringify(m).length; } }
  care() {
    const r = this.desk.game.room(), s = r?.status(), role = s?.role || 'none', word = role + (s?.code || '') + !!s?.link + (s?.players.length || 0) + (s?.reason || ''); if (word !== this.lastStatus) { this.lastStatus = word; this.onStatus?.(this.status); }
    if (role === 'none' || s.phase === 'failed') { if (this.crew.role !== 'none') { this.hang(); this.cut(); this.crew.setRole('none'); } return; }
    if (role === 'host') { if (this.out) this.hang(); if (this.crew.role !== 'host') { this.cut(); this.crew.setRole('host'); }
      for (const id of new Set([...this.lines.keys(), ...this.crew.broken.keys()])) if (!s.players.some((p) => p.id === id)) { const c = this.lines.get(id); this.lines.delete(id); this.crew.linkLeft(id); try { c?.close(); } catch { /* gone */ } } return; }
    if (this.crew.role !== 'guest') { this.cut(); this.crew.setRole('guest'); }
    if (!s.link) { if (this.out) this.hang(); return; } // Wavehouse is looking for the host itself
    const key = s.code + ':' + s.me, now = performance.now(); if (this.out?.key === key && (this.out.c.open || now - this.out.at < 5000)) return; this.hang(); if (now < (this.pause || 0)) return; this.pause = now + 700;
    const p = [...this.desk.peers].filter((q) => q.open && !q.destroyed && !q.disconnected && !String(q.id).startsWith('wavehouse-')).at(-1); if (!p) return;
    const c = p.connect('wavehouse-' + s.code.toLowerCase(), { label: 'studio', reliable: false, serialization: 'json', metadata: { me: s.me } }); if (!c) return; this.out = { c, key, at: now }; this.wire(c, 'host');
  }
  /** Host: a friend's second line. Only somebody who is in Wavehouse's room may have one. */
  answer(c) { const who = String(c.metadata?.me || ''), s = this.desk.game.room()?.status(); if (s?.role !== 'host' || !s.players.some((p) => p.id === who && !p.host)) { const no = () => setTimeout(() => c.close(), 50); if (c.open) no(); else c.on('open', no); return; } this.wire(c, who); }
  wire(c, id) {
    const up = () => { const old = this.lines.get(id); if (old === c) return; this.lines.set(id, c); if (old) { old.close(); this.crew.links.delete(id); } this.crew.linkUp(id); }, down = () => { if (this.lines.get(id) !== c) return; this.lines.delete(id); this.crew.linkDown(id); };
    c.on('open', up); c.on('data', (m) => { if (this.lines.get(id) === c) this.crew.receive(id, m); }); c.on('close', down); c.on('error', () => { /* a message that did not go: it is said again */ }); if (c.open) up();
  }
  hang() { const o = this.out; this.out = null; if (!o) return; if (this.lines.get('host') === o.c) { this.lines.delete('host'); this.crew.linkDown('host'); } try { o.c.close(); } catch { /* gone */ } }
  cut() { for (const [id, c] of [...this.lines]) { this.lines.delete(id); this.crew.links.delete(id); try { c.close(); } catch { /* gone */ } } }
}
