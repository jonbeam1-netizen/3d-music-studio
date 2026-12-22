// How good the picture is, and how it finds that out by itself.
//   low     kept light (core/light.js), one soft shadow for the player, no corner shade, few picture dots, edges smoothed afterwards
//   medium  kept light, corner shade, finer shadow, up to a full HD picture
//   high    every lamp for real, sharpest
import { clamp } from './util.js';

export const LEVELS = [
  { id: 'low', mode: 'kept', lite: true, dots: 0.92e6, ratio: 1, samples: 0, ao: false, small: true, bloomStep: 4, shadow: 512, detail: 0.45, melt: 1.15 },
  { id: 'medium', mode: 'kept', lite: false, dots: 2.1e6, ratio: 1.25, samples: 4, ao: true, small: true, bloomStep: 2, shadow: 1024, detail: 0.8, melt: 0.8 },
  { id: 'high', mode: 'full', lite: false, dots: Infinity, ratio: 1.5, samples: 4, ao: true, small: false, bloomStep: 2, shadow: 1024, detail: 1.6, melt: 0.5 },
];

/** A first guess from the name of the graphics card. */
export function guess(renderer) {
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'), name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  let level = 1;
  if (/swiftshader|llvmpipe|basic render|software|mali|powervr|adreno|\bhd graphics|uhd graphics|gma/i.test(name)) level = 0;
  else if (/rtx|gtx (1[06]|9[78])|radeon (rx|pro)|arc\(tm\) [ab]\d|apple m\d+ (pro|max|ultra)/i.test(name)) level = 2;
  if ((navigator.hardwareConcurrency || 8) <= 4) level = Math.min(level, 1);
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) level = Math.min(level, 0);
  return { level, name };
}

// Watches how long pictures really take. Goes down quickly when it stutters, goes up only when the
// graphics card itself says there is a lot of room, and never up again to a level that failed here.
export class Auto {
  constructor(renderer, { get, set, kept }) {
    this.get = get; this.set = set; this.gl = renderer.getContext(); this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.top = kept?.top ?? 2; this.wait = 2.5; this.n = 0; this.t = 0; this.gaps = 0; this.mean = 0.02; this.slow = 0; this.work = []; this.open = []; this.busy = null; this.calm = 0;
  }
  rest(sec = 2.5) { this.wait = sec; this.n = 0; this.t = 0; this.mean = 0.02; this.slow = 0; this.work.length = 0; this.calm = 0; }
  /** Around the drawing of a picture, now and then: how long is the graphics card busy? */
  begin() { if (!this.ext || this.busy || this.open.length > 3 || this.wait > 0 || (this.tickN = (this.tickN || 0) + 1) % 7) return; this.busy = this.gl.createQuery(); this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.busy); }
  end() {
    const { gl, ext } = this; if (this.busy) { gl.endQuery(ext.TIME_ELAPSED_EXT); this.open.push(this.busy); this.busy = null; }
    const q = this.open[0]; if (q && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) { this.open.shift(); const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); if (!gl.getParameter(ext.GPU_DISJOINT_EXT) && ms < 500) { this.work.push(ms); if (this.work.length > 60) this.work.shift(); } }
  }
  /** Once per picture. raw: seconds since the last one; limit: pictures a second the player asked for */
  frame(raw, cpu, limit = 0) {
    if (raw > 0.4 && ++this.gaps < 3) return; if (raw <= 0.4) this.gaps = 0; // one long gap is only a hiccup, several in a row are a slow computer
    if (this.wait > 0) { this.wait -= raw; return; }
    const r = Math.min(raw, 1), k = 1 - Math.exp(-r / 0.8), want = limit ? 1 / limit : 1 / 60, late = raw > Math.max(want * 1.45, 0.0235) ? 1 : 0; // clearly slower than about 45 a second
    this.n++; this.t += r; this.slow += (late - this.slow) * k; this.mean += (r - this.mean) * k;
    const at = this.get();
    if (at > 0 && this.t > 1.4 && this.n > 4 && this.slow > 0.6) { const to = this.mean > 0.09 ? 0 : at - 1; this.top = Math.min(this.top, at - 1); this.set(to, this.top); this.rest(4); return; }
    if (at < this.top && this.work.length >= 30 && this.t > 4) {
      const w = [...this.work].sort((a, b) => a - b), gpu = w[w.length >> 1], cost = at === 0 ? 2.6 : 3.0; // the next level is at most this much more work
      if (gpu * cost < 12.5 && cpu < 7 && this.slow < 0.1) { this.set(at + 1, this.top); this.rest(3); } else this.t = 1.5;
    }
  }
}
export const dotsFor = (level, w, h, dpr, sharp = 1) => { const L = LEVELS[level], pr = Math.min(dpr, L.ratio), all = w * h * pr * pr; return clamp(pr * Math.min(1, Math.sqrt(L.dots / all)) * sharp, 0.3, 2); };
