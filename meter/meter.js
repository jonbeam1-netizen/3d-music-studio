// The level meter on the page side: listens to a sound node, keeps the live dB and the last minute, draws panel and screens.
import { drawMeter, History, lampAt, TARGETS } from './draw.js';
import { Peaks } from './peaks.js';

const KEY = 'studio-meter';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

export class Meter {
  constructor() {
    this.target = TARGETS.find((t) => t.id === read().target) || TARGETS[0];
    this.history = new History(); /** the live level in dB and the red light */ this.peaks = new Peaks(); this.screens = new Set(); this.node = null; this.last = 0; this.silent = 0;
    this.now = { momentary: -Infinity, short: -Infinity, integrated: -Infinity, range: 0, peak: -Infinity, peakNow: -Infinity, topMomentary: -Infinity, topShort: -Infinity, match: 1, left: -Infinity, right: -Infinity, seconds: 0 };
  }

  /** Listen to `source` (before the volume knob, so turning it down at home does not change the measure). */
  async listen(source) {
    const c = source.context;
    if (this.context !== c) { await c.audioWorklet.addModule(new URL('./worklet.js', import.meta.url)); this.context = c; }
    this.stop(); this.source = source;
    this.node = new AudioWorkletNode(c, 'loudness', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit' });
    this.node.port.onmessage = (e) => this.take(e.data);
    source.connect(this.node);
  }
  stop() { if (!this.node) return; try { this.source.disconnect(this.node); } catch { /* already gone */ } this.node.port.postMessage('end'); this.node = null; }

  take(now) { this.now = now; this.peaks.take(now); this.history.add(now.momentary); this.draw(); }
  /** Somebody clicked the red light. True when it was on. */
  calm() { if (!this.peaks.over) return false; this.peaks.clear(); this.now = { ...this.now }; this.draw(); return true; }

  /** Forget everything and measure from here: for a new song. */
  reset() { if (this.node) this.node.port.postMessage('reset'); this.history.clear(); this.peaks.reset(); this.now = { ...this.now, momentary: -Infinity, short: -Infinity, integrated: -Infinity, range: 0, peak: -Infinity, topMomentary: -Infinity, topShort: -Infinity, left: -Infinity, right: -Infinity, seconds: 0 }; this.draw(); }

  setTarget(id) { this.target = TARGETS.find((t) => t.id === id) || this.target; try { localStorage.setItem(KEY, JSON.stringify({ target: this.target.id })); } catch { /* private window */ } this.draw(); }

  /** A canvas to keep up to date. `after` runs when it was redrawn (a 3D texture sets needsUpdate there); `seen` may say it is not worth drawing now. */
  add(canvas, after, seen) { const s = { canvas, g: canvas.getContext('2d'), after, seen }; this.screens.add(s); this.paint(s); return () => this.screens.delete(s); }
  paint(s) { if (s.seen && !s.seen()) return; drawMeter(s.g, s.canvas.width, s.canvas.height, this); if (s.after) s.after(); }
  draw() { for (const s of this.screens) this.paint(s); }
}

const STYLE = `
.meter{position:fixed;right:16px;bottom:16px;width:min(620px,calc(100vw - 32px));background:#1b100e;color:#fdeedd;border-radius:16px;padding:10px;box-shadow:0 10px 30px #0008;font:600 15px "Trebuchet MS","Segoe UI",sans-serif;z-index:20}
.meter[hidden]{display:none}
.meter canvas{width:100%;display:block;border-radius:10px}
.meter div{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.meter button{font:inherit;color:inherit;background:#3a241e;border:0;border-radius:9px;padding:9px 12px;cursor:pointer}
.meter button:hover{background:#4a2f27}.meter button:focus-visible{outline:2px solid #fdeedd}
.meter button[aria-pressed=true]{background:#3fd0bd;color:#0d2b28}
.meter .last{margin-left:auto}
.meter .shut{position:absolute;right:-10px;top:-14px;width:36px;height:36px;padding:0;border-radius:50%;font-size:22px;line-height:1}`;

/** The panel at the corner of the page. Returns { el, show(on), get open }. */
export function meterPanel(meter, onClose) {
  if (!document.getElementById('meter-style')) document.head.append(Object.assign(document.createElement('style'), { id: 'meter-style', textContent: STYLE }));
  const el = Object.assign(document.createElement('section'), { className: 'meter', hidden: true }); el.setAttribute('aria-label', 'Level meter');
  const canvas = Object.assign(document.createElement('canvas'), { width: 1200, height: 675 }), row = document.createElement('div');
  const btn = (t, f, cls = '') => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: t, className: cls }); b.onclick = f; row.append(b); return b; };
  const picks = TARGETS.map((t) => { const b = btn(`${t.name} \u2212${-t.lufs}`, () => { meter.setTarget(t.id); mark(); }); b.title = `Aim for ${t.lufs} LUFS`; return [t.id, b]; });
  const mark = () => { for (const [id, b] of picks) b.setAttribute('aria-pressed', String(id === meter.target.id)); };
  btn('Start over', () => meter.reset(), 'last').title = 'Forget what was measured and start a new song';
  const api = { el, get open() { return !el.hidden; }, show(on) { el.hidden = !on; if (on) meter.draw(); else if (onClose) onClose(); } };
  const shut = btn('\u00d7', () => api.show(false), 'shut'); shut.setAttribute('aria-label', 'Close');
  const onLamp = (e) => { const r = canvas.getBoundingClientRect(), k = canvas.width / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k, [a, b, w, h] = lampAt(canvas.width, canvas.height); return meter.peaks.over > 0 && x > a && x < a + w && y > b && y < b + h; };
  canvas.onclick = (e) => { if (onLamp(e)) meter.calm(); }; canvas.onpointermove = (e) => { const on = onLamp(e); canvas.style.cursor = on ? 'pointer' : ''; canvas.title = on ? 'Went over 0 dB. Click to switch the light off' : ''; };
  el.append(canvas, row, shut); document.body.append(el); mark(); meter.add(canvas, null, () => !el.hidden);
  return api;
}
