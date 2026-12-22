// All pictures on surfaces are painted here in code. Nothing is loaded from files.
import * as T from '../lib/three.module.min.js';
import { painted } from './painter.js';
import { rng, clamp, TAU } from './util.js';

let aniso = 8;
export const setAnisotropy = (n) => { aniso = n; };

export function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  if (draw) draw(x, w, h);
  return c;
}
export function toTex(c, { srgb = true, repeat = true, nearest = false } = {}) {
  const t = new T.CanvasTexture(c);
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = aniso;
  if (nearest) t.magFilter = T.NearestFilter;
  return t;
}

// The big pictures come ready from the painter's helper threads (core/painter.js, core/paint.js).
function surface(name) {
  const out = {}, p = painted(name);
  for (const k in p) {
    const s = p[k], t = out[k] = new T.DataTexture(s.data, s.w, s.h); t.flipY = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (s.srgb) t.colorSpace = T.SRGBColorSpace;
    if (s.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...s.repeat); } t.needsUpdate = true; t.onUpdate = () => { t.onUpdate = null; };
  }
  return out;
}
export const woodTex = () => surface('wood'), floorTex = () => surface('floor'), weaveTex = () => surface('weave'), plasterTex = () => surface('plaster'), brickTex = () => surface('brick'), grilleTex = () => surface('grille').map, rugTex = (i) => surface('rug' + i);

// ---- dusk outside the window ----
export function duskTex() {
  const W = 1024, H = 768, r = rng(31);
  return toTex(canvas(W, H, (x) => {
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0b1636'); g.addColorStop(0.45, '#25477c'); g.addColorStop(0.72, '#6d7fa6'); g.addColorStop(0.86, '#c79a86');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { x.globalAlpha = r.range(0.2, 0.9); x.fillRect(r() * W, r() * H * 0.45, 1.6, 1.6); } x.globalAlpha = 1;
    const glow = x.createRadialGradient(700, 250, 10, 700, 250, 130); glow.addColorStop(0, 'rgba(230,236,255,.55)'); glow.addColorStop(1, 'rgba(230,236,255,0)');
    x.fillStyle = glow; x.fillRect(560, 110, 280, 280); x.fillStyle = '#eef0ff'; x.beginPath(); x.arc(700, 250, 30, 0, TAU); x.fill();
    for (const [base, col, lit, step] of [[520, '#3a4f7a', 0.12, 70], [580, '#1f2d4c', 0.3, 90], [640, '#121a2e', 0.4, 120]]) {
      let a = -20;
      while (a < W) {
        const w = r.range(step * 0.6, step * 1.4), h = r.range(20, 120), t = base - h;
        x.fillStyle = col; x.fillRect(a, t, w, H);
        if (r() < 0.5) { x.beginPath(); x.moveTo(a - 6, t); x.lineTo(a + w / 2, t - r.range(18, 46)); x.lineTo(a + w + 6, t); x.fill(); }
        for (let v = t + 12; v < H - 60; v += 24) for (let u = a + 9; u < a + w - 14; u += 20) if (r() < lit * 0.6) { x.fillStyle = r.pick(['#ffcf87', '#ffdfa8', '#ffb866']); x.fillRect(u, v, 8, 11); }
        a += w + r.range(0, 14);
      }
    }
    x.fillStyle = '#080c16';
    for (let i = 0; i < 26; i++) { const u = r() * W, s = r.range(28, 74); x.beginPath(); x.ellipse(u, H - 20, s, s * r.range(0.9, 1.6), 0, 0, TAU); x.fill(); }
  }), { repeat: false });
}

// Soft round glow, used for contact shadows and lamp haze.
export function glowTex(power = 2) {
  return toTex(canvas(128, 128, (x) => {
    const im = x.createImageData(128, 128);
    for (let j = 0, k = 0; j < 128; j++) for (let i = 0; i < 128; i++, k += 4) {
      const d = Math.hypot(i - 63.5, j - 63.5) / 63.5;
      im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = 255 * Math.pow(clamp(1 - d, 0, 1), power);
    }
    x.putImageData(im, 0, 0);
  }), { repeat: false });
}
