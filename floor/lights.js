// What each tile shows right now: the show that runs by itself, below the colours of those who step on it.
import { damp, frac } from '../core/util.js';
import { TILES, middle } from './place.js';
import { LAND, RUN, spread } from './play.js';
import { paint, paletteOf } from './shows.js';

export class Lights {
  constructor(tiles) { this.tiles = tiles; this.base = new Float32Array(TILES * 3); this.glow = new Float32Array(TILES * 3); this.hot = new Float32Array(TILES); this.stood = Array(TILES).fill(null); this.later = []; this.slow = 0; this.live = 0; this.kick = 0; }
  /** Somebody stepped here. c: colour (linear r, g, b); at: { x, z, yaw, side } of the foot; wait: seconds until it sounds */
  step(tile, vel, kind, c, at, trail, wait = 0) {
    if (at) this.tiles.print(at.x, at.z, at.yaw, at.side, c, 0.8 + 3.2 * trail); if (wait > 0.03) { this.later.push({ t: wait, tile, vel, kind, c, at }); this.touch(tile, c, 0.5); return; } this.sound(tile, vel, kind, c, at);
  }
  /** Nothing that was still to come lights up any more. */
  quiet() { this.later.length = 0; }
  touch(tile, c, k) { for (let i = 0; i < 3; i++) this.glow[tile * 3 + i] = Math.max(this.glow[tile * 3 + i], c[i] * k); }
  sound(tile, vel, kind, c, at) {
    this.touch(tile, c, 1.1 + 1.5 * vel); this.hot[tile] = Math.max(this.hot[tile], 0.35 + 0.95 * vel * vel); const [x, z] = at ? [at.x, at.z] : middle(tile);
    this.tiles.burst(x, z, c, kind === LAND ? 46 : kind === RUN ? 12 : 5, kind === LAND ? 1.05 : 0.55 + 0.3 * vel);
    if (kind === LAND) { this.tiles.ring(x, z, c, 1); spread(tile).forEach((t, i) => this.later.push({ t: 0.03 + i * 0.035, tile: t, vel: 0.6, kind: 0, c, quiet: true })); }
  }
  /** v: the settings; held: Map tile -> colour of who stands there; beat: beats, or null */
  update(dt, v, held, beat, energy) {
    for (let i = this.later.length - 1; i >= 0; i--) { const l = this.later[i]; if ((l.t -= dt) > 0) continue; this.later.splice(i, 1); if (l.quiet) { this.touch(l.tile, l.c, 1.7); this.hot[l.tile] = Math.max(this.hot[l.tile], 0.3); } else this.sound(l.tile, l.vel, l.kind, l.c, l.at); }
    this.live = damp(this.live, beat !== null ? 1 : 0, 1.6, dt); this.slow += dt * 0.75; const at = beat ?? this.slow; paint(this.base, v.show, at, this.live, energy, paletteOf(v.colours, v.mood));
    const pulse = beat === null ? 0 : Math.pow(1 - frac(beat), 2), out = this.tiles.light, bright = 0.55 + 2.5 * v.glow, fade = Math.exp(-dt / (0.10 + 1.5 * v.trail * v.trail)), cool = Math.exp(-dt * 6.5);
    for (let t = 0; t < TILES; t++) {
      const c = held.get(t); this.hot[t] *= cool; let top = 0; for (let i = 0; i < 3; i++) { const o = t * 3 + i; this.glow[o] = c ? Math.max(this.glow[o] * cool, c[i] * (1.15 + 0.25 * pulse)) : this.glow[o] * fade; top = Math.max(top, this.glow[o]); }
      const under = 1 - 0.85 * Math.min(1, top * 1.2); for (let i = 0; i < 3; i++) out[t * 4 + i] = bright * (this.base[t * 3 + i] * under * 0.85 + this.glow[t * 3 + i] * (0.86 + 0.24 * pulse)); out[t * 4 + 3] = this.hot[t] * 1.1;
    }
  }
}
