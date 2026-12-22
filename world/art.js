// The pictures on the walls: twenty made-up prints and posters of bands that do not exist, all drawn
// here in code and kept on one sheet, so all of them together cost one draw call.
import * as T from '../lib/three.module.min.js';
import { canvas, toTex } from '../core/textures.js';
import { rng, TAU } from '../core/util.js';

const CW = 400, CH = 500, COLS = 5, ROWS = 4;
export const disc = (x, a, b, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };
export const ring = (x, a, b, r, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.arc(a, b, r, 0, TAU); x.stroke(); };
export const path = (x, pts, c, w = 0) => { x.beginPath(); pts.forEach((p, i) => (p.length === 2 ? (i ? x.lineTo(...p) : x.moveTo(...p)) : p.length === 4 ? x.quadraticCurveTo(...p) : x.bezierCurveTo(...p))); if (w) { x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.stroke(); } else { x.fillStyle = c; x.fill(); } };
export const word = (x, t, b, size, c, { font = 'Impact, "Arial Black", "DejaVu Sans Condensed", sans-serif', weight = 400, wide = 340, a = 200, align = 'center' } = {}) => {
  x.fillStyle = c; x.textAlign = align; x.textBaseline = 'alphabetic'; x.font = `${weight} ${size}px ${font}`; const w = x.measureText(t).width; x.save(); x.translate(a, b); if (w > wide) x.scale(wide / w, 1); x.fillText(t, 0, 0); x.restore();
};
export const SERIF = 'Georgia, "DejaVu Serif", serif', PLAIN = '"Trebuchet MS", "Segoe UI", "DejaVu Sans", sans-serif';
export const bg = (x, c) => { x.fillStyle = c; x.fillRect(0, 0, CW, CH); };

