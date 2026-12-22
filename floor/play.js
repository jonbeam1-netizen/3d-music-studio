// Feet make music: who stands on which tile, what sounds, and the band that wakes up under dancing robots.
// Which notes they are and what the band plays is worked out in sound/gear/roomPlay.js; here it is only sent to the sound.
import { FLOOR } from '../sound/gear/roomGear.js';
import { Dance, eventsAt, floorPitch, grooveBar, grooveLevel, snapStep } from '../sound/gear/roomPlay.js';
import { BAR } from '../gear/steps.js';
import { ACROSS, TILES } from './place.js';

/** How a step was made. */ export const WALK = 0, RUN = 1, LAND = 2, SPREAD = 3;
const SHORT = 0.42;
export class Play {
  /** clock: the studio's; onNote(tile, strength, when): for the lights of a note that comes later */
  constructor({ clock, values }) { Object.assign(this, { clock, values, port: null, held: new Map(), loose: [], dance: new Dance(), energy: 0, sent: 0, robots: 0, players: 1, level: 0, order: null, quietBars: 0, on: new Map(), stop: false }); this.band = { play: (step, time, len, count) => this.bar(step, time, len, count), forget: () => { this.port?.unqueue(); this.now = null; } }; this.orders = new Map(); }
  get p() { return this.values.v; }
  // ---- the sound: the floor's own engine, or another machine that stands in for it ----
  plug(port) { this.port = port; }
  note(on, note, vel, time, robot = 0) {
    const s = this.port; if (!s) return; if (!s.stand) { on ? s.noteOn(note, vel, time, robot) : s.noteOff(note, time); return; }
    if (note >= FLOOR.drums) return; const key = note + '/' + (note < FLOOR.bass ? 0 : 1); let q = floorPitch(this.p, note, robot); if (!on) { q = this.on.get(key) ?? q; this.on.delete(key); } else this.on.set(key, q); on ? s.noteOn(q, vel * (note >= FLOOR.bass ? 0.6 : 1), time, 0) : s.noteOff(q, time);
  }
  /** When something that is stepped now should sound: at once, or on the next beat of the grid. */
  when() { const now = this.port?.now ?? 0, at = this.clock.running ? this.clock.position() : null; if (at === null || !this.p.snap) return { time: 0, wait: 0 }; const wait = Math.max(0, snapStep(this.p, at) - at) * 15 / this.clock.bpm; return { time: wait ? now + wait : 0, wait }; }

  // ---- feet ----
  under(tile) { for (const h of this.held.values()) if (h.has(tile)) return true; return false; }
  /** steps: [[tile, strength, kind, ...]]; held: all tiles under this player's feet from now on, or null = as before. robot: 1 to 4. Gives when it sounds, in seconds from now. */
  steps(who, steps, held, robot) {
    const { time, wait } = this.when(), was = this.held.get(who) || new Map(), now = this.port?.now ?? 0;
    for (const [tile, vel, kind] of steps) {
      if (!(tile >= 0 && tile < TILES)) continue; this.dance.step(vel); this.note(true, FLOOR.first + tile, Math.min(1, vel), time, robot); if (held && !held.includes(tile)) this.loose.push({ tile, at: now + wait + SHORT }); else was.set(tile, now + wait);
      if (kind === LAND) this.chord(tile, vel, (time || now) + 0.030, robot, now + wait);
    }
    if (held) { for (const [tile, since] of was) if (!held.includes(tile)) { was.delete(tile); if (!this.under2(tile, who)) this.note(false, FLOOR.first + tile, 0, since > now ? since + 0.12 : 0); } for (const t of held) if (!was.has(t) && t >= 0 && t < TILES) was.set(t, now); }
    was.size ? this.held.set(who, was) : this.held.delete(who); return wait;
  }
  under2(tile, not) { for (const [w, h] of this.held) if (w !== not && h.has(tile)) return true; return this.loose.some((l) => l.tile === tile); }
  /** Landing from a jump: neighbours that go with this tile join in, one after the other. */
  chord(tile, vel, time, robot, now) { for (const [i, t] of spread(tile).entries()) { this.note(true, FLOOR.first + t, vel * (0.72 - 0.12 * i), time + i * 0.035, robot); this.loose.push({ tile: t, at: now + 0.9 }); } }
  leave(who) { this.steps(who, [], [], 0); }
  letGo() { for (const w of [...this.held.keys()]) this.leave(w); for (const l of this.loose) this.note(false, FLOOR.first + l.tile, 0, 0); this.loose.length = 0; }

