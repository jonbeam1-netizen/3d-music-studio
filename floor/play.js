// Feet make music: who stands on which tile, what sounds, and the band that wakes up under dancing robots.
// Which notes they are and what the band plays is worked out in sound/gear/roomPlay.js; here it is only sent to the sound.
import { FLOOR } from '../sound/gear/roomGear.js';
import { Dance, eventsAt, floorPitch, grooveBar, grooveLevel, snapStep } from '../sound/gear/roomPlay.js';
import { BAR } from '../gear/steps.js';
import { ACROSS, TILES } from './place.js';
import { clamp } from '../core/util.js';

/** How a step was made. */ export const WALK = 0, RUN = 1, LAND = 2, SPREAD = 3;
const SHORT = 0.42, REST = 5, DIM = 1.6, BORED = 30; // seconds: a passing step; standing still until a tile goes to sleep (one more while several robots hold a chord); its light goes out over the last of them; without a step by anybody until the band winds down
export class Play {
  /** clock: the studio's; onNote(tile, strength, when): for the lights of a note that comes later */
  constructor({ clock, values }) { Object.assign(this, { clock, values, port: null, held: new Map(), loose: [], dance: new Dance(), energy: 0, sent: 0, robots: 0, players: 1, level: 0, order: null, quietBars: 0, on: new Map(), stop: false, /** the switch on the stand; without it only the lights play */ sounds: false, t: 0, rest: REST, stepped: 0 }); this.band = { play: (step, time, len, count) => this.bar(step, time, len, count), forget: () => { this.port?.unqueue(); this.now = null; } }; this.orders = new Map(); }
  get p() { return this.values.v; }
  // ---- the sound: the floor's own engine, or another machine that stands in for it ----
  plug(port) { this.port = port; }
  note(on, note, vel, time, robot = 0) {
    const s = this.port; if (!s || (on && !this.sounds)) return; if (!s.stand) { on ? s.noteOn(note, vel, time, robot) : s.noteOff(note, time); return; }
    if (note >= FLOOR.drums) return; const key = note + '/' + (note < FLOOR.bass ? 0 : 1); let q = floorPitch(this.p, note, robot); if (on) { this.on.set(key, (this.on.get(key) || new Set()).add(q)); s.noteOn(q, vel * (note >= FLOOR.bass ? 0.6 : 1), time, 0); } else { for (const o of this.on.get(key) || [q]) s.noteOff(o, time); this.on.delete(key); }
  }
  /** When something that is stepped now should sound: at once, or on the next beat of the grid. */
  when() { const now = this.port?.now ?? 0, at = this.clock.running ? this.clock.position() : null; if (at === null || !this.p.snap) return { time: 0, wait: 0 }; const wait = Math.max(0, snapStep(this.p, at) - at) * 15 / this.clock.bpm; return { time: wait ? now + wait : 0, wait }; }

  // ---- feet ----
  // held: who -> Map(tile -> { at: when it sounds (sound clock), t: when it was stepped on (own clock), on: does it sound? })
  // A tile under a foot does not sound for ever: after REST seconds without a new step it goes to sleep, sound and light.
  /** Does anybody but this one keep the tile sounding? */
  kept(tile, not) { for (const [w, h] of this.held) if (w !== not && h.get(tile)?.on) return true; return this.loose.some((l) => l.tile === tile); }
  /** steps: [[tile, strength, kind, ...]]; held: all tiles under this player's feet from now on, or null = as before. robot: 1 to 4. Gives when it sounds, in seconds from now. */
  steps(who, steps, held, robot) {
    const { time, wait } = this.when(), was = this.held.get(who) || new Map(), now = this.port?.now ?? 0;
    const lands = steps.some((s) => s[2] === LAND); // the light of a jump is big, its sound only a little louder than a step
    for (const [tile, vel, kind] of steps) {
      if (!(tile >= 0 && tile < TILES)) continue; this.stepped = this.t; this.dance.step(vel); if (!lands || kind === LAND) this.note(true, FLOOR.first + tile, lands ? 0.4 * vel : Math.min(1, vel), time, robot); if (held && !held.includes(tile)) this.loose.push({ tile, at: now + wait + SHORT }); else was.set(tile, { at: now + wait, t: this.t, on: true });
      if (kind === LAND) this.chord(tile, vel, (time || now) + 0.030, robot, now + wait);
    }
    if (held) { for (const [tile, h] of was) if (!held.includes(tile)) { was.delete(tile); this.off(tile, h, who, now); } for (const t of held) if (!was.has(t) && t >= 0 && t < TILES) was.set(t, { at: now, t: this.t, on: false }); } // a foot that is there without a step makes no sound
    was.size ? this.held.set(who, was) : this.held.delete(who); return wait;
  }
  off(tile, h, who, now) { if (h.on && !this.kept(tile, who)) this.note(false, FLOOR.first + tile, 0, h.at > now ? h.at + 0.12 : 0); h.on = false; }
  /** How much of this player's tile still shines, 1 to 0. */
  shine(h) { return h.on ? clamp((this.rest - (this.t - h.t)) / DIM, 0, 1) : 0; }
  sleep(dt) {
    this.t += dt; let awake = 0; for (const h of this.held.values()) if ([...h.values()].some((q) => q.on)) awake++; this.rest = awake > 1 ? REST + 1 : REST; const now = this.port?.now ?? 0;
    for (const [who, h] of this.held) for (const [tile, q] of h) if (q.on && this.t - q.t > this.rest) this.off(tile, q, who, now);
  }
  /** Landing from a jump: neighbours that go with this tile join in, one after the other. */
  chord(tile, vel, time, robot, now) { for (const [i, t] of spread(tile).entries()) { this.note(true, FLOOR.first + t, vel * (0.26 - 0.06 * i), time + 0.07 + i * 0.10, robot); this.loose.push({ tile: t, at: now + 0.9 }); } }
  leave(who) { this.steps(who, [], [], 0); }
  /** Everything stops: what sounds, what is still to come, and the band, until the floor was empty once. The feet stay where they are, asleep. */
  quiet() {
    this.stop = true; for (const h of this.held.values()) for (const q of h.values()) q.on = false; for (const k in this.dance) if (typeof this.dance[k] === 'number') this.dance[k] = 0; this.mute();
  }
  /** No sound any more, at once; the lights go on. */
  mute() {
    this.good = null; this.end(); this.port?.unqueue(); this.loose.length = 0; if (!this.port) return; if (this.port.stand) { for (const l of this.on.values()) for (const q of l) this.port.noteOff(q, 0); this.on.clear(); } else for (let i = 0; i < TILES; i++) this.port.noteOff(FLOOR.first + i, 0);
  }

