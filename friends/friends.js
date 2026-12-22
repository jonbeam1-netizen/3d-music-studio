// Friends in the same studio: up to four robots walk around, and what somebody changes on a machine arrives at all.
// The room, the code and the lines belong to desk/net.js; this file puts them into the game. The page to join is ui/friends.js.
import { StudioLine } from '../desk/net.js';
import { Together } from '../desk/together.js';
import { TakeShare } from '../desk/share.js';
import * as takes from '../gear/takes.js';
import { Walker } from './walker.js';
import { Live } from './live.js';
import { COLORS } from '../ui/settings.js';

const ASIDE = [[0, 0], [0.85, 0], [-0.85, 0], [0, 0.95]], RATE = 1 / 12, AGAIN = [90, 220], ROOM = ['board', 'mixer', 'basement']; // the board and the mixing desk are shared like the machines on the tables
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), apart = (a, b) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); }, ALIKE = 70; // closer than this, two robots are hard to tell apart
const LENT = [1, 2, 3, 5, 7, 4, 0, 6].map((i) => COLORS[i][1]); // who has not chosen a colour gets the first of these that nobody looks like
export class Friends {
  /** game: { desk, spots, stations, sound, clock, settings, robot, using(), leave(), paper (small notes lie on it), say(words), join(robot), part(robot), poseAt(place), env, scene, follow, camera } */
  constructor(game) {
    Object.assign(this, { game, line: null, list: [], pool: [], dirty: new Set(), wait: 0, busy: false, visiting: false, taking: false, lent: {}, same: { name: 0, color: 0 }, note: '', seen: new Set() }); /** the page listens */ this.onChange = () => {};
    const { spots, stations } = game, live = this.live = new Live({ spots, sound: game.sound, line: () => this.line, hear: () => game.settings.v.hear }), port = spots.port.bind(spots), flip = spots.flip.bind(spots);
    spots.port = (s) => { const p = port(s), was = p.changed; p.changed = () => { was(); this.mark(s.id); }; return live.wrap(s, p); }; for (const s of spots.list) s.gear.plug(spots.port(s));
    spots.flip = (s, dir) => { const g = flip(s, dir); this.mark(s.id); return g; };
    for (const id of ROOM) { const st = this.station(id), was = st.changed; st.changed = () => { was(); this.mark(id); }; }
    // as a guest I see the host's machines; what is remembered on this computer stays my own studio, and comes back when I leave
    const save = spots.save.bind(spots), keep = stations.keep.save; spots.save = () => { if (!this.visiting) save(); }; stations.keep.save = () => { if (!this.visiting) keep(); };
  }
  station(id) { return this.game.stations.list.find((s) => s.id === id); }
  mark(id) { if (!this.taking) this.dirty.add(id); }