  // ---- the band ----
  /** Only the host asks this; the others take what the host says (order). */
  plan(bar) { const p = this.p, tiles = [...new Set([...this.held.values()].flatMap((h) => [...h.keys()]))]; return [bar, this.stop ? 0 : grooveLevel({ ...p, wakes: Math.min(p.wakes, Math.max(1, this.players) - 1) }, this.robots, this.energy), tiles.slice(0, 8)]; }
  /** What the host said: [bar, level, tiles]. The plan of a bar is told one bar ahead, so it is there in time on every PC. null: forget all. */
  take(order) { this.order = order; if (!order) { this.orders.clear(); return; } this.orders.set(order[0], order); if (this.orders.size > 3) this.orders.delete(this.orders.keys().next().value); }
  tell(bar) { const order = this.plan(bar); this.take(order); this.onBand?.(order); }
  bar(step, time, len, count) {
    if (step === 0 || !this.now) { // the number of the bar is the same on all PCs of a room (desk/WIRING.md, 8)
      const bar = this.clock.barAt?.(time) ?? Math.floor(count / BAR); if (this.host && !this.orders.has(bar)) this.take(this.plan(bar)); const [, level, tiles] = this.orders.get(bar) || this.order || [0, 0, []]; if (this.host && !this.orders.has(bar + 1)) this.tell(bar + 1); this.level = level; this.now = grooveBar(this.p, level, bar, tiles); this.quietBars = level ? 0 : this.quietBars + 1; }
    for (const e of eventsAt(this.now, step)) { const at = time + (e.at - step) * len; this.note(true, e.pitch, e.vel, at); this.note(false, e.pitch, 0, at + e.length * len); }
  }
  get playing() { return this.clock.machines.has(this.band); }
  /** players: how many are in the room; robots: how many stand on the floor */
  update(dt, { robots, players, host }) {
    this.host = host; this.robots = robots; this.players = players; this.energy = this.dance.energy(dt); if (!robots) this.stop = false; const now = this.port?.now ?? 0;
    for (let i = this.loose.length - 1; i >= 0; i--) if (this.loose[i].at <= now) { const [l] = this.loose.splice(i, 1); if (!this.under(l.tile) && !this.loose.some((q) => q.tile === l.tile)) this.note(false, FLOOR.first + l.tile, 0, 0); }
    if (Math.abs(this.energy - this.sent) > 0.015 || (this.sent && !this.energy)) { this.sent = this.energy < 0.004 ? 0 : this.energy; if (!this.port?.stand) this.port?.param('energy', this.sent); }
    const go = host ? this.plan(0)[1] > 0 : !this.stop && (this.order?.[1] || 0) > 0; if (go && !this.playing) { this.quietBars = this.idle = 0; this.now = null; const start = () => this.clock.start(this.band); if (host) { this.orders.clear(); this.tell(-1); this.orders.clear(); start(); } else if (this.clock.join) this.clock.join(null, start); else start(); } else if (this.playing && (this.quietBars > 1 || (this.idle = go ? 0 : (this.idle || 0) + dt) > 12)) this.end(); // the second: a clock that stands still
  }
  end() { if (!this.playing) return; this.clock.stop(this.band); this.port?.unqueue(); this.level = 0; this.now = null; this.orders.clear(); if (this.host) { this.order = [-1, 0, []]; this.onBand?.(this.order); } for (let n = FLOOR.bass; n < FLOOR.drums; n++) if (!this.port?.stand || this.on.has(n + '/1')) this.note(false, n, 0, 0); }
}
/** The tiles that join in when somebody lands here: two further along the row, one row behind. All stay on the floor. */
export function spread(t) { const x = t % ACROSS, y = Math.floor(t / ACROSS), side = x < 6 ? 2 : -2; return [y * ACROSS + x + side, (y < 4 ? y + 2 : y - 2) * ACROSS + x]; }
