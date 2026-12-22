// Small maths helpers. Everything here is frame-rate independent.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export const frac = (v) => v - Math.floor(v);
export const wrapAngle = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
// Move a towards b; lambda = how quickly (per second).
export const damp = (a, b, lambda, dt) => b + (a - b) * Math.exp(-lambda * dt);
export const dampAngle = (a, b, lambda, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-lambda * dt));

export function rng(seed) {
  let s = seed >>> 0;
  const f = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (a, b) => a + (b - a) * f();
  f.pick = (list) => list[Math.floor(f() * list.length) % list.length];
  return f;
}

// A springy value (exact solution, so it behaves the same at any frame rate).
export class Spring {
  constructor(value = 0, freq = 3, damping = 0.5) {
    this.x = value; this.v = 0; this.w = freq * TAU; this.z = Math.min(damping, 0.999);
  }
  step(target, dt) {
    const { w, z } = this;
    const wd = w * Math.sqrt(1 - z * z);
    const e = Math.exp(-z * w * dt);
    const c = Math.cos(wd * dt), s = Math.sin(wd * dt);
    const d = this.x - target;
    const k = (this.v + z * w * d) / wd;
    this.x = target + e * (d * c + k * s);
    this.v = e * (this.v * c - (z * w * k + wd * d) * s);
    return this.x;
  }
  set(v) { this.x = v; this.v = 0; }
}
