// The sounds of the pool table, all made here: ball on ball, cushion, cue tip, pocket. Small and dull, far below the music.
// Nothing is copied from Jon's pool game (the licence of its sound files is not written down there).
// They go where the basement's sound goes (sound.from('basement'), before that exists sound.sum), so volume, mute and
// "what do I hear from the other floor" count for them too.
export const LEVELS = [['quiet', 0.45], ['normal', 1], ['off', 0]];
const TAU = Math.PI * 2, TOP = 0.16; // the loudest single hit, as a part of full scale

/** One dry sound as samples: parts = [frequency, strength, seconds until it is down to a third]; hiss = [strength, seconds, how dull 0..1] */
function make(c, seconds, parts, hiss, soft = 0.0004) {
  const n = Math.ceil(seconds * c.sampleRate), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let s = 1234567, low = 0;
  for (let i = 0; i < n; i++) { const t = i / c.sampleRate; let v = 0; for (const [f, a, q] of parts) v += a * Math.sin(TAU * f * t) * Math.exp(-t / q); s = (s * 48271) % 2147483647; low += (s / 1073741823.5 - 1 - low) * (1 - hiss[2]); v += low * hiss[0] * Math.exp(-t / hiss[1]); d[i] = v * Math.min(1, t / soft) * Math.min(1, (n - i) / 60); }
  let top = 0; for (const v of d) top = Math.max(top, Math.abs(v)); for (let i = 0; i < n; i++) d[i] /= top || 1; return b;
}
export class PoolSound {
  constructor() { this.level = 0; this.near = 1; this.last = new Map(); }
  plug(sound) { this.sound = sound; }
  ready() {
    const s = this.sound, c = s?.context; const into = s?.from?.('basement') || s?.sum; if (!c || !into) return null; if (this.context === c && this.into === into) return c; this.context = c; this.into = into;
    this.set = { ball: make(c, 0.07, [[1180, 0.6, 0.007], [1830, 0.42, 0.0045], [620, 0.35, 0.010]], [0.5, 0.0022, 0.45]), cushion: make(c, 0.16, [[96, 1, 0.034], [168, 0.45, 0.02]], [0.5, 0.014, 0.93], 0.0022), tip: make(c, 0.10, [[410, 0.8, 0.012], [760, 0.45, 0.007], [190, 0.5, 0.02]], [0.45, 0.004, 0.7], 0.0007), pocket: make(c, 0.24, [[88, 1, 0.05], [143, 0.5, 0.035]], [0.6, 0.03, 0.95], 0.003), cloth: make(c, 0.08, [[120, 1, 0.014]], [0.3, 0.008, 0.92], 0.0015) };
    this.out = c.createGain(); this.dull = c.createBiquadFilter(); this.dull.type = 'lowpass'; this.dull.frequency.value = 3600; this.dull.connect(this.out).connect(into); return c;
  }
  play(name, strength, x = 0, wait = 0, tune = 1) {
    const k = LEVELS[this.level][1] * this.near; if (k < 0.01 || strength < 0.02) return; const c = this.ready(); if (!c || c.state !== 'running' && !(c instanceof OfflineAudioContext)) return; const t = c.currentTime + wait;
    if (t - (this.last.get(name) ?? -1) < 0.012) return; this.last.set(name, t); // fifteen balls that part at once are one crack, not fifteen
    const q = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); q.buffer = this.set[name]; q.playbackRate.value = tune; g.gain.value = TOP * k * Math.min(1, strength); p.pan.value = Math.max(-0.5, Math.min(0.5, x)); q.connect(g).connect(p).connect(this.dull); q.start(t); q.onended = () => p.disconnect();
  }
  /** Something hit (pool/physics.js). side(x, z): -1 .. 1 = left or right for the listener */
  hit(e, side) {
    const v = e.speed || 0, x = side ? side(e.x, e.z) : 0; if (e.type === 'ballBall') this.play('ball', 0.85 * Math.pow(v / 6, 0.75), x, 0, 0.97 + (e.ball * 7 + e.other * 3) % 9 * 0.008); else if (e.type === 'cushion') this.play('cushion', 0.75 * Math.pow(v / 6, 0.8), x); else if (e.type === 'cueStrike') this.play('tip', 0.18 + 0.6 * Math.pow(v / 10, 0.8), x); else if (e.type === 'pocket') this.play('pocket', 0.35 + 0.3 * Math.min(1, v / 3), x, 0.04); else if (e.type === 'tableBounce' || e.type === 'railBounce') this.play('cloth', 0.25 * Math.min(1, v / 1.5), x);
  }
}