  // ---- the band ----
  /** Only the host asks this; the others take what the host says (order). */
  plan(bar) { const p = this.p, tiles = [...new Set([...this.held.values()].flatMap((h) => [...h.keys()]))]; const shut = this.stop || !this.sounds; let level = shut ? 0 : grooveLevel({ ...p, wakes: Math.min(p.wakes, Math.max(1, this.players) - 1) }, this.robots, this.energy);
    if (level) this.good = { t: this.t, level }; else if (!shut && p.groove && this.playing && this.good && this.t - this.good.t < 0.8) level = this.good.level; // somebody was over the edge for a moment: no hole in the music
    const still = this.t - this.stepped - BORED; if (still > 0) level = Math.max(0, level - 1 - Math.floor(still * this.clock.bpm / 240)); // nobody dances: one level less with every bar, then silence; the next step brings it back
    return [bar, level, tiles.slice(0, 8)]; }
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
    this.host = host; if (robots > this.robots) this.stepped = this.t; this.robots = robots; this.players = players; this.energy = this.dance.energy(dt); if (!robots) this.stop = false; this.sleep(dt); const now = this.port?.now ?? 0;
    for (let i = this.loose.length - 1; i >= 0; i--) if (this.loose[i].at <= now) { const [l] = this.loose.splice(i, 1); if (!this.kept(l.tile)) this.note(false, FLOOR.first + l.tile, 0, 0); }
    if (Math.abs(this.energy - this.sent) > 0.015 || (this.sent && !this.energy)) { this.sent = this.energy < 0.004 ? 0 : this.energy; if (!this.port?.stand) this.port?.param('energy', this.sent); }
    const go = host ? this.plan(0)[1] > 0 : !this.stop && this.sounds && (this.order?.[1] || 0) > 0; if (go && !this.playing) { this.quietBars = this.idle = 0; this.now = null; const start = () => this.clock.start(this.band); if (host) { this.orders.clear(); this.tell(-1); this.orders.clear(); start(); } else if (this.clock.join) this.clock.join(null, start); else start(); } else if (this.playing && (this.quietBars > 1 || (this.idle = go ? 0 : (this.idle || 0) + dt) > 12)) this.end(); // the second: a clock that stands still
  }
  end() { if (!this.playing) return; this.clock.stop(this.band); this.port?.unqueue(); this.level = 0; this.now = null; this.orders.clear(); if (this.host) { this.order = [-1, 0, []]; this.onBand?.(this.order); } for (let n = FLOOR.bass; n < FLOOR.drums; n++) if (!this.port?.stand || this.on.has(n + '/1')) this.note(false, n, 0, 0); }
}
/** The tiles that join in when somebody lands here: two further along the row, one row behind. All stay on the floor. */
export function spread(t) { const x = t % ACROSS, y = Math.floor(t / ACROSS), side = x < 6 ? 2 : -2; return [y * ACROSS + x + side, (y < 4 ? y + 2 : y - 2) * ACROSS + x]; }
