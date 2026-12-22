// The drum set in the amp den: real recorded hits (sound/takes/, made by tools/sound_takes.py), played like an instrument
// and not like a machine: every drum has up to 15 hits from a whisper to as hard as it goes. A hit takes one of the
// nearest in strength, never the same twice, and brings it to exactly the asked strength. Around that:
//   cymbals ring on under new hits, and the more they swing the brighter the next one answers (Swing)
//   the wires under the snare buzz along with bass drum and toms
//   the foot, a shut hit or a hand stops what rings; cloth on the drums (RING) lets it die sooner
//   four rooms (SETS). Until the recordings are there a simple kit of our own plays.
// Interface: ROOM-GEAR.md. The page hands over the recordings with setParam('takes', ...), see drumPlay.js.
import { GearBase } from '../dsp/gearBase.js';
import { Space, Squeeze } from '../dsp/desk.js';
import { Noise, Svf, fall } from '../dsp/parts.js';
import { makeKit } from './drumKits.js';
import { TAKES } from './drumTakes.js';
import { DRUM_ALSO, ROOM_GEAR } from './roomGear.js';

export const KNOBS = ROOM_GEAR.drumSet.knobs, PRESETS = ROOM_GEAR.drumSet.sounds;
const db = (v) => Math.pow(10, v / 20), clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const MOST = 24, SLOTS = 34, SHORT = 1 / 32767;

// ---- the recordings, once for all drum sets of this thread ----
const have = new Map();
/** { name: 'sticks' | 'brushes', rate, L, R } with whole numbers up to 32767. */
export function giveTakes(t) {
  if (!t || !TAKES[t.name] || have.has(t.name) || !(t.L?.length > 9600) || t.R?.length !== t.L.length) return;
  let at = 0, top = 0; for (let i = 0; i < 9600; i++) { const v = Math.abs(t.L[i]); if (v > top && i < 4700) { top = v; at = i; } } // the mark: some browsers put a little silence in front
  have.set(t.name, { L: t.L, R: t.R, rate: t.rate, shift: at - 2400, rows: TAKES[t.name] });
}
export const haveTakes = (name) => have.has(name);

// ---- what is hit ----
// top: how loud the hardest hit is (dB, K-weighted, 0.2 s). side: -1 left, 1 right, seen from the stool. tau: seconds to 37 % with RING in the middle, on top of its own dying away.
// again: what an old hit of the same piece does when a new one comes (seconds). send: into the room, dB.
const drum = (top, side, tau, again, send, more) => ({ top, side, tau, again, send, metal: false, wires: 0, ...more }), metal = (top, side, tau, send, more) => ({ top, side, tau, again: 0, send, metal: true, wires: 0, ...more });
export const HITS = {
  kick: drum(-10.5, 0, 0.5, 0.05, -7, { wires: 0.35 }), snare: drum(-13, 0.05, 0.7, 0.06, 0), shot: drum(-11.5, 0.05, 0.7, 0.06, 0), click: drum(-19, -0.05, 2, 0.05, 0),
  smallTom: drum(-12.5, -0.32, 0.65, 0.08, -1, { wires: 0.9, from: 'tom', rate: 1.03 }), bigTom: drum(-12, 0.12, 0.75, 0.08, -1, { wires: 1, from: 'tom', rate: 0.82 }), floorTom: drum(-11, 0.42, 0.9, 0.09, -2, { wires: 0.7, rate: 0.96 }),
  shut: metal(-21.5, -0.42, 2, -3, { on: 'hat', again: 0.05 }), half: metal(-20, -0.42, 2.5, -3, { on: 'hat', again: 0.12 }), open: metal(-20, -0.42, 4, -3, { on: 'hat', again: 0.3 }), foot: metal(-24.5, -0.42, 2, -3, { on: 'hat', again: 0.05 }),
  crash: metal(-18.5, -0.3, 6, -2, { on: 'crash' }), ride: metal(-24, 0.5, 6, -4, { on: 'ride' }), bell: metal(-25, 0.5, 6, -4, { on: 'ride' }), edge: metal(-20, 0.5, 6, -2, { on: 'ride' }),
};
for (const [id, h] of Object.entries(HITS)) { h.id = id; h.from ??= id; h.rate ??= 1; h.on ??= id === 'shot' || id === 'click' ? 'snare' : id; }
const NOTES = { 36: 'kick', 38: 'snare', 40: 'shot', 37: 'click', 50: 'smallTom', 47: 'bigTom', 43: 'floorTom', 42: 'shut', 26: 'half', 46: 'open', 44: 'foot', 49: 'crash', 51: 'ride', 53: 'bell', 59: 'edge' };
const GRABS = { 27: 'hat', 28: 'crash', 29: 'ride' };
const PLAIN = { smallTom: 47, bigTom: 45, floorTom: 45, half: 46, open: 46, foot: 42, shut: 42, ride: 42, bell: 37, edge: 49, crash: 49, kick: 36, snare: 38, shot: 40, click: 37 };

