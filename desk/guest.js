// Runs in the sound thread, also in the one that makes a WAV file. A sampler track whose sound is a capsule (capsule.js) is
// played by the studio's own machine, with its place on the mixer: the same code as live.
import { SamplerTrack } from './wavehouse/engine/dsp/sampler.js';
import { KINDS } from '../sound/kinds.js';
import { MixedGear } from '../sound/live/mixed.js';
import { readyEngines } from '../sound/live/engines-now.js';
import { ECHO_TIMES } from '../sound/live/controls.js';
import { openCapsule, retime } from './capsule.js';

const P = SamplerTrack.prototype, WANT = ['load', 'setParam', 'noteOn', 'noteOff', 'allOff', 'activeCount', 'render', 'readPlaces'];
for (const k of WANT) if (typeof P[k] !== 'function') throw new Error('SamplerTrack.' + k + ' is gone');
if (!P.__guest) {
  P.__guest = true; const own = Object.fromEntries(WANT.map((k) => [k, P[k]])), opened = new Map();
  /** This track's sound has changed: which machine is it now? */
  const change = (t) => {
    const sound = t.key ? t.bank.get(t.key) : null; if (t.key && !sound) return; // still on its way: what is there plays on
    t.gearKey = t.key; let c = t.key ? opened.get(t.key) : null; if (t.key && c === undefined) { c = openCapsule(sound.levels?.[0]?.[0]); if (opened.size > 200) opened.clear(); opened.set(t.key, c); }
    if (!c || !KINDS[c.gear]) { t.gear = t.lanes = t.keys = null; return; } // an ordinary sound, or a machine this studio does not know: next to silent
    const body = JSON.stringify([c.gear, c.mix, c.look, c.even, c.level, c.echo]), params = { ...c.params };
    try {
      if (!t.gear || t.gearBody !== body) {
        if (KINDS[c.gear].file) readyEngines([KINDS[c.gear].file]); t.gear?.allOff(); const m = c.mix, wet = !m || m.room > 0 || m.space > 0 || m.echo > 0;
        t.gear = new MixedGear(c.gear, t.id, t.sr, { look: c.look, mix: m, level: c.level || 0, even: c.even || 0, rooms: wet, bpm: t.shared.bpm || 120 }); t.gearBody = body; t.gearEcho = c.echo; pace(t); t.gear.load({ params }, true);
      } else t.gear.load({ params }, false);
    } catch { t.gear = t.lanes = t.keys = null; return; }
    const tapes = c.tapes?.list || {}; for (const k in t.gearTapes || {}) if (!(k in tapes)) t.gear.setParam(k, new Float32Array(0)); for (const k in tapes) t.gear.setParam(k, retime(tapes[k], c.tapes.rate, t.sr)); t.gearTapes = tapes; // the player's own recordings
    t.keys = c.keys || null; t.lanes = c.lanes || null; if (t.lanes) for (const k in t.lanes) lane(t, k, t.base[t.map.index[k]]);
  };
  const pace = (t) => { t.gearBpm = t.shared.bpm || 120; const e = t.gearEcho; if (e) t.gear.tempo(t.gearBpm, ECHO_TIMES[Math.round(e[0])] ?? e[0], e[1]); else t.gear.tempo(t.gearBpm); };
  const lane = (t, id, v) => { const l = t.lanes[id]; if (l && Number.isFinite(v)) t.gear.setParam(l[0], l[1] + v * (l[2] - l[1])); };
  const gear = (t) => { if (t.gearKey !== t.key) change(t); return t.gear || null; };
  P.load = function (track, snap) { own.load.call(this, track, snap); if (gear(this) && this.lanes) for (const k in this.lanes) lane(this, k, this.base[this.map.index[k]]); };
  P.setParam = function (id, v) { own.setParam.call(this, id, v); if (gear(this) && this.lanes) lane(this, id, v); };
  const real = (t, p) => { const k = t.keys?.[p]; return k === undefined ? p : Array.isArray(k) ? k[0] : k; }, tune = (t, p) => { const k = t.keys?.[p]; return Array.isArray(k) ? k[1] : 0; }; // keyFor in capsule.js
  P.noteOn = function (p, v, pan, rel, slide, semis) { const g = gear(this); if (g) g.noteOn(real(this, p), v, pan || 0, rel || 0, slide || 0, (semis || 0) + tune(this, p)); else own.noteOn.call(this, p, v, pan, rel, slide, semis); };
  P.noteOff = function (p) { const g = gear(this); if (g) g.noteOff(real(this, p)); else own.noteOff.call(this, p); };
  P.allOff = function () { this.gear?.allOff(); own.allOff.call(this); };
  P.activeCount = function () { return gear(this) ? this.gear.activeCount() : own.activeCount.call(this); };
  P.readPlaces = function (out) { if (this.gear) out.length = 0; else own.readPlaces.call(this, out); };
  P.render = function (L, R, n, at) { const g = gear(this); if (!g) return own.render.call(this, L, R, n, at); if (this.gearBpm !== this.shared.bpm) pace(this); return g.render(L, R, n, at); };
}