  // ---- the room ----
  /** 'none', 'host' or 'guest' */ get role() { return this.line?.status.role || 'none'; }
  get code() { return this.line?.status.code || ''; }
  get inRoom() { return !!this.line?.status.in; }
  get people() { const me = { me: true, name: this.name || 'Player', color: this.color, host: this.role === 'host' }; return [me, ...(this.line ? this.line.crew.players.values() : [])].sort((a, b) => !!b.host - !!a.host); }
  /** How I look here: what I chose, or what the room has lent me */
  get name() { return this.game.settings.v.name || this.lent.name || ''; } get color() { return this.lent.color || this.game.settings.v.color; }
  /** Wavehouse stands (again): a new line to the others. */
  ready(inside) {
    this.line?.dispose(); const line = this.line = new StudioLine(inside, { name: this.name, color: this.color, wear: this.game.settings.v.look }), c = line.crew;
    this.together?.dispose(); this.together = new Together({ crew: c, clock: this.game.clock, context: () => this.game.sound.context }); // one beat and one bar number for the room
    const ear = c.receive.bind(c); c.receive = (link, m) => { if (!this.live.receive(link, m)) ear(link, m); };
    line.onStatus = (s) => { if (s.in) this.was = true; if (s.role === 'none' && !this.busy) { this.home(); if (this.was) this.game.say(this.leaving ? 'You left the room' : 'The room is gone. You are in your own studio again'); this.was = this.leaving = false; } this.onChange(); };
    c.onCome = (p) => { this.come(p); setTimeout(() => { if (c.players.has(p.id)) this.game.say(`${p.name} is here`); }, p.name === 'Player' ? 1200 : 0); /* a moment later they have a number */ this.onChange(); }; c.onGo = (p) => { this.live.gone(p.id); this.go(p); if (c.role !== 'none') this.game.say(`${p.name} left`); /* else it is me who left */ this.onChange(); }; c.onLook = (p) => { this.list.find((w) => w.id === p.id)?.look(p.name, p.color, p.wear); this.onChange(); };
    c.onMachine = (spot, data, how) => { this.taking = true; this.by = c.players.get(how.by)?.name; try { this.take(spot, data, how); } catch (e) { console.warn('A friend\'s change did not fit:', e); } finally { this.taking = false; } };
    this.share?.dispose(); this.share = new TakeShare({ line, spots: this.game.spots, takes, parent: this.game.paper }); // a player's own pad recordings go to the friends
   
  }
  look() { const S = this.game.settings; for (const k of ['name', 'color']) if (S.chose(k)) delete this.lent[k]; this.line?.crew.look(this.name, this.color, S.v.look); this.game.robot.setColor(this.color); this.onChange(); }
  /** Two who never chose a name or colour would look the same. Whoever came later gets another one; what somebody chose stays. */
  different(dt) {
    const c = this.line.crew, S = this.game.settings, others = [...c.players.values()], guest = this.role === 'guest'; if (!others.length) return;
    const wait = (k, like) => { const o = others.find(like); this.same[k] = o ? this.same[k] + dt : 0; return !!o && this.same[k] > (guest && (o.host || o.id < c.id) ? 0.25 : 2.5); }; // the other one gives way at once, if he can
    const color = !S.chose('color') && wait('color', (p) => apart(p.color, this.color) < ALIKE), name = !S.chose('name') && ((guest && !this.lent.name) || wait('name', (p) => p.name === (this.name || 'Player'))); if (!color && !name) return;
    if (color) { const far = (h) => Math.min(...others.map((p) => apart(p.color, h))); this.lent.color = LENT.find((h) => far(h) >= ALIKE) || LENT.reduce((a, b) => (far(b) > far(a) ? b : a)); }
    if (name) this.lent.name = 'Player ' + ([2, 3, 4].find((n) => !others.some((p) => p.name === 'Player ' + n)) || 5); this.same.name = this.same.color = 0; this.look();
  }
  /** Make a room, or join one with a code. The words of a failure are for the player. */
  async enter(code) {
    if (this.busy || this.role !== 'none') return; this.busy = true; this.note = ''; this.onChange();
    try {
      const inside = await this.game.desk.prepare(); if (!inside || !this.line) { this.note = 'The part of the studio that brings friends together did not load. Check your internet and try again.'; return; }
      await this.game.settle(); this.look(); if (code === undefined) this.all(); else { this.game.spots.save(); this.game.stations.save(); this.visiting = true; this.song = inside.game.ui().songId; }
      const r = code === undefined ? await this.line.host() : await this.line.join(code);
      if (r.ok && code !== undefined) for (const end = performance.now() + 6000; performance.now() < end && this.inRoom && !this.arrived;) await new Promise((ok) => setTimeout(ok, 40)); // only then "you are in": the host's machines would stop what I have just started
      if (r.ok && this.role === 'none') { r.ok = false; r.why = 'The room closed just now. Ask your friend for a new code.'; }
      if (!r.ok) { this.note = r.why; this.home(); } else if (code !== undefined && !this.game.using()) { const [x, z] = ASIDE[this.people.length - 1] || [0, 0], b = this.game.robot; b.place(b.x + x, b.z + z); } // not inside a friend who stands at the door as well
    } catch (e) { console.warn(e); this.note = 'That did not work. Try again in a moment.'; this.home(); } finally { this.busy = false; this.onChange(); }
  }
  leave() { this.leaving = true; this.line?.leave(); this.note = ''; this.home(); this.onChange(); }
  /** Back in my own studio, as I left it. */
  home() {
    for (const w of [...this.list]) this.go(w); if (this.lent.name || this.lent.color) { this.lent = {}; this.look(); } if (!this.visiting) return; const { spots, stations } = this.game; this.game.leave(); this.taking = true;
    try { const k = spots.read(); if (k) spots.list.forEach((s, i) => { const v = k.spots?.[i]; if (!v?.now) return; s.gear.stop(); s.kept = v.kept || {}; this.machine(s, { ...v.now, on: 0 }, true, []); }); const st = stations.keep.read() || {}; for (const id of ROOM) if (st[id]) this.station(id).load(st[id]); } finally { this.taking = false; this.visiting = false; this.dirty.clear(); }
    const g = this.game.desk.inside?.game; if (g && this.song && g.ui().songId !== this.song) g.act('libraryOpen', { id: this.song }); // my own song again; the friend's stays among my songs as a copy
  }