const ART = [
  (x) => { bg(x, '#e7d6b1'); for (let i = 6; i > 0; i--) { x.fillStyle = ['#c4562f', '#20413f', '#d99b3a'][i % 3]; x.beginPath(); x.arc(200, 320, i * 30, Math.PI, TAU); x.fill(); } x.fillStyle = '#20413f'; x.fillRect(20, 320, 360, 9); disc(x, 292, 86, 30, '#c4562f'); },
  (x) => { bg(x, '#1f2b45'); for (let i = 0; i < 13; i++) { const p = []; for (let u = 0; u <= CW; u += 5) p.push([u, 62 + i * 32 + Math.sin(u * 0.019 + i * 0.5) * 26 * Math.sin(u / CW * Math.PI)]); path(x, p, ['#e0a63f', '#c9503c', '#efe0c2'][i % 3], 10); } },
  (x) => { bg(x, '#cfd6c0'); for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) { const a = 24 + i * 88, b = 28 + j * 89; x.fillStyle = ['#3c5a4a', '#d9764a', '#2b2521'][(i * 2 + j) % 3]; x.beginPath(); if ((i + j) % 2) x.arc(a + 40, b + 40, 40, 0, TAU); else { x.arc(a, b + 80, 80, -Math.PI / 2, 0); x.lineTo(a, b + 80); } x.fill(); } },
  (x) => { bg(x, '#3b2133'); disc(x, 200, 185, 104, '#e2795b'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f0c988' : '#58808a'; x.fillRect(0, 300 + i * 26, CW, 14 + i); } },
  (x) => { // moth around a lamp
    bg(x, '#1c2a3a'); const g = x.createRadialGradient(200, 200, 10, 200, 200, 190); g.addColorStop(0, '#ffce78'); g.addColorStop(0.45, '#c8692f'); g.addColorStop(1, 'rgba(28,42,58,0)'); x.fillStyle = g; x.fillRect(0, 0, 400, 400);
    for (const s of [-1, 1]) { x.save(); x.translate(200, 215); x.scale(s, 1); path(x, [[0, -20], [40, -120, 150, -130, 168, -78], [160, -20, 80, 24, 0, 22]], '#efe0c2'); path(x, [[0, 16], [70, 20, 118, 60, 92, 118], [50, 128, 10, 80, 0, 40]], '#d9b98a'); disc(x, 104, -72, 20, '#1c2a3a'); disc(x, 104, -72, 10, '#c8692f'); disc(x, 62, 72, 12, '#1c2a3a'); path(x, [[3, -42], [14, -84, 44, -96]], '#efe0c2', 4); x.restore(); }
    x.fillStyle = '#6b4a33'; x.beginPath(); x.ellipse(200, 218, 13, 58, 0, 0, TAU); x.fill(); word(x, 'MOTH & KEYHOLE', 428, 58, '#ffce78'); word(x, 'ONE NIGHT IN THE BOILER ROOM', 462, 22, '#efe0c2', { font: PLAIN, weight: 700 });
  },
  (x) => { // pelicans on a wire
    bg(x, '#d9764a'); disc(x, 230, 190, 122, '#f2d9a4'); path(x, [[0, 330], [200, 312, 400, 338]], '#2a2230', 5);
    for (const [a, b, s] of [[96, 322, 0.86], [206, 318, 1.12], [316, 322, 0.8]]) { x.save(); x.translate(a, b); x.scale(s, s); path(x, [[-8, 0], [-52, -10, -50, -74, -4, -84], [18, -90, 14, -124, 0, -130], [-16, -138, -8, -162, 14, -158], [30, -154, 30, -138, 70, -96], [44, -92, 34, -110, 26, -122], [42, -80, 40, -20, 8, 0]], '#2a2230'); disc(x, 13, -146, 3.4, '#f2d9a4'); path(x, [[-2, 0], [-2, 20]], '#2a2230', 4); path(x, [[8, 0], [8, 20]], '#2a2230', 4); x.restore(); }
    word(x, 'NIGHTSHIFT', 404, 66, '#2a2230'); word(x, 'PELICANS', 466, 66, '#f2d9a4');
  },
  (x) => { // three umbrellas
    bg(x, '#efe4cb'); const c = ['#b8452e', '#2f6d6a', '#e0a63f']; for (let i = 0; i < 26; i++) path(x, [[i * 17 - 20, 14 + (i * 53) % 60], [i * 17 - 32, 50 + (i * 53) % 60]], '#8ba0a8', 3);
    [[108, 210], [292, 190], [200, 282]].forEach(([a, b], i) => { x.fillStyle = c[i]; x.beginPath(); x.arc(a, b, 84, Math.PI, TAU); for (let k = 3; k >= 0; k--) x.quadraticCurveTo(a - 84 + k * 42 + 21, b - 16, a - 84 + k * 42, b); x.fill(); path(x, [[a, b - 6], [a, b + 74], [a, b + 92, a + 20, b + 92, a + 20, b + 74]], '#2b2521', 6); path(x, [[a, b - 84], [a, b - 96]], '#2b2521', 6); });
    word(x, 'TIN UMBRELLA TRIO', 442, 48, '#2b2521', { font: SERIF, weight: 700 }); word(x, 'songs for wet shoes', 474, 24, '#b8452e', { font: SERIF, weight: 'italic 400' });
  },
  (x) => { // comet
    bg(x, '#20183a'); const r = rng(5); for (let i = 0; i < 70; i++) disc(x, r() * 400, r() * 380, r.range(0.8, 2.4), '#e9ddff'); for (let i = 9; i > 0; i--) path(x, [[118, 262], [118 + i * 27, 262 - i * 24]], ['#e27a96', '#eda22a', '#8f79d6'][i % 3], 46 - i * 4.4);
    disc(x, 118, 262, 47, '#f3e3bf'); ring(x, 118, 262, 66, '#8f79d6', 4); ring(x, 118, 262, 84, '#5a4a8c', 3); disc(x, 103, 250, 8, '#d9b98a'); disc(x, 130, 276, 12, '#d9b98a'); word(x, 'SLOW COMET CLUB', 424, 54, '#eda22a'); word(x, 'every 76 years, doors at eight', 460, 23, '#e9ddff', { font: PLAIN });
  },
  (x) => { // swan
    bg(x, '#2f6d6a'); for (let i = 0; i < 6; i++) path(x, [[0, 330 + i * 11], [100, 320 + i * 11, 200, 330 + i * 11], [300, 340 + i * 11, 400, 330 + i * 11]], '#8fc0b0', 3); path(x, [[92, 322], [70, 236, 170, 208, 236, 250], [270, 270, 282, 214, 248, 178], [208, 130, 236, 66, 286, 84], [312, 94, 318, 116, 306, 122], [290, 104, 262, 102, 262, 130], [262, 168, 330, 202, 312, 284], [302, 326, 262, 330, 92, 322]], '#f4ecd8'); path(x, [[304, 100], [340, 118], [306, 122]], '#e2743a'); disc(x, 288, 100, 4.5, '#1c1a1d'); word(x, 'GRAVEL SWANS', 434, 62, '#f4ecd8'); word(x, 'THE LOUD POND TOUR', 468, 24, '#e2b46a', { font: PLAIN, weight: 700 });
  },
  (x) => { // ladders to a cloud
    bg(x, '#7fb0b6'); for (const [a, b, s] of [[140, 90, 1], [260, 72, 1.2], [205, 98, 1.3]]) { disc(x, a, b, 40 * s, '#f4ecd8'); } x.fillStyle = '#f4ecd8'; x.fillRect(110, 96, 190, 46);
    for (const [a, b, t, c] of [[60, 372, 0.34, '#b8452e'], [330, 372, -0.30, '#2a2230'], [196, 372, 0.02, '#e0a63f']]) { x.save(); x.translate(a, b); x.rotate(t); path(x, [[-17, 0], [-17, -246]], c, 8); path(x, [[17, 0], [17, -246]], c, 8); for (let i = 0; i < 9; i++) path(x, [[-17, -16 - i * 27], [17, -16 - i * 27]], c, 6); x.restore(); }
    word(x, 'THE BORROWED', 420, 40, '#2a2230'); word(x, 'LADDERS', 478, 66, '#b8452e');
  },
  (x) => { // tape
    bg(x, '#e9d9b6'); x.fillStyle = '#26304a'; x.beginPath(); x.roundRect(46, 134, 308, 200, 18); x.fill(); ['#d8442f', '#eda22a', '#27817c'].forEach((c, i) => { x.fillStyle = c; x.fillRect(72, 160 + i * 15, 256, 15); }); x.fillStyle = '#e9d9b6'; x.beginPath(); x.roundRect(102, 214, 196, 62, 31); x.fill(); for (const a of [138, 262]) { disc(x, a, 245, 24, '#26304a'); for (let i = 0; i < 6; i++) { x.save(); x.translate(a, 245); x.rotate(i * TAU / 6); x.fillStyle = '#e9d9b6'; x.fillRect(-3, 8, 6, 11); x.restore(); } } path(x, [[118, 334], [132, 298], [268, 298], [282, 334]], '#1a2136'); path(x, [[70, 372], [130, 410, 190, 340, 240, 392], [280, 430, 330, 372, 344, 418]], '#7a4a26', 6);
  },
  (x) => { // big leaf
    bg(x, '#f0e6cf'); path(x, [[200, 460], [198, 300, 206, 60]], '#3d6a38', 7); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const y = 414 - i * 38, l = 142 * Math.sin((i + 1.7) / 11 * Math.PI); path(x, [[200, y], [200 + s * l * 0.4, y - 62, 200 + s * l, y - 62], [200 + s * l * 0.7, y - 6, 200, y]], i % 2 ? '#4d7a3a' : '#6d9449'); } disc(x, 318, 92, 26, '#d98a4a');
  },
  (x) => { // mountains
    bg(x, '#f0c988'); disc(x, 270, 142, 58, '#d8442f'); for (const [y, c, s] of [[270, '#c98a6a', 3], [320, '#8d5a5e', 8], [372, '#54405a', 13], [430, '#2a2540', 21]]) { const r = rng(s), p = [[0, 500]]; for (let a = 0; a <= 400; a += 50) p.push([a, y + r.range(-52, 34)]); p.push([400, 500]); path(x, p, c); }
  },
  (x) => { // portrait of a robot
    bg(x, '#27817c'); disc(x, 200, 210, 150, '#e8d3a2'); x.fillStyle = '#d8442f'; x.beginPath(); x.roundRect(108, 122, 184, 178, 40); x.fill(); x.fillStyle = '#1d1b26'; x.beginPath(); x.roundRect(130, 158, 140, 84, 26); x.fill(); for (const a of [168, 232]) { x.fillStyle = '#ffe2a6'; x.beginPath(); x.roundRect(a - 10, 178, 20, 42, 9); x.fill(); } for (let i = 0; i < 5; i++) { x.fillStyle = '#ffe2a6'; x.fillRect(166 + i * 16, 262 - (i % 2) * 6, 7, 12 + (i % 2) * 12); } path(x, [[200, 122], [200, 74]], '#1d1b26', 6); disc(x, 200, 68, 13, '#eda22a'); for (const s of [-1, 1]) disc(x, 200 + s * 104, 206, 24, '#1d1b26'); path(x, [[150, 300], [130, 420, 60, 420, 40, 500], [360, 500], [340, 420, 270, 420, 250, 300]], '#d8442f'); word(x, 'SELF PORTRAIT, NO. 9', 478, 20, '#f4ecd8', { font: PLAIN, weight: 700 });
  },
  (x) => { bg(x, '#d8442f'); word(x, 'LOUDER', 168, 128, '#f4ecd8', { wide: 350 }); word(x, 'LOUDER', 290, 128, '#f2b13c', { wide: 350 }); word(x, 'please', 392, 96, '#2a2230', { font: SERIF, weight: 'italic 700' }); x.fillStyle = '#2a2230'; x.fillRect(26, 430, 348, 8); },
  (x) => { // cables
    bg(x, '#efe4cb'); const c = ['#d8442f', '#27817c', '#eda22a', '#2a2230', '#8f79d6'], r = rng(17); for (let i = 0; i < 5; i++) { const y = 80 + i * 80; path(x, [[44, y], [r.range(120, 300), r.range(0, 500), r.range(60, 340), r.range(0, 500), 356, 80 + ((i * 3 + 1) % 5) * 80]], c[i], 11); } for (let i = 0; i < 5; i++) for (const a of [44, 356]) { disc(x, a, 80 + i * 80, 18, '#2a2230'); disc(x, a, 80 + i * 80, 8, '#d9c7a0'); }
  },
  (x) => { // kettle
    bg(x, '#f2b13c'); path(x, [[104, 316], [92, 210, 130, 178, 200, 176], [270, 178, 308, 210, 296, 316]], '#2f4a57'); path(x, [[292, 232], [340, 214, 326, 176, 362, 168], [370, 184, 352, 268, 296, 282]], '#2f4a57'); path(x, [[118, 200], [120, 92, 280, 92, 282, 200]], '#2a2230', 13); disc(x, 200, 168, 13, '#d8442f'); x.fillStyle = '#d8442f'; x.fillRect(96, 312, 208, 15); for (const [a, b] of [[352, 130], [330, 80], [366, 44]]) { disc(x, a, b, 11, '#f7ead0'); path(x, [[a + 9, b], [a + 9, b - 36], [a + 24, b - 28]], '#f7ead0', 5); } word(x, 'KETTLE PARADE', 402, 60, '#2a2230'); word(x, 'brass, steam and tea', 440, 28, '#2f4a57', { font: SERIF, weight: 'italic 700' });
  },
  (x) => { // star chart of waves
    bg(x, '#14233a'); for (let i = 1; i < 6; i++) ring(x, 200, 220, i * 33, '#33557a', 1.6); for (let i = 0; i < 12; i++) path(x, [[200, 220], [200 + Math.cos(i * TAU / 12) * 166, 220 + Math.sin(i * TAU / 12) * 166]], '#263f60', 1.4); const r = rng(9); let last = null; for (let i = 0; i < 15; i++) { const a = r() * TAU, d = 30 + r() * 130, p = [200 + Math.cos(a) * d, 220 + Math.sin(a) * d]; if (last && i % 4) path(x, [last, p], '#e0c98a', 1.8); disc(x, ...p, r.range(3, 7), '#ffe2a6'); last = p; } const p = []; for (let u = 40; u <= 360; u += 4) p.push([u, 436 + 17 * Math.sin(u * 0.09) * Math.sin(u * 0.012)]); path(x, p, '#e27a96', 4); word(x, 'THE NORTHERN OSCILLATIONS', 478, 20, '#e0c98a', { font: SERIF });
  },
  (x) => { // cat on a speaker
    bg(x, '#8f79d6'); disc(x, 200, 160, 116, '#b9a8ea'); x.fillStyle = '#2a2230'; x.beginPath(); x.roundRect(98, 232, 204, 232, 12); x.fill(); disc(x, 200, 372, 66, '#51456b'); disc(x, 200, 372, 26, '#2a2230'); disc(x, 200, 272, 22, '#51456b'); path(x, [[112, 234], [104, 164, 190, 150, 246, 168], [252, 142], [268, 156], [290, 142], [298, 172], [312, 206, 286, 234, 268, 234]], '#e2743a'); path(x, [[122, 230], [70, 232, 78, 288, 104, 290]], '#e2743a', 13); path(x, [[262, 190], [270, 195, 276, 190]], '#2a2230', 3.4); path(x, [[282, 189], [289, 194, 295, 188]], '#2a2230', 3.4); for (let i = 0; i < 3; i++) path(x, [[150 + i * 26, 164 + i], [156 + i * 26, 184]], '#a84f24', 6); word(x, 'Zz', 118, 54, '#f4ecd8', { font: SERIF, weight: 'italic 700', a: 330 });
  },
  (x) => { // tape box
    bg(x, '#d9c39a'); x.strokeStyle = '#5a3a2a'; x.lineWidth = 5; x.strokeRect(24, 24, 352, 452); x.fillStyle = '#b8452e'; x.fillRect(24, 24, 352, 84); word(x, 'TAKE 47', 88, 62, '#f4ecd8'); word(x, 'the good one', 152, 34, '#2a2230', { font: SERIF, weight: 'italic 700' }); for (let i = 0; i < 6; i++) { path(x, [[48, 206 + i * 42], [352, 206 + i * 42]], '#8a6a4a', 2); word(x, ['intro, too long', 'rain on the roof', 'somebody coughs', 'the good part', 'the good part, again', 'who left the kettle on'][i], 200 + i * 42, 22, '#33425c', { font: '"Segoe Print", "Comic Sans MS", cursive', a: 54, align: 'left', wide: 290 }); }
  },
];
export const ARTS = ART.length;

