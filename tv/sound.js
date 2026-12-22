// The small, quiet voice of the TV: a few soft tones made with Web Audio, nothing recorded. Every tone is out of one row of
// five (C, E flat, F, G, B flat), so whatever happens in the game fits together, and with a lot of music too.
const ROW = [48, 51, 53, 55, 58], hz = (n) => 440 * 2 ** ((n - 69) / 12), note = (i) => ROW[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5), LOUD = 0.085; // LOUD: on purpose far below the instruments of the studio
export class Blips {
  constructor() { this.out = null; this.near = 0; this.volume = 0.5; this.last = 0; this.count = 0; }
  /** into: where the room of the TV is heard (GearSound.from('basement'), sound helper) */
  plug(context, into) {
    const c = this.c = context, g = this.out = c.createGain(), low = c.createBiquadFilter(), high = c.createBiquadFilter(); g.gain.value = 0; low.type = 'lowpass'; low.frequency.value = 2600; high.type = 'highpass'; high.frequency.value = 170; this.bus = c.createGain(); this.bus.connect(high).connect(low).connect(g).connect(into); this.set();
  }
  /** near: 0 far away or nobody plays, 1 in front of it */
  set(near = this.near, volume = this.volume) { this.near = near; this.volume = volume; const v = LOUD * near * volume ** 1.6; if (this.out && Math.abs(v - (this.sent ?? -1)) > 1e-4) { this.sent = v; this.out.gain.setTargetAtTime(v, this.c.currentTime, 0.06); } }
  get on() { return !!this.out && this.c.state === 'running' && this.near * this.volume > 0.001; }
  tone(i, { type = 'triangle', long = 0.12, vel = 1, after = 0, to = null } = {}) {
    const c = this.c, t = c.currentTime + after, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(hz(note(i)), t); if (to !== null) o.frequency.exponentialRampToValueAtTime(hz(note(to)), t + long); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + long); o.connect(g).connect(this.bus); o.start(t); o.stop(t + long + 0.02); this.count++; o.onended = () => { this.count--; g.disconnect(); };
  }
  hear(events) {
    if (!this.on) return; let n = 0; const now = this.c.currentTime; for (const [e, a, b, , d] of events) {
      if (this.count > 14 || ++n > 6) return;
      if (e === 'pop') this.tone(5 + Math.min(d || 1, 13), { long: 0.17, vel: 0.62, after: (n - 1) * 0.035 }); else if (e === 'crack') this.tone(6, { type: 'square', long: 0.05, vel: 0.16 });
      else if (e === 'pad') this.tone(4, { type: 'sine', long: 0.13, vel: 0.8 }); else if ((e === 'wall' || e === 'steel') && now - this.last > 0.05) { this.last = now; this.tone(e === 'wall' ? 2 : 12, { type: 'sine', long: 0.05, vel: 0.26 }); }
      else if (e === 'run') this.tone(10, { type: 'sine', long: Math.max(0.12, b * 1.1), vel: 0.34, to: 15 }); else if (e === 'take') [7, 9, 11].forEach((i, k) => this.tone(i, { after: k * 0.06, vel: 0.5 })); else if (e === 'wave') this.tone(3, { type: 'sine', long: 0.55, vel: 1, to: 0 }); else if (e === 'saved') this.tone(8, { vel: 0.6, long: 0.25, to: 11 });
      else if (e === 'go') this.tone(8, { vel: 0.4, to: 10 }); else if (e === 'lost') [6, 4, 2].forEach((i, k) => this.tone(i, { after: k * 0.13, long: 0.24, vel: 0.6 })); else if (e === 'clear') [5, 7, 8, 10, 12].forEach((i, k) => this.tone(i, { after: k * 0.09, long: 0.3, vel: 0.55 })); else if (e === 'over') [5, 3, 1, 0].forEach((i, k) => this.tone(i, { after: 0.4 + k * 0.2, long: 0.42, vel: 0.6 }));
    }
  }
}
