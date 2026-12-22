// Brings the giant cable synth into the studio's sound thread, as one more channel of the live desk named 'wall'.
// plug.js loads this file there. Nothing in sound/ has to change: the Player learns one more message, { type: 'wall' }.
// Notes and knobs come the same way as for all gear: { type: 'note', id: 'wall' } and { type: 'param', id: 'wall' }.
import { Player } from '../../sound/live/player.js';
import { giveEngines } from '../../sound/engines/engine.js';
import { fader } from '../../sound/live/strip.js';
import { LOOK, WallSynth } from './WallSynth.js';

const TRIM = 2; // dB: its patches are a little softer than the desk's middle
/** The wall as a piece of gear that hears the other six and can feed the effects board. */
class WallGear extends WallSynth {
  constructor(player) { super('wall', player.sr); this.player = player; this.params.volume = 0; /* tells the desk to leave its loudness alone */ this.count = 0; this.info = null; this.wasOn = false; /** its strip on the desk, and how far that was open a moment ago (fader, MUTE and SOLO together) */ this.strip = null; this.open = 1; }
  render(L, R, n, at) {
    const { spots, desk, playing } = this.player; for (let i = 0; i < spots.length; i++) if (playing[i] && spots[i].gear !== this && /^spot[1-6]$/.test(spots[i].id)) this.hear(+spots[i].id[4] - 1, desk.strips[i].L, desk.strips[i].R, n, at);
    const on = super.render(L, R, n, at), b = desk.board, [l, r] = this.more, s = this.strip, to = s ? s.gate * fader(s.now[0]) : 1; let g = this.open; this.open = to; if (!b || (g === 0 && to === 0)) return on;
    // its own cable into the pedals follows its fader, its MUTE and the SOLO of others, gliding just as the strip does (sound/live/strip.js)
    let any = false; for (let k = 0; k < n; k++) if (l[k] || r[k]) { any = true; break; } if (any) { b.fed = true; const up = (to - g) / n; for (let k = 0; k < n; k++) { g += up; b.L[at + k] += l[k] * g; b.R[at + k] += r[k] * g; } } return on;
  }
  /** Lamps, needles, cables: about 30 times a second, and once more when it falls silent. */
  tell(n) { const on = this.activeCount() > 0; if ((this.count += n) < 0.03 * this.sr || !this.info || !(on || this.wasOn)) return; this.count = 0; this.wasOn = on; const d = this.info; this.info = null; this.look(d); if (!on) d.fill(0, 16); this.player.say({ type: 'wall', data: d }, [d.buffer]); }
}
const { take, process } = Player.prototype;
Player.prototype.take = function (m) {
  if (m.type !== 'wall') return take.call(this, m);
  if (m.bytes && !this.wall) try { giveEngines({ wall: m.bytes }); this.wall = new WallGear(this); const s = this.channel('wall'), i = this.spots.indexOf(s); s.gear = this.wall; s.base = 1; this.wall.strip = this.desk.strips[i]; this.wall.strip.look(TRIM, [], false, 0); } catch (e) { this.say({ type: 'wall', error: String(e && e.message || e) }); return; }
  if (!this.wall) return; if (m.wake) this.wall.wake(); if (m.lend) this.wall.info = m.lend.length === LOOK ? m.lend : new Float32Array(LOOK);
};
Player.prototype.process = function (outputs, n, frame) {
  const heard = process.call(this, outputs, n, frame), w = this.wall; if (!w) return heard; w.tell(n);
  const o = outputs[this.out('scope')]; if (o && o.length > 1) { if (w.activeCount() > 0) { o[0].set(w.more[2]); o[1].set(w.more[3]); } else { o[0].fill(0); o[1].fill(0); } } // SCOPE X and Y: which output that is stands in sound/live/places.js
  return heard;
};