// ---- where it stands ----
// ring: factor on tau (snare: once more for the snare); wet: the room in dB; low, high: tone of the whole set in dB; kick: dB; press: how much it is squeezed together
const SETS = [
  { takes: 'sticks', ring: 1, wet: -11, low: 0, high: -0.5, kick: 0, tune: 0, press: 0.35, space: { size: 0.5, time: 0.62, wait: 6, low: 140, high: 6500, dark: 3600, early: 0.7, sway: 4 } },
  { takes: 'sticks', ring: 0.16, wet: -23, low: 2, high: -1.5, kick: 1.5, tune: -0.6, press: 0.6, space: { size: 0.3, time: 0.2, wait: 2, low: 200, high: 5500, dark: 3500, early: 0.8, sway: 2 } },
  { takes: 'sticks', ring: 1.8, wet: -4.5, low: 0.5, high: -1, kick: 1, tune: 0.3, press: 0.3, space: { size: 1.3, time: 2.7, wait: 26, low: 150, high: 5500, dark: 2800, early: 0.35, sway: 12 } },
  { takes: 'brushes', ring: 1, snare: 0.3, wet: -10, low: 1, high: -1, kick: 0, tune: 0, press: 0.35, space: { size: 0.5, time: 0.75, wait: 7, low: 140, high: 6000, dark: 3200, early: 0.7, sway: 4 } },
];

class Voice {
  constructor() { this.on = false; }
  /** Adds n samples to (L, R), and what goes to the room to (sL, sR). plain = the lighter way of reading between two samples. */
  run(L, R, sL, sR, n, plain) {
    const { l, r, rate, end } = this; let { at, env, g, hL, hR } = this; const ef = this.fade, gl = this.gl, gr = this.gr, send = this.send, thin = this.thin, a = this.thinA; let top = 0;
    for (let i = 0; i < n; i++) {
      const k = at | 0; if (k >= end) { this.on = false; break; }
      const t = at - k; let x, y;
      if (t === 0) { x = l[k]; y = r[k]; }
      else if (plain) { x = l[k] + t * (l[k + 1] - l[k]); y = r[k] + t * (r[k + 1] - r[k]); }
      else { // a curve through four samples
        const c0 = l[k], m = l[k - 1], p = l[k + 1], q = l[k + 2], c1 = 0.5 * (p - m), c2 = m - 2.5 * c0 + 2 * p - 0.5 * q, c3 = 0.5 * (q - m) + 1.5 * (c0 - p); x = ((c3 * t + c2) * t + c1) * t + c0;
        const d0 = r[k], u = r[k - 1], v = r[k + 1], w = r[k + 2], d1 = 0.5 * (v - u), d2 = u - 2.5 * d0 + 2 * v - 0.5 * w, d3 = 0.5 * (w - u) + 1.5 * (d0 - v); y = ((d3 * t + d2) * t + d1) * t + d0;
      }
      if (thin > 0) { hL += a * (x - hL); hR += a * (y - hR); x -= thin * hL; y -= thin * hR; }
      env *= ef; x *= env * gl; y *= env * gr; L[i] += x; R[i] += y; sL[i] += x * send; sR[i] += y * send; const m = x < 0 ? -x : x; if (m > top) top = m; at += rate;
    }
    this.at = at; this.env = env; this.hL = hL; this.hR = hR; this.top = top; if (env < 3e-4) this.on = false;
  }
}