export class Wall {
  /** list: the pictures, on a sheet of cols by rows */
  constructor(small = false, list = ART, COLS = 5, ROWS = 4) {
    this.cols = COLS; this.rows = ROWS;
    const k = small ? 0.5 : 1, r = rng(3);
    this.tex = toTex(canvas(CW * COLS * k, CH * ROWS * k, (x) => {
      x.scale(k, k); list.forEach((draw, i) => { x.save(); x.translate((i % COLS) * CW, Math.floor(i / COLS) * CH); x.beginPath(); x.rect(0, 0, CW, CH); x.clip(); draw(x); x.restore(); });
      for (let i = 0; i < 5200; i++) { x.globalAlpha = 0.02 + r() * 0.07; x.fillStyle = r() < 0.55 ? '#1a120e' : '#fff6e0'; const s = r.range(1, 3.4); x.fillRect(r() * CW * COLS, r() * CH * ROWS, s, s); } x.globalAlpha = 1; // worn print
    }), { repeat: false });
    this.parts = [];
  }
  /** Hangs picture i at p, turned by r, w by h metres. */
  hang(i, p, r, w, h) {
    const COLS = this.cols, ROWS = this.rows;
    const g = new T.PlaneGeometry(w, h), u = g.attributes.uv, c = i % COLS, q = Math.floor(i / COLS), pad = 0.004, want = w / h, have = CW / CH, cx = want < have ? (1 - want / have) / 2 : 0, cy = want > have ? (1 - have / want) / 2 : 0;
    for (let k = 0; k < 4; k++) u.setXY(k, (c + pad + cx + u.getX(k) * (1 - 2 * (pad + cx))) / COLS, 1 - (q + 1 - pad - cy - u.getY(k) * (1 - 2 * (pad + cy))) / ROWS);
    g.applyMatrix4(new T.Matrix4().compose(p, new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(1, 1, 1))); this.parts.push(g);
  }
  mesh() {
    const n = this.parts.length, P = new Float32Array(n * 12), N = new Float32Array(n * 12), U = new Float32Array(n * 8), I = []; this.parts.forEach((g, i) => { P.set(g.attributes.position.array, i * 12); N.set(g.attributes.normal.array, i * 12); U.set(g.attributes.uv.array, i * 8); for (const k of g.index.array) I.push(k + i * 4); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(I);
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: this.tex, roughness: 0.62 })); m.receiveShadow = true; m.name = 'pictures'; return m;
  }
}
