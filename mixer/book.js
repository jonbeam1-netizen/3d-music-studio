// Keeps the books of the desk: every change is one small plain message { who, id, value }, so it can be undone,
// saved and sent to friends. who = 'spot1' ..., 'wall', 'beside' (three channels at once), 'board', 'whole' or 'desk' (for the two things that
// belong to the desk itself: 'before' 0 or 1, and 'mix' = the name of the starting mix).
import { MIX_CONTROLS, MIX_WHOLE, mixOf, plan } from './mixes.js';
import { keep } from '../sound/live/controls.js';

const MANY = 60, SOON = 800; // steps that can be undone; two moves of one control within this time (ms) are one step
export class Book {
  /** mixer = sound.mixer; strips and whole from strips.js; send(list) is told what the player here changed */
  constructor({ mixer, strips, whole, send = null, now = () => performance.now() }) {
    Object.assign(this, { mixer, strips, whole, send, now, back: [], forth: [], open: null, depth: 0, kept: null, mix: 'fresh', touched: false });
    this.by = new Map([...strips, whole].map((s) => [s.id, s])); this.time = -1e9;
  }
  get before() { return this.kept !== null; }
  /** The studio volume is only for this player: never sent, never part of a mix. */
  mine(who, id) { return who === 'whole' && id === 'volume'; }

  // ---- the player here ----
  /** From pressing a control to letting go of it: one step to undo. */
  begin() { if (this.before) this.compare(false); if (!this.depth++) this.open = new Map(); }
  end() { if (!this.depth || --this.depth) return; const s = this.open; this.open = null; if (s.size) this.step([...s.values()]); }
  step(list) {
    list = list.filter((c) => c.from !== c.to); if (!list.length) return; const t = this.now(), last = this.back.at(-1), one = list.length === 1 && last?.length === 1 && last[0].who === list[0].who && last[0].id === list[0].id && t - this.time < SOON && last[0].to === list[0].from;
    if (one) last[0].to = list[0].to; else { this.back.push(list); if (this.back.length > MANY) this.back.shift(); } this.time = t; this.forth.length = 0;
  }
  set(who, id, value) {
    const s = this.by.get(who), k = s?.controls.get(id); if (!k) return; if (this.before) this.compare(false); const from = s.get(id), to = keep(k, value); if (from === to) return;
    s.set(id, to); this.note(who, id, from, to); if (!this.mine(who, id)) { this.say([{ who, id, value: to }]); if (id !== 'mute' && id !== 'solo') this.touched = true; }
  }
  note(who, id, from, to) { if (!this.open) { this.step([{ who, id, from, to }]); return; } const key = who + '.' + id, o = this.open.get(key); if (o) o.to = to; else this.open.set(key, { who, id, from, to }); }
  say(list) { if (list.length) this.send?.(list); }
  /** Many changes at once, as one step. */
  many(list, more = []) {
    if (this.before) this.compare(false); const did = [];
    for (const c of list) { const s = this.by.get(c.who), k = s?.controls.get(c.id); if (!k) continue; const from = s.get(c.id), to = keep(k, c.value); if (from === to) continue; s.set(c.id, to); did.push({ who: c.who, id: c.id, from, to }); }
    if (did.length || more.length) { this.step([...more, ...did]); this.say([...more.map((c) => ({ who: c.who, id: c.id, value: c.to })), ...did.filter((c) => !this.mine(c.who, c.id)).map((c) => ({ who: c.who, id: c.id, value: c.to }))]); } return did.length;
  }
  /** One of the starting mixes. */
  choose(id) { const m = mixOf(id); if (!m) return; const was = this.mix; this.many(plan(m, this.strips, this.whole), was === id ? [] : [{ who: 'desk', id: 'mix', from: was, to: id }]); this.mix = id; this.touched = false; }
  /** A strip back to how its gear starts; its volume, place, MUTE and SOLO stay. */
  fresh(who) { const s = this.by.get(who); this.touched = true; return this.many([...s.controls.keys()].filter((id) => !OWN.includes(id) || !s.inMixes && id === 'volume').map((id) => ({ who, id, value: s.start(id) }))); }
  /** The next of the ready-made looks of the gear on this strip. Returns its name. */
  nextLook(who) {
    const s = this.by.get(who), all = s?.looks?.() || []; if (!all.length) return null; const from = s.look(), to = all[(all.findIndex((l) => l.id === from) + 1) % all.length], tone = [...s.controls.keys()].filter((id) => !OWN.includes(id));
    if (this.before) this.compare(false); const was = tone.map((id) => s.get(id)); s.setLook(to.id); this.touched = true;
    this.step([{ who, id: 'look', from, to: to.id }, ...tone.map((id, i) => ({ who, id, from: was[i], to: s.get(id) }))]); this.say([{ who, id: 'look', value: to.id }]); return to.name;
  }
  undo() { return this.turnBack(this.back, this.forth, 'from'); }
  redo() { return this.turnBack(this.forth, this.back, 'to'); }
  turnBack(a, b, side) {
    if (this.before) this.compare(false); const s = a.pop(); if (!s) return 0; b.push(s); this.time = -1e9; const list = s.map((c) => ({ who: c.who, id: c.id, value: c[side] })); this.put(list); this.say(list.filter((c) => !this.mine(c.who, c.id))); this.touched = true; return s.length;
  }
  /** BEFORE: the studio without any mixing. AFTER: your mix again. MUTE, SOLO and PEDALS stay as they are. */
  compare(on, tell = true) {
    if (on === this.before) return;
    if (on) {
      this.kept = []; for (const s of this.strips) if (s.inMixes) for (const id of MIX_CONTROLS) if (s.controls.has(id)) this.kept.push({ who: s.id, id, value: s.get(id) }); for (const id of MIX_WHOLE) this.kept.push({ who: 'whole', id, value: this.whole.get(id) });
      this.put(this.kept.map((c) => ({ ...c, value: this.by.get(c.who).start(c.id) })));
    } else { const k = this.kept; this.kept = null; this.put(k); }
    if (tell) this.say([{ who: 'desk', id: 'before', value: on ? 1 : 0 }]);
  }