/** How much a cymbal swings, 0..1: hits push it, it calms down by itself. */
class Swing { constructor(sr, tau) { this.v = 0; this.down = fall(tau, sr / 32); } push(v) { this.v = Math.min(1, this.v + 0.42 * v * (1.15 - this.v)); } }

export class DrumSet extends GearBase {
  constructor(id, sr) {
    super(id, sr, ROOM_GEAR.drumSet);
    this.voices = Array.from({ length: SLOTS }, () => new Voice()); this.luck = new Noise(20261221); this.last = {}; this.light = false; this.calm = 0;
    this.swing = { hat: new Swing(sr, 0.5), crash: new Swing(sr, 1.6), ride: new Swing(sr, 1.3) };
    this.space = null; this.set = -1; this.glue = new Squeeze(sr); this.sL = new Float64Array(32); this.sR = new Float64Array(32); this.dL = new Float64Array(32); this.dR = new Float64Array(32);
    this.buzz = new Noise(77); this.bandL = new Svf(sr, 3400, 0.7); this.bandR = new Svf(sr, 3900, 0.7); this.shake = 0; this.shakeUp = 1 - fall(0.0008, sr); this.shakeDown = 1 - fall(0.055, sr);
    this.lowL = this.lowR = this.highL = this.highR = 0; this.lowA = 1 - Math.exp(-2 * Math.PI * 130 / sr); this.highA = 1 - Math.exp(-2 * Math.PI * 5200 / sr);
    this.simple = null; this.g = {}; this.settle();
  }
  setLight(on) { this.light = !!on; }
  setParam(id, v) { if (id === 'takes') { giveTakes(v); return; } super.setParam(id, v); }
  /** The recordings for this setting, else the other ones, else none. */
  get store() { const s = SETS[this.now.set] || SETS[0]; return have.get(s.takes) || have.get('sticks') || have.get('brushes') || null; }
  settle() {
    const n = this.now, s = SETS[n.set] || SETS[0], g = this.g;
    if (n.set !== this.set) { this.set = n.set; this.space = new Space(this.sr, s.space); this.glue.set({ thr: -21, ratio: 2.5, attack: 18, release: 140, gain: 5, mix: s.press, deaf: 90 }); }
    const part = (x) => (x < 0.5 ? Math.pow(2 * x, 1.6) : db(7 * (2 * x - 1)));
    g.kick = part(n.kick) * db(s.kick); g.metal = part(n.metal); g.wet = n.room <= 0.002 ? 0 : db(s.wet + (n.room - 0.5) * 22); g.wires = n.wires * n.wires * 5; g.low = db(s.low) - 1; g.high = db(s.high) - 1;
    for (const w of Object.values(this.swing)) w.v *= w.down;
    // the foot on the hi-hat holds what still rings
    const p = this.live.pedal; if (p !== this.foot) { this.foot = p; if (p > 0.3) this.stop('hat', p > 0.75 ? 0.03 : 0.5 * Math.pow(0.12, (p - 0.3) / 0.45), 'loose'); }
  }
  /** What rings on this piece dies away within about 3 tau. */
  stop(on, tau, which) { const f = fall(tau, this.sr); for (const v of this.voices) if (v.on && v.hit.on === on && (!which || v.hit.id === 'open' || v.hit.id === 'half')) v.fade = Math.min(v.fade, f); }
  silence() { for (const v of this.voices) v.on = false; for (const w of Object.values(this.swing)) w.v = 0; this.shake = 0; this.calm = 0; this.lowL = this.lowR = this.highL = this.highR = 0; this.bandL.clear(); this.bandR.clear(); this.space?.clear(); this.glue.clear(); this.simple?.allOff(); }
  busy() { return this.calm < 0.35 * this.sr || this.voices.some((v) => v.on) || (this.simple !== null && this.simple.activeCount() > 0); }

