// Ten posters for the basement and its stairs, all made up here: nobody on them exists. Drawn in code and kept on one sheet, as in world/art.js.
import { rng, TAU } from '../core/util.js';
import { disc, ring, path, word, bg, SERIF, PLAIN } from './art.js';

export const LOWER = [
  (x) => { // stairs down to the moon
    bg(x, '#1b1d33'); disc(x, 246, 214, 118, '#e9c46a'); disc(x, 246, 214, 118, 'rgba(233,196,106,.25)'); const c = ['#6a4c93', '#5a3f86', '#4b3478', '#3c2a69', '#2e2159'];
    for (let i = 0; i < 6; i++) { x.fillStyle = c[Math.min(4, i)]; x.fillRect(0, 120 + i * 48, 300 - i * 44, 50); x.fillStyle = '#c8553d'; x.fillRect(0, 120 + i * 48, 300 - i * 44, 6); } disc(x, 262, 96, 13, '#f3e9d2'); path(x, [[262, 108], [258, 146]], '#f3e9d2', 9); path(x, [[258, 146], [246, 168]], '#f3e9d2', 7); path(x, [[258, 146], [274, 168]], '#f3e9d2', 7); path(x, [[261, 118], [280, 134]], '#f3e9d2', 6);
    word(x, 'DOWNSTAIRS', 444, 70, '#e9c46a'); word(x, 'a night for people who sit on the floor', 476, 19, '#f3e9d2', { font: PLAIN, weight: 700 });
  },
  (x) => { // the bean bag philharmonic
    bg(x, '#e8dcc0'); const c = ['#c8553d', '#3f8b93', '#dba63f', '#8f62a8', '#7d9b52', '#cf7f98'], heap = (a, b, s, k) => { x.save(); x.translate(a, b); x.scale(s, s); path(x, [[-50, 0], [-66, -34, -52, -62, -24, -60], [-10, -44, 8, -78, 26, -96], [52, -92, 66, -40, 54, 0]], k); path(x, [[-22, -58], [-4, -30, 18, -40, 28, -92]], 'rgba(0,0,0,.18)', 5); x.restore(); };
    [[84, 210], [200, 180], [316, 210]].forEach(([a, b], i) => heap(a, b, 0.82, c[i])); [[66, 322], [200, 306], [334, 322]].forEach(([a, b], i) => heap(a, b, 1.02, c[i + 3])); path(x, [[196, 356], [232, 96]], '#2b2326', 5); disc(x, 196, 356, 9, '#c8553d');
    word(x, 'THE BEAN BAG', 412, 42, '#2b2326', { font: SERIF, weight: 700 }); word(x, 'PHILHARMONIC', 454, 46, '#c8553d', { font: SERIF, weight: 700 }); word(x, 'nobody stands for the ending', 481, 20, '#2b2326', { font: SERIF, weight: 'italic 400' });
  },
  (x) => { // the lava choir
    bg(x, '#3a1230'); for (let i = 0; i < 5; i++) { x.fillStyle = ['#51193c', '#6b2145', '#8a2b48', '#b03e45', '#d8593c'][i]; x.beginPath(); x.ellipse(200, 520, 300 - i * 42, 210 - i * 34, 0, 0, TAU); x.fill(); }
    for (const [a, b, r, k] of [[120, 300, 46, 1.15], [214, 226, 58, 1.2], [306, 296, 40, 1.1], [150, 128, 34, 1], [276, 104, 26, 1]]) { x.fillStyle = '#f2913d'; x.beginPath(); x.ellipse(a, b, r, r * k, 0, 0, TAU); x.fill(); x.fillStyle = '#ffc56e'; x.beginPath(); x.ellipse(a - r * 0.3, b - r * 0.4, r * 0.24, r * 0.34, 0.5, 0, TAU); x.fill(); for (const s of [-1, 1]) disc(x, a + s * r * 0.3, b - r * 0.05, r * 0.09, '#3a1230'); x.fillStyle = '#3a1230'; x.beginPath(); x.ellipse(a, b + r * 0.42, r * 0.17, r * 0.26, 0, 0, TAU); x.fill(); }
    word(x, 'THE LAVA CHOIR', 426, 56, '#ffe3b0'); word(x, 'very slow songs, very warm', 462, 22, '#ffc56e', { font: PLAIN, weight: 700 });
  },
  (x) => { // pool
    bg(x, '#1f5a4c'); x.strokeStyle = '#d7b46a'; x.lineWidth = 6; x.strokeRect(22, 22, 356, 456); const c = ['#e3b23c', '#2f5fa8', '#c8553d', '#6a4c93', '#e07a3f', '#2b7a5a', '#7d2f2b', '#1c1a1e'], r = 33;
    [[200, 96], [167, 153], [233, 153], [134, 210], [200, 210], [266, 210], [167, 267], [233, 267]].forEach(([a, b], i) => { disc(x, a, b, r, i === 4 ? c[7] : c[(i + (i > 4 ? -1 : 0)) % 7]); disc(x, a, b, 13, '#f3e9d2'); word(x, i === 4 ? '8' : String(i > 4 ? i : i + 1), b + 7, 19, '#1c1a1e', { a, font: PLAIN, weight: 700 }); disc(x, a - 12, b - 15, 5, 'rgba(255,255,255,.55)'); });
    path(x, [[60, 400], [330, 322]], '#d9b98a', 8); path(x, [[60, 400], [126, 381]], '#4a2a1c', 11); word(x, 'ALMOST IN', 408, 60, '#f3e9d2', { a: 214 }); word(x, 'club for people who nearly do it', 448, 20, '#d7b46a', { font: PLAIN, weight: 700 });
  },
  (x) => { // boots
    bg(x, '#dba63f'); for (const [a, k] of [[126, '#c8553d'], [262, '#2f6d6a']]) { x.save(); x.translate(a, 300); path(x, [[-34, -150], [30, -150], [30, -62], [92, -44, 96, -18, 96, 0], [-34, 0]], k); x.fillStyle = '#f3e9d2'; x.fillRect(-40, 0, 142, 22); path(x, [[-34, -128], [30, -128]], '#f3e9d2', 7); for (let i = 0; i < 4; i++) path(x, [[2 + i * 9, -104 + i * 18], [32 + i * 12, -112 + i * 18]], '#2b2326', 5); x.restore(); }
    word(x, 'WIPE YOUR FEET', 398, 54, '#2b2326'); word(x, 'both of them. thank you.', 444, 28, '#2b2326', { font: SERIF, weight: 'italic 700' });
  },
  (x) => { // tape worm
    bg(x, '#2a3f4f'); const r = rng(4); for (let i = 0; i < 40; i++) disc(x, r() * 400, r() * 360, r.range(1, 2.6), '#8fb3bf'); path(x, [[150, 160], [40, 260, 90, 350, 190, 320], [300, 286, 330, 210, 250, 200], [170, 194, 190, 270, 262, 300], [330, 326, 360, 300, 372, 270]], '#5a3a2a', 24); path(x, [[150, 160], [40, 260, 90, 350, 190, 320], [300, 286, 330, 210, 250, 200], [170, 194, 190, 270, 262, 300], [330, 326, 360, 300, 372, 270]], '#8a5a3c', 14);
    x.fillStyle = '#e8dcc0'; x.beginPath(); x.roundRect(86, 78, 150, 96, 12); x.fill(); x.fillStyle = '#c8553d'; x.fillRect(98, 90, 126, 22); for (const a of [130, 192]) { disc(x, a, 138, 18, '#2a3f4f'); ring(x, a, 138, 9, '#e8dcc0', 4); } word(x, 'TAPE LOOP', 424, 66, '#e8dcc0'); word(x, 'the same party every week, exactly', 460, 21, '#dba63f', { font: PLAIN, weight: 700 });
  },
  (x) => { // a painted board over the last steps: only its middle is used, it is wide and low
    bg(x, '#c79a5b'); for (let i = 0; i < 26; i++) path(x, [[0, 190 + i * 5], [130, 186 + i * 5 + (i % 3) * 2, 260, 194 + i * 5], [330, 198 + i * 5, 400, 190 + i * 5]], i % 2 ? '#bd8f50' : '#cfa466', 2); word(x, 'MIND YOUR HEAD', 262, 48, '#2b2326', { wide: 350 }); word(x, 'cables included', 291, 21, '#8d2f25', { font: SERIF, weight: 'italic 700' });
  },
  (x) => { // socks on a line
    bg(x, '#dfe3d2'); path(x, [[0, 96], [200, 132, 400, 92]], '#2b2326', 4); [[62, 104, '#c8553d', -0.06], [140, 114, '#3f8b93', 0.05], [222, 115, '#dba63f', -0.03], [308, 106, '#8f62a8', 0.07]].forEach(([a, b, k, t], i) => { x.save(); x.translate(a, b); x.rotate(t); path(x, [[-22, 0], [22, 0], [22, 120], [24, 150, 62, 158, 62, 184], [60, 208, 4, 204, -14, 186], [-24, 172, -22, 150, -22, 120]], k); x.fillStyle = '#f3e9d2'; x.fillRect(-22, i % 2 ? 22 : 0, 44, 14); if (i % 2) x.fillRect(-22, 50, 44, 14); x.fillStyle = '#8a5a36'; x.fillRect(-5, -16, 10, 30); x.restore(); });
    word(x, 'ODD SOCKS', 404, 74, '#2b2326'); word(x, 'a quartet of singles', 446, 26, '#c8553d', { font: SERIF, weight: 'italic 700' });
  },
  (x) => { // an owl who stays up
    bg(x, '#20303f'); disc(x, 312, 92, 38, '#f0dca8'); x.fillStyle = '#8a5a36'; x.beginPath(); x.ellipse(200, 250, 100, 132, 0, 0, TAU); x.fill(); path(x, [[112, 176], [100, 104, 146, 132], [200, 168], [254, 132], [300, 104, 288, 176]], '#8a5a36'); x.fillStyle = '#d9b98a'; x.beginPath(); x.ellipse(200, 292, 62, 84, 0, 0, TAU); x.fill(); for (let j = 0; j < 4; j++) for (let i = -1; i < 2; i++) path(x, [[186 + i * 34, 252 + j * 26], [200 + i * 34, 266 + j * 26], [214 + i * 34, 252 + j * 26]], '#8a5a36', 5);
    for (const a of [162, 238]) { disc(x, a, 190, 35, '#f3e9d2'); disc(x, a, 190, 17, '#1c1a1e'); disc(x, a + 6, 184, 5, '#fff'); } path(x, [[190, 212], [210, 212], [200, 234]], '#dba63f'); path(x, [[98, 192], [92, 74, 308, 74, 302, 192]], '#c8553d', 13); for (const a of [98, 302]) { x.fillStyle = '#c8553d'; x.beginPath(); x.roundRect(a - 18, 166, 36, 62, 14); x.fill(); } word(x, 'OWL HOURS', 440, 68, '#f0dca8'); word(x, 'late, then later', 474, 24, '#8fb3bf', { font: PLAIN, weight: 700 });
  },
  (x) => { bg(x, '#c8553d'); ['one', 'two', 'three'].forEach((t, i) => word(x, t, 118 + i * 86, 92, ['#f3e9d2', '#f0c36a', '#2b2326'][i], { font: SERIF, weight: 700, a: 40, align: 'left' })); word(x, 'uh', 392, 104, '#f3e9d2', { font: SERIF, weight: 'italic 700', a: 40, align: 'left' }); word(x, 'four', 392, 104, '#20303f', { font: SERIF, weight: 700, a: 170, align: 'left', wide: 200 }); x.fillStyle = '#2b2326'; x.fillRect(40, 428, 320, 8); },
];
