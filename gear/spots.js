// The gear spots: which piece stands where, flipping through the gear, its sound, and remembering
// everything. Each spot is one plain object { gear, params, pattern }, ready to be sent to friends.
import * as T from '../lib/three.module.min.js';
import { GEAR, gearById } from './list.js';
import { glowTex } from '../core/textures.js';
import { clamp, damp, ease } from '../core/util.js';
import { barSeconds, barTime } from '../sound/live/bars.js';

const KEY = 'studio3d.spots', LINEUP = ['drumbox', 'acidbox', 'chordsynth', 'glowsynth', 'homekeys', 'punchbox'];
const SWAP = 0.5;

export class Spots {
  /** places: [{ x, y, z, rot }]; sound: GearSound; live(): may notes be sent? moved(i): something at spot i moved */
  constructor({ scene, places, materials, clock, sound, live, moved }) {
    Object.assign(this, { clock, sound, live, moved, materials }); this.pool = new Map(); this.timer = null;
    const kept = this.read(); if (kept?.bpm) clock.setBpm(kept.bpm);
    this.list = places.map((p, i) => {
      const holder = new T.Group(); holder.position.set(p.x, p.y, p.z); holder.rotation.y = p.rot; scene.add(holder); holder.updateMatrixWorld(true);
      return { i, id: 'spot' + (i + 1), place: p, holder, gear: null, data: null, kept: {}, awake: 1, swap: null, loading: false };
    });
    this.list.forEach((s, i) => {
      const k = kept?.spots?.[i]; if (k?.kept && typeof k.kept === 'object') s.kept = k.kept;
      const id = gearById(k?.now?.gear) ? k.now.gear : LINEUP[i % LINEUP.length]; this.fill(s, id, k?.now?.gear === id ? k.now : null);
      sound.put(s.id, s.gear.sound, s.gear.data().params);
    });
    clock.onTempo = () => { for (const s of this.list) s.awake = Math.max(s.awake, 0.8); this.changed(); };
    addEventListener('pagehide', () => this.save()); this.sparks = new Sparks(scene);
  }
  // ---- what stands on a spot ----
  take(id) { const free = this.pool.get(id); return free?.length ? free.pop() : gearById(id).build({ materials: this.materials, clock: this.clock }); }
  /** What a piece starts with: the second of its kind in the room starts differently. */
  fresh(s, id) { const g = gearById(id); return this.list.some((o) => o !== s && o.gear?.info === g.info) ? g.second || null : null; }
  fill(s, id, data) {
    const g = this.take(id); g.info = gearById(id).info; g.plug(this.port(s)); g.load(data || this.fresh(s, id)); s.gear = g; s.data = { gear: id, ...g.data() }; s.awake = 1.2;
    g.group.position.set(0, 0, 0); g.group.rotation.set(0, 0, 0); g.group.scale.setScalar(1); s.holder.add(g.group); g.update(0.5); s.holder.updateMatrixWorld(true); return g;
  }
  port(s) {
    const ok = () => this.live() && !s.loading, { sound } = this;
    return { noteOn: (p, v, t, slide, semis) => { if (ok()) sound.noteOn(s.id, p, v, t, slide, semis); }, noteOff: (p, t) => { if (ok()) sound.noteOff(s.id, p, t); }, param: (p, v, t) => { if (!s.loading && !(t && !this.live())) sound.param(s.id, p, v, t); }, unqueue: () => sound.unqueue(s.id),
      ready: () => !s.loading && !!sound.ready, now: () => sound.now, rate: () => sound.context?.sampleRate, where: (i) => this.list[i]?.gear?.info.name, // is the sound awake; the sound clock; what stands on spot i
      /** Record what the studio plays ('mix') or one spot, whole bars, from the next bar if a beat runs. -> { from, to, take } or null while the sound sleeps */
      tape: (what, bars) => { if (!ok() || !sound.ready) return null; const from = barTime(this.clock) ?? sound.now + 0.05, to = from + barSeconds(this.clock, bars); return { from, to, take: sound.record({ what, raw: true, from, to }) }; },
      changed: () => { s.awake = Math.max(s.awake, 0.8); this.changed(); } };
  }
  /** Flip to the next (1) or previous (-1) piece of gear. */
  flip(s, dir) {
    const at = GEAR.findIndex((g) => g.info === s.gear.info), id = GEAR[(at + dir + GEAR.length) % GEAR.length].info.id, old = s.gear;
    this.finish(s); old.stop(); old.letGo(); s.kept[s.data.gear] = old.data(); old.plug(null);
    s.swap = { t: 0, dir, old }; this.fill(s, id, s.kept[id]); this.move(s); this.quietly(s); this.changed();
    this.sparks.burst(s.holder.localToWorld(new T.Vector3(0, 0.10, 0)));
    return s.gear;
  }
  /** The old sound fades in a blink, then the new one takes its place. */
  quietly(s) {
    this.sound.unqueue(s.id); this.sound.param(s.id, 'volume', 0); if (s.loading) return; s.loading = true;
    setTimeout(() => { s.loading = false; this.sound.remove(s.id); this.sound.put(s.id, s.gear.sound, s.gear.data().params); }, 70);
  }
  finish(s) { const w = s.swap; if (!w) return; s.swap = null; s.holder.remove(w.old.group); w.old.group.scale.setScalar(1); const id = w.old.info.id; if (!this.pool.has(id)) this.pool.set(id, []); this.pool.get(id).push(w.old); s.gear.group.scale.setScalar(1); s.gear.group.position.set(0, 0, 0); s.gear.group.rotation.set(0, 0, 0); }
  move(s) { // the old one slips away to one side, the new one hops in from the other
    const w = s.swap, a = clamp(w.t / 0.22, 0, 1), b = clamp((w.t - 0.06) / (SWAP - 0.06), 0, 1), o = w.old.group, n = s.gear.group;
    const out = a * a; o.visible = a < 1; o.scale.setScalar(Math.max(0.02, 1 - 0.75 * out)); o.position.set(-w.dir * 0.42 * out, 0.10 * Math.sin(a * 2.2), 0); o.rotation.y = w.dir * 0.5 * out;
    const back = 1 + 2.2 * Math.pow(b - 1, 3) + 1.2 * Math.pow(b - 1, 2); n.visible = b > 0; n.scale.setScalar(Math.max(0.02, 0.30 + 0.70 * back)); n.position.set(w.dir * 0.40 * (1 - ease(Math.min(1, b * 1.3))), 0.13 * Math.sin(Math.min(1, b * 1.15) * Math.PI), 0); n.rotation.y = -w.dir * 0.45 * (1 - ease(Math.min(1, b * 1.2)));
    s.holder.updateMatrixWorld(true);
  }
  /** using = the spot somebody is playing right now */
  update(dt, using) {
    for (const s of this.list) {
      s.gear.used = s === using; if (s.swap) { s.swap.t += dt; this.moved(s.i); if (s.swap.t >= SWAP) { s.swap.old.group.visible = true; this.finish(s); s.holder.updateMatrixWorld(true); } else this.move(s); }
      s.awake -= dt; if (s === using) s.awake = 1.5; if (s.awake > 0 || s.gear.running) s.gear.update(dt);
    }
    this.sparks.update(dt);
  }
  // ---- remembering ----
  changed() { if (!this.timer) this.timer = setTimeout(() => this.save(), 400); }
  snapshot() { for (const s of this.list) s.data = { gear: s.gear.info.id, ...s.gear.data() }; return { v: 1, bpm: this.clock.bpm, spots: this.list.map((s) => ({ now: s.data, kept: s.kept })) }; }
  save() { clearTimeout(this.timer); this.timer = null; try { localStorage.setItem(KEY, JSON.stringify(this.snapshot())); } catch { /* private window: just not remembered */ } }
  read() { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && v.v === 1 ? v : null; } catch { return null; } }
}