  // ---- machines ----
  all() { this.dirty.clear(); for (const id of [...this.game.spots.list.map((s) => s.id), ...ROOM]) this.put(id); }
  /** A beat that starts or stops here starts or stops for everybody. s.from: the step at which it joined, so chains of patterns are the same for all; null while it is not known. */
  beats() { for (const s of this.game.spots.list) { const now = !!s.gear.running; if (now !== !!s.ran) { s.ran = s.on = now; if (now) s.from = this.game.clock.joined; this.mark(s.id); this.wait = 0; this.again(s); } } }
  /** The line may lose a start or a stop, so it is said twice more. What is said is always the newest word, and an older one never undoes a newer one (desk/net.js counts them). */
  again(s) { for (const t of AGAIN) setTimeout(() => { const c = this.line?.crew, key = c && s.id + '/' + c.gearOf(s.id); if (c?.role !== 'none' && c?.fields.get(key)?.has('on')) c.mark(key, 'on'); }, t); }
  /** Everything that stands in the host's studio has come. */
  get arrived() { const c = this.line.crew; return !!c.room && !c.half.size && !c.held.size && [...this.game.spots.list.map((s) => s.id), ...ROOM].every((id) => c.fields.has(id + '/' + c.gearOf(id))); }
  put(id) { const s = this.game.spots.list.find((q) => q.id === id); this.line.crew.put(id, s ? { gear: s.gear.info.id, ...s.gear.data(), on: s.on ? (Number.isFinite(s.from) && s.from >= 0 ? 2 + s.from : 1) : 0 } : { gear: id, ...this.station(id).data() }); }
  take(id, data, { gear, changes }) {
    const s = this.game.spots.list.find((q) => q.id === id); if (s) return this.machine(s, data, gear, changes); if (!ROOM.includes(id)) return;
    const st = this.station(id), { gear: _, ...d } = data; if (id === 'board') { st.load(d); this.game.sound.setBoard(d.params); return; }
    const list = gear ? null : changes.map(([p, v]) => { const m = /^desk>(whole|spots>(\w+)>values)>(\w+)$/.exec(p) || (/^others>(\w+)>(\w+)$/.exec(p)); return !m ? null : m.length === 4 ? { who: m[2] || 'whole', id: m[3], value: v } : { who: m[1], id: m[2], value: v }; });
    if (list?.every(Boolean)) st.desk.book.apply(list); else st.load(d); // a few turned knobs, or a whole mix
  }
  machine(s, data, swap, changes) {
    this.settings(s, data, swap, changes); const g = s.gear; if (data.on === undefined || !(swap || changes.some(([p]) => p === 'on'))) return;
    s.on = !!data.on; if (s.on) s.from = data.on > 1 ? data.on - 2 : null; if (s.on && !g.running) this.game.clock.join(s.from, () => g.start?.()); // waits for his beat and begins none of its own
    else if (!s.on && g.running) g.stop(); s.ran = !!g.running; if (this.role === 'host') this.again(s); // on to the others
  }
  settings(s, data, swap, changes) {
    const { spots, sound } = this.game, { gear, on: _, ...d } = data, was = s.gear;
    if (was.info.id !== gear) { // like spots.flip, but to this piece
      if (this.game.using() === s) { this.game.leave(); this.game.say(`${this.by || 'A friend'} changed the gear here`); } // in the same moment as I sat down
      spots.finish(s); was.stop(); was.letGo(); s.kept[was.info.id] = was.data(); was.plug(null); s.swap = { t: 0, dir: 1, old: was }; spots.fill(s, gear, d); spots.move(s); spots.quietly(s); return;
    }
    const ran = was.running; was.load(d); s.awake = 1.2; if (ran && !was.running) this.game.clock.join(s.from ?? null, () => was.start?.());
    if (swap) { if (!s.loading) sound.put(s.id, was.sound, was.data().params); } else for (const [p, v] of changes) if (p.startsWith('params>') && typeof v === 'number') sound.param(s.id, p.slice(7), v);
  }

  // ---- robots ----
  /** The name of the friend who sits at this place, or undefined. */
  at(place) { const w = this.list.find((q) => q.at === place); return w && this.line?.crew.players.get(w.id)?.name; }
  come(p) { if (this.list.some((w) => w.id === p.id)) return; const w = this.pool.pop() || new Walker(this.game, this.list.length + 7); w.enter(p); this.list.push(w); }
  go(p) { const i = this.list.findIndex((w) => w.id === p.id); if (i < 0) return; const [w] = this.list.splice(i, 1); w.leave(); this.pool.push(w); }
  /** Every step of time. place: where I am using something (a number in stations.places), or -1 */
  update(dt, place) {
    if (this.role === 'none' || !this.line) return; const r = this.game.robot, c = this.line.crew, at = r.emote.spot || r; c.place({ x: at.x, z: at.z, heading: at.heading, walk: Math.min(1, r.speed / 1.62), spot: place }); c.act(r.emote.word());
    this.different(dt); this.beats(); if ((this.wait -= dt) <= 0 && this.dirty.size) { this.wait = RATE; const ids = [...this.dirty]; this.dirty.clear(); for (const id of ids) this.put(id); }
    const lead = [r, ...this.list.map((w) => w.robot)].find((q) => q.emote.on)?.emote; for (const w of this.list) { w.robot.emote.with(lead, dt); w.update(dt, c.where(w.id), c.players.get(w.id)?.emote); }
  }
  /** The big desk lies over the picture: machines still travel. */
  idle() { if (!this.line || this.role === 'none') return; this.beats(); if (this.dirty.size) { const ids = [...this.dirty]; this.dirty.clear(); for (const id of ids) this.put(id); } }
}
