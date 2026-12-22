// Runs in the sound thread, loaded there before Wavehouse's own module (shell.js, host.guest).
// The door: when machines run and Play is pressed, the song starts 0.1 s later, and the page is told at which sample. So
// the machines know the first beat beforehand and hit it exactly, also on a slow computer.
// With friends in a room (desk/together.js) the start waits until the page knows when it is for everybody, and the song can
// lean: run a little quicker or slower, until it is where the others are. Only its time leans, never a tune.
import { Sequencer } from './wavehouse/engine/seq/sequencer.js';

const door = (globalThis.__studioDoor ||= { hold: 0, wait: false, warp: 0, move: 0, rest: 0, go: null, ports: new Set(), say(m) { for (const p of this.ports) p.postMessage(m); } });
const S = Sequencer.prototype;
if (!S.__studio && typeof S.onSession === 'function' && typeof S.run === 'function') {
  S.__studio = true; const on = S.onSession, run = S.run;
  S.onSession = function (op, session, ...rest) {
    if (op.op === 'play' || op.op === 'stop') { this.__held = null; door.go = null; door.warp = door.move = door.rest = 0; }
    if (op.op === 'play' && door.hold > 0 && !this.playing && session.playing !== undefined) { // without `playing` it is the end of a count-in: that one is known beforehand anyway
      const at = currentFrame + Math.ceil(door.hold * sampleRate / 128) * 128; this.__held = { at, args: [op, session, ...rest] }; if (door.wait) this.__held.wait = true; door.say({ type: 'start', held: door.wait, time: at / sampleRate, step: op.fromStep || 0 }); return undefined;
    }
    return on.call(this, op, session, ...rest);
  };
  S.run = function (...a) {
    const h = this.__held, frames = a[4]; if (h?.wait && door.go) { const at = Math.floor(door.go.time * sampleRate / frames) * frames; h.at = at; h.wait = false; h.from = door.go; door.go = null; door.say({ type: 'start', time: h.from.time, step: h.from.step }); }
    if (h && currentFrame >= h.at) { this.__held = null; on.apply(this, h.args); if (h.wait) door.say({ type: 'start', time: currentFrame / sampleRate, step: h.args[0].fromStep || 0 }); else if (h.from) { const late = (currentFrame - h.from.time * sampleRate) * Math.max(1, a[0].bpm) / 15 / sampleRate; this.pos = h.from.step + (late > 0.05 ? late : 0); } } // said too late: in the middle of it, but in time
    if (this.playing && door.move) { this.pos = Math.max(0, this.pos + door.move); door.move = 0; this.flush = true; }
    if (!this.playing || (!door.warp && !door.rest)) return run.apply(this, a);
    const sr = this.sr; if (door.rest > 0) { this.sr = sr * 1e5; door.rest -= frames / sr; } else this.sr = sr / (1 + door.warp); try { return run.apply(this, a); } finally { this.sr = sr; }
  };
}
try {
  registerProcessor('studio-door', class extends AudioWorkletProcessor {
    constructor() { super(); door.ports.add(this.port); this.port.onmessage = ({ data: m }) => { if (m.type === 'hold') { door.hold = m.seconds; door.wait = !!m.wait; } else if (m.type === 'go') door.go = m; else if (m.type === 'warp') door.warp = m.w; else if (m.type === 'move') { door.move = m.steps; door.rest = m.wait; } else if (m.type === 'bye') { door.ports.delete(this.port); this.over = true; } }; }
    process() { return !this.over; }
  });
} catch { /* it is there already */ }