  // ---- friends ----
  put(list) { for (const c of list) if (c.id === 'look') this.by.get(c.who)?.setLook?.(c.value); for (const c of list) if (c.who === 'desk') this.own(c); else if (c.id !== 'look') this.by.get(c.who)?.set(c.id, c.value); }
  own(c) { if (c.id === 'mix' && mixOf(c.value)) { this.mix = c.value; this.touched = false; } else if (c.id === 'before') this.compare(!!c.value, false); }
  /** What a friend changed: takes effect, but is not ours to undo and is not sent on. */
  apply(list) {
    for (const c of Array.isArray(list) ? list : [list]) {
      if (!c || typeof c !== 'object' || this.mine(c.who, c.id)) continue; if (c.who === 'desk') { this.own(c); continue; } const s = this.by.get(c.who); if (!s) continue;
      if (c.id === 'look') { s.setLook?.(c.value); this.touched = true; continue; } if (!s.controls.has(c.id) || !Number.isFinite(c.value)) continue;
      const k = this.kept?.find((q) => q.who === c.who && q.id === c.id); if (k) k.value = keep(s.controls.get(c.id), c.value); else s.set(c.id, c.value); this.touched = true; // while BEFORE is on it counts when AFTER comes back
    }
  }

  // ---- saving ----
  /** Everything as plain data. While BEFORE is on, your mix is what is saved. */
  data() {
    const desk = structuredClone(this.mixer.state()); for (const s of this.strips) for (const m of channelsOf(s)) desk.spots[m] ||= { kind: this.mixer.peek(m).kind, look: this.mixer.look(m), values: this.mixer.all(m), base: null }; // also what nobody has touched yet, so that a friend's desk is whole
    for (const c of this.kept || []) if (c.who === 'whole') desk.whole[c.id] = c.value; else for (const [m, v] of this.by.get(c.who).spread?.(c.id, c.value) || [[c.who, c.value]]) if (desk.spots[m]) desk.spots[m].values[c.id] = v;
    const others = {}; for (const s of this.strips) if (!channelsOf(s).length) others[s.id] = Object.fromEntries([...s.controls.keys()].map((id) => [id, s.get(id)])); return { v: 1, mix: this.mix, touched: this.touched, desk, others };
  }
  load(d) {
    this.kept = null; this.back.length = this.forth.length = 0; if (!d || typeof d !== 'object') return; if (d.desk) { this.mixer.load(d.desk); for (const s of this.strips) for (const m of channelsOf(s)) if (!d.desk.spots?.[m]) { const own = this.mixer.start(m); for (const id of s.controls.keys()) this.mixer.set(m, id, own[id]); } } // not in there: nobody had touched it
    for (const [who, o] of Object.entries(d.others || {})) { const s = this.by.get(who); if (s && !channelsOf(s).length) for (const id of ['mute', ...s.controls.keys()]) if (s.controls.has(id) && Number.isFinite(o?.[id])) s.set(id, o[id]); }
    if (mixOf(d.mix)) this.mix = d.mix; this.touched = !!d.touched;
  }
}
const OWN = ['volume', 'pan', 'pedals', 'mute', 'solo'];
/** The channels of the live desk that a strip turns; none for something that only looks like a strip. */
const channelsOf = (s) => s.members || (s.looks ? [s.id] : []);
