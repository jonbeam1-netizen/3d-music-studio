// The warm chord synth, played by an engine: the same instrument as sound/gear/chordSynth2.js to the last formula, at a
// quarter of the work. Knobs, wobble and the way each voice wants its filter stay there; the waves, the filter, the step to
// normal speed and the chorus are src/chord.cpp.
import { ChordSynth2, MORE } from '../gear/chordSynth2.js';
import { KNOBS } from '../gear/chordSynth.js';
import { EVERY } from '../dsp/poly.js';
import { startEngine } from './engine.js';
export { KNOBS, MORE };

// The list of numbers both sides share; the same as in src/chord.cpp.
const K = 0, DRIVE = 1, BACK = 2, BYKEY = 3, SAW = 4, PULSE = 5, SUB = 6, CA = 7, CD = 8, SUSTAIN = 9, FLOOR = 10, CLIMB = 11, GATESTEP = 12, WIDTH = 13, WIDTHENV = 14, PLAIN = 15, LIFT = 16, CUT = 17, CUTA = 18, MODE = 19, HISS = 32, VOICE = 64;
const ON = 0, DT = 1, GSTEP = 2, VEL = 3, CR = 4, ENV = 5, STAGE = 6, GATE = 7, G = 8, FIELDS = 16;

export class ChordSix extends ChordSynth2 {
  constructor(id, sampleRate) {
    super(id, sampleRate);
    const e = startEngine('chord', sampleRate), x = e.x; this.x = x; this.eL = e.L; this.eR = e.R; this.io = new Float64Array(x.memory.buffer, x.io(), VOICE + 8 * FIELDS);
    const io = this.io; this.chorus = { set(mode, now) { io[MODE] = mode; if (now) x.jump(mode); }, clear() {} };
    this.voices.forEach((v, i) => { const forget = v.clear; v.clear = () => { forget.call(v); x.clear(i); }; });
    this.snap();
  }
  /** LIGHT, from the next note after a silence. (?. = the browser may still hold an older engine file.) */
  setLight(on) { this.wish = on; if (!this.active) this.x.light?.(on ? 1 : 0); }
  noteOn(...a) { if (!this.active && this.wish !== undefined) this.x.light?.(this.wish ? 1 : 0); super.noteOn(...a); }
  clear() { if (this.x) this.x.quiet(); }
  tail() { return this.x.tail() > 1e-5; }
  /** What all voices share, handed over once for every 16 samples. */
  share() {
    const { io, s, mix } = this;
    io[K] = s.k; io[DRIVE] = s.drive; io[BACK] = s.back; io[BYKEY] = s.byKey ? 1 : 0; io[SAW] = s.saw; io[PULSE] = s.pulse; io[SUB] = s.sub; io[CA] = s.ca; io[CD] = s.cd; io[SUSTAIN] = s.sustain; io[FLOOR] = s.floor; io[CLIMB] = s.climb;
    io[GATESTEP] = s.gateStep; io[WIDTH] = s.width; io[WIDTHENV] = s.widthEnv; io[PLAIN] = mix[0] + mix[1]; io[LIFT] = mix[0]; io[CUT] = mix[2]; io[CUTA] = this.cutLow.a; for (let i = 0; i < 32; i++) io[HISS + i] = s.hiss[i];
  }
  /** As in dsp/poly.js, with the voices side by side in the engine. */
  render(outL, outR, n, at) {
    if (!this.active) return 0;
    const vs = this.voices, { io, x, eL, eR } = this;
    for (let i = 0; i < n;) {
      if (this.tick === 0) {
        if (this.sounding() === 0 && !this.tail()) { this.active = false; this.clear(); break; }
        const now = this.now, set = this.params, a = this.gliding, b = this.stepped;
        if (this.turned > 0) {
          const g = --this.turned === 0 ? 1 : this.g;
          for (let j = 0; j < a.length; j++) { const k = a[j]; now[k] += (set[k] - now[k]) * g; }
          for (let j = 0; j < b.length; j++) { const k = b[j]; now[k] = set[k]; }
        }
        this.loudStep = (now.volume * now.volume - this.loud) / EVERY;
        this.settle(); this.share();
        for (let j = 0; j < vs.length; j++) if (vs[j].on) vs[j].control(now);
      }
      const m = Math.min(n - i, EVERY - this.tick);
      for (let j = 0, o = VOICE; j < vs.length; j++, o += FIELDS) {
        const v = vs[j]; if (!v.on) { io[o + ON] = 0; continue; }
        io[o + ON] = 1; io[o + DT] = v.dt; io[o + GSTEP] = v.gStep; io[o + VEL] = v.velocity; io[o + CR] = v.cr; io[o + ENV] = v.env; io[o + STAGE] = v.stage; io[o + GATE] = v.gate; io[o + G] = v.g;
      }
      x.render(this.tick, m);
      for (let j = 0, o = VOICE; j < vs.length; j++, o += FIELDS) { const v = vs[j]; if (v.on) { v.env = io[o + ENV]; v.stage = io[o + STAGE]; v.gate = io[o + GATE]; v.g = io[o + G]; } }
      const l = this.l, r = this.r;
      for (let k = 0; k < m; k++) {
        this.loud += this.loudStep;
        let a = eL[k] * this.loud, b = eR[k] * this.loud;
        if (!(a > -8 && a < 8 && b > -8 && b < 8)) { a = 0; b = 0; this.problems++; for (const o of vs) this.kill(o); this.clear(); }
        outL[at + i + k] += a * l; outR[at + i + k] += b * r;
      }
      this.tick = (this.tick + m) & (EVERY - 1);
      i += m;
    }
    return this.activeCount();
  }
}