class Sparks { // a handful of warm dots when gear is swapped
  constructor(scene, n = 36) {
    this.n = n; this.life = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); this.g = g;
    this.m = new T.PointsMaterial({ map: glowTex(1.6), color: new T.Color('#ffc36b').multiplyScalar(2.4), size: 0.055, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
    this.o = new T.Points(g, this.m); this.o.frustumCulled = false; this.o.visible = false; scene.add(this.o);
  }
  burst(at) { this.life = 0.75; this.o.visible = true; for (let i = 0; i < this.n; i++) { const a = i / this.n * 6.283 + Math.random() * 0.3, r = 0.30 + Math.random() * 0.25; this.p.set([at.x + Math.cos(a) * r, at.y + Math.random() * 0.12, at.z + Math.sin(a) * r * 0.6], i * 3); this.v.set([Math.cos(a) * 0.55, 0.25 + Math.random() * 0.75, Math.sin(a) * 0.45], i * 3); } }
  update(dt) { if (this.life <= 0) return; this.life -= dt; if (this.life <= 0) { this.o.visible = false; return; } for (let i = 0; i < this.n * 3; i++) { this.v[i] = damp(this.v[i], i % 3 === 1 ? 0.05 : 0, 3.5, dt); this.p[i] += this.v[i] * dt; } this.m.opacity = Math.min(1, this.life * 2.2) * 0.9; this.g.attributes.position.needsUpdate = true; }
}