  noteOn(pitch, vel, pan, rel, slide, semis) {
    this.wake(); this.calm = 0; const strong = Number.isFinite(vel) ? clamp(vel, 0, 1) : 0.8, note = DRUM_ALSO[pitch] || pitch;
    if (GRABS[note]) { this.stop(GRABS[note], 0.025 + 0.4 * (1 - strong) * (1 - strong)); this.swing[GRABS[note]].v *= 0.2; return; }
    let id = NOTES[note]; if (note === 22) { const p = this.live.pedal; id = p > 0.75 ? 'shut' : p > 0.3 ? 'half' : 'open'; } if (!id) return;
    const hit = HITS[id], store = this.store;
    if (hit.on === 'hat') { if (id === 'shut' || id === 'foot') this.stop('hat', 0.022); else if (id === 'half') this.stop('hat', 0.06); }
    if (!store) { if (!this.simple) this.simple = makeKit('drumSet', this.sr, 'breaks'); this.simple.noteOn(PLAIN[id], strong, 0, 0, 0, semis || 0); return; }
    this.play(hit, store, strong, clamp(+slide || 0, 0, 1), Number.isFinite(semis) ? semis : 0);
  }
  /** Letting go does nothing: a hand on the cymbal is a note of its own (GRABS). */
  noteOff() {}
  play(hit, store, strong, where, semis) {
    const rows = store.rows[hit.from] || store.rows[hit.from === 'bell' || hit.from === 'edge' ? (hit.from === 'bell' ? 'ride' : 'crash') : 'snare'], n = this.now, s = SETS[n.set] || SETS[0], luck = this.luck, sw = this.swing[hit.on];
    // how loud it shall be, and which hit of the drummer that was
    const under = (14 + 28 * n.touch) * Math.pow(1 - strong, 1.05), want = hit.top - under + 0.7 * luck.next() - (hit.metal ? 0 : 2.5 * where), real = rows[rows.length - 1][2] - (14 + 28 * 0.5) * Math.pow(1 - strong, 1.05) + (hit.metal && sw ? 7 * sw.v : 5 * where);
    let best = 0, miss = 1e9; const had = this.last[hit.from]; for (let i = 0; i < rows.length; i++) { const d = Math.abs(rows[i][2] - real) + 3.4 * Math.abs(luck.next()) + (i === had ? 5 : 0); if (d < miss) { miss = d; best = i; } } this.last[hit.from] = best;
    const row = rows[best], v = this.room(hit); for (const o of this.voices) if (o.on && o !== v && o.hit === hit && hit.again) o.fade = Math.min(o.fade, fall(hit.again, this.sr));
    const gain = db(want - row[2] + row[3]) * SHORT;
    v.on = true; v.hit = hit; v.l = store.L; v.r = store.R; v.at = row[0] + store.shift; v.end = v.at + row[1] + 200; v.at = Math.max(2, v.at);
    v.rate = store.rate / this.sr * hit.rate * Math.pow(2, (n.tune + s.tune * (hit.metal ? 0 : 1) + semis) / 12) * (1 + (hit.metal ? 0.006 : 0.0035) * luck.next());
    v.env = 1; const ring = Math.pow(6, 2 * n.ring - 1) * s.ring * (hit.on === 'snare' ? s.snare || 1 : 1), tau = hit.tau * (hit.metal ? Math.sqrt(ring) : ring) * 1.6; v.fade = tau > 12 ? 1 : fall(tau, this.sr); v.age = 0;
    const p = clamp(hit.side + 0.03 * luck.next(), -1, 1); v.gl = gain * (p > 0 ? 1 - 0.55 * p : 1); v.gr = gain * (p < 0 ? 1 + 0.55 * p : 1); v.send = db(hit.send); v.thin = hit.metal ? 0 : 0.75 * where; v.thinA = 1 - Math.exp(-2 * Math.PI * (hit.on === 'snare' ? 330 : 190) / this.sr); v.hL = v.hR = 0; v.top = 1;
    if (sw) sw.push(strong);
  }
  /** A free voice; when there are too many the quietest goes, but never the hit that just came. */
  room(hit) {
    let free = null, count = 0, same = 0, quiet = null, low = 1e9; for (const v of this.voices) { if (!v.on) { free ??= v; continue; } count++; if (v.hit.on === hit.on) same++; const w = v.top * (v.hit.on === hit.on ? 1 : 3); if (w < low) { low = w; quiet = v; } }
    if (quiet && (count >= (this.light ? 12 : MOST) || (hit.metal && same >= (this.light ? 4 : 7)))) quiet.fade = Math.min(quiet.fade, fall(0.03, this.sr));
    return free || quiet;
  }
  run(L, R, n) {
    const { g, voices, sL, sR, dL, dR, light } = this; for (let i = 0; i < n; i++) { sL[i] = sR[i] = dL[i] = dR[i] = 0; }
    let rattle = false; const wires = light ? 0 : g.wires;
    for (const v of voices) if (v.on) { // the loudness of a part goes in here, so its knob also moves what rings
      const h = v.hit, part = h.metal ? g.metal : h.id === 'kick' ? g.kick : 1, a = v.gl, b = v.gr; v.gl *= part; v.gr *= part;
      if (h.wires && wires > 0) { rattle = true; v.run(dL, dR, sL, sR, n, light); } else v.run(L, R, sL, sR, n, light); v.gl = a; v.gr = b;
    }
    if (rattle || this.shake > 1e-6) { // the wires jump off the skin with every swing of the drums beside them
      const { bandL, bandR, buzz, shakeUp, shakeDown } = this; let s = this.shake;
      for (let i = 0; i < n; i++) { const d = Math.abs(dL[i] + dR[i]) * 0.5, m = d - 0.004; s += (m > s ? shakeUp : shakeDown) * ((m > 0 ? m : 0) - s); const w = Math.min(0.12, s) * wires * (0.35 + Math.min(1, d * 12)), x = buzz.next() * w, y = buzz.next() * w; bandL.run(x); bandR.run(y); const bl = bandL.band * 0.5, br = bandR.band * 0.5; L[i] += dL[i] + bl; R[i] += dR[i] + br; sL[i] += bl * 0.5; sR[i] += br * 0.5; }
      this.shake = s < 1e-7 ? 0 : s;
    }
    if (this.simple !== null && this.simple.activeCount() > 0) { dL.fill(0); dR.fill(0); this.simple.render(dL, dR, n, 0); for (let i = 0; i < n; i++) { L[i] += 0.5 * dL[i]; R[i] += 0.5 * dR[i]; } }
    if (g.wet > 0) { for (let i = 0; i < n; i++) { sL[i] *= g.wet; sR[i] *= g.wet; } this.space.run(sL, sR, L, R, n); }
    let top = 0; const { lowA, highA } = this;
    for (let i = 0; i < n; i++) { // tone of the place
      const x = L[i], y = R[i]; this.lowL += lowA * (x - this.lowL); this.lowR += lowA * (y - this.lowR); this.highL += highA * (x - this.highL); this.highR += highA * (y - this.highR);
      L[i] = x + g.low * this.lowL + g.high * (x - this.highL); R[i] = y + g.low * this.lowR + g.high * (y - this.highR); const m = Math.abs(L[i]) + Math.abs(R[i]); if (m > top) top = m;
    }
    if (top > 2e-5) this.calm = 0; else this.calm += n;
    this.glue.run(L, R, n);
  }
}
