// The page's side of the live desk: knows how every knob of every spot stands, tells the sound thread, and remembers
// the desk of each piece of gear when it is swapped, so it comes back as it was left. Nothing in here makes sound.
import { CHANNEL, WHOLE, keep, startsOf } from './controls.js';
import { lookOf, looksOf } from './looks.js';
import { PLACES } from './places.js';

const KNOB = new Map(CHANNEL.map((k) => [k.id, k])), ALL = new Map(WHOLE.map((k) => [k.id, k])), OWN = CHANNEL.filter((k) => k.own).map((k) => k.id);

const FIXED = [...PLACES, 'board'];
/** A channel nobody has touched. What stands beside the tables and the board are always the same thing, so they have their look from the start. */
const blank = (id) => { const own = FIXED.includes(id); return { kind: own ? id : null, look: 'start', values: { ...startsOf(CHANNEL), ...(own ? lookOf(id).mix : {}) }, kept: new Map(), bases: new Map() }; };

export class Mixer {
  /** send(message): to the sound thread. volume(v): turns the user's own loudness, which sits behind everything. */
  constructor(send, volume) { this.send = send; this.turn = volume; /** @type {Map<string, any>} */ this.spots = new Map(); this.whole = startsOf(WHOLE); this.seen = new Set(); }
  get channelControls() { return CHANNEL; }
  get wholeControls() { return WHOLE; }
  /** Ids of the spots, in the order of their channels. What stands beside the tables (places.js) comes last, if it was ever touched; the effects board ('board') is no spot, but has the same knobs. */
  get ids() { const l = [...this.spots.keys()].filter((k) => k !== 'board' && !PLACES.includes(k)); return [...l, ...PLACES.filter((k) => this.spots.has(k))]; }
  /** Told of every change: ('spot1' or 'whole', id of the knob, value). Returns the way to stop. */
  watch(fn) { this.seen.add(fn); return () => this.seen.delete(fn); }
  tell(who, id, v) { for (const f of this.seen) f(who, id, v); }

  spot(id) { let s = this.spots.get(id); if (!s) { s = blank(id); this.spots.set(id, s); } return s; }
  /** The same, without giving an unknown spot a channel. */
  peek(id) { return this.spots.get(id) || blank(id); }
  /** What a spot starts with while this gear stands on it. */
  start(id, look) { const s = this.peek(id); return { ...startsOf(CHANNEL), ...(s.kind ? lookOf(s.kind, look || s.look).mix : {}) }; }
  /** GearSound calls this when gear is put on a spot. @returns what the sound thread must know with it */
  put(id, kind) {
    const s = this.spot(id);
    if (s.kind !== kind) {
      if (s.kind) s.kept.set(s.kind, { look: s.look, values: { ...s.values } });
      s.kind = kind; const old = s.kept.get(kind), mine = Object.fromEntries(OWN.map((k) => [k, s.values[k]])); s.look = old ? old.look : 'start';
      s.values = { ...(old ? old.values : this.start(id)), ...mine }; this.tell(id, 'look', s.look);
    }
    return { mix: { ...s.values }, eq: lookOf(kind, s.look).eq };
  }
  /** Where the instrument's own volume knob stands when nobody turned it; `volume` = where it stands now. */
  base(id, volume) {
    const s = this.spot(id), was = s.bases.get(s.kind); if (was && was.at === volume) return was.base; s.bases.set(s.kind, { base: volume, at: volume }); return volume;
  }
  /** The knob was turned (`picked` false) or a sound was picked that brings its own volume. */
  turned(id, volume, picked) {
    const s = this.spot(id), was = s.bases.get(s.kind) || { base: volume }; s.bases.set(s.kind, { base: picked ? volume : was.base, at: volume }); if (picked) this.send({ type: 'base', id, value: volume });
  }

  /** Turn a knob of one spot. */
  set(id, control, value) {
    const k = KNOB.get(control); if (!k) return; const s = this.spot(id), v = keep(k, value); if (s.values[control] === v) return;
    s.values[control] = v; this.send({ type: 'mix', id, values: { [control]: v } }); this.tell(id, control, v);
  }
  get(id, control) { return this.peek(id).values[control]; }
  /** All knobs of one spot, as they stand. */
  all(id) { return { ...this.peek(id).values }; }
  /** Back to how this gear starts; one knob, or all but the volume, place, mute and solo. */
  reset(id, control) { const from = this.start(id); for (const k of CHANNEL) if (control ? k.id === control : !k.own) this.set(id, k.id, from[k.id]); }

  /** The ready-made looks for the gear on a spot: [{ id, name, knobs }]. `knobs` = settings of the instrument itself that go with it, or null. */
  looks(id) { const s = this.peek(id); return s.kind ? looksOf(s.kind).looks.map((l) => ({ id: l.id, name: l.name, knobs: l.knobs })) : []; }
  look(id) { return this.peek(id).look; }
  setLook(id, look) {
    const s = this.spot(id); if (!s.kind) return; const l = lookOf(s.kind, look), from = this.start(id, l.id), values = {}; s.look = l.id;
    for (const k of CHANNEL) if (!k.own) { values[k.id] = s.values[k.id] = from[k.id]; this.tell(id, k.id, from[k.id]); }
    this.send({ type: 'mix', id, values, eq: l.eq }); this.tell(id, 'look', l.id);
  }

  /** Turn a knob of the whole studio. */
  setWhole(control, value) {
    const k = ALL.get(control); if (!k) return; const v = keep(k, value); if (this.whole[control] === v) return; this.whole[control] = v;
    if (control === 'volume') this.turn(v); else this.send({ type: 'whole', values: { [control]: v } }); this.tell('whole', control, v);
  }
  getWhole(control) { return this.whole[control]; }

  /** Everything as plain data, for saving a song or for friends. The user's own volume is left out. */
  state() { const { volume, ...whole } = this.whole; return { whole, spots: Object.fromEntries([...this.spots].map(([id, s]) => [id, { kind: s.kind, look: s.look, values: { ...s.values }, base: s.bases.get(s.kind) || null }])) }; }
  load(d) {
    for (const [k, v] of Object.entries(d?.whole || {})) if (k !== 'volume') this.setWhole(k, v);
    for (const [id, o] of Object.entries(d?.spots || {})) { const s = this.spot(id); if (o.kind && o.base) { s.bases.set(o.kind, { ...o.base }); if (o.kind === s.kind) this.send({ type: 'base', id, value: o.base.base }); } if (o.kind && o.kind !== s.kind) { s.kept.set(o.kind, { look: o.look, values: { ...startsOf(CHANNEL), ...o.values } }); for (const k of OWN) if (o.values && k in o.values) this.set(id, k, o.values[k]); continue; } if (s.kind && o.look && o.look !== s.look) this.setLook(id, o.look); for (const [k, v] of Object.entries(o.values || {})) this.set(id, k, v); }
  }
  /** After the sound thread was started: everything that is not as it starts. */
  resend() { const values = {}; for (const k of WHOLE) if (k.id !== 'volume' && this.whole[k.id] !== k.default) values[k.id] = this.whole[k.id]; if (Object.keys(values).length) this.send({ type: 'whole', values }); }
}
