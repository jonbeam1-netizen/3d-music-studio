// The picture of LOOSE SPARK, painted on a canvas. The glass in front of it (scan lines, bulge, colour bleed) is tv/glass.js.
// Colours and shapes are the studio's own: ink violet, lamp yellow, teal; the blocks are small pieces of gear.
import { clamp } from '../core/util.js';
import { AMP, COLS, CRACKED, PLUG, STEEL } from './levels.js';
import { BALL, BH, BW, DECK, FUSES, H, ROOF, SIDE, TOP, W, place } from './game.js';

const INK = '#150f1f', PALE = '#fff1d6', LAMP = '#ffc861', TEAL = '#3fc9b4', ROSE = '#ff8a8f';
export const TINT = ['', '#5b86e6', '#f2a93c', '#f3e2bf', '#3fb8a5', '#d96c86', '#93b54a', '#8a6cd8', '#8a6cd8', '#5f5a70'], CABLE = ['#ffd45e', '#5fe0d0', '#ff8fb0', '#a4d65e', '#b79cff', '#ff9e5a'];
export const tintOf = (c) => (c >= PLUG ? CABLE[(c - PLUG) % 6] : TINT[c] || PALE);
const DROP = { long: ['LONG PLANK', '#f2a93c'], three: ['THREE SPARKS', '#ffe27a'], slow: ['HALF SPEED', '#8fb4ff'], cable: ['SAFETY CABLE', '#5fe0d0'], bass: ['BASS DROP', '#c58bff'] };
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif', S = 2; // S: dots of the canvas for one of the game
const box = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

export class Painter {
  constructor() {
    const c = this.canvas = document.createElement('canvas'); c.width = W * S; c.height = H * S; const g = this.g = c.getContext('2d', { alpha: false }); g.lineCap = g.lineJoin = 'round'; this.bits = []; this.words = []; this.lit = 0; this.shake = 0; /** less motion: nothing shakes, little flies about */ this.calm = false; this.waveAt = 0; this.trail = []; this.face = [0, 0]; this.happy = 0; this.sad = 0; this.colors = [TEAL, LAMP]; this.said = null;
    this.back = this.sheet((q) => this.paintBack(q), W, H); this.sprites = Array.from({ length: 16 }, (_, i) => i && this.sheet((q) => this.block(q, i), BW, BH));
  }
  sheet(paint, w, h) { const c = document.createElement('canvas'); c.width = w * S; c.height = h * S; const g = c.getContext('2d'); g.scale(S, S); g.lineCap = g.lineJoin = 'round'; paint(g); return c; }
  paintBack(g) { // the inside of a rack, seen from the front
    const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, '#1d1530'); l.addColorStop(0.6, '#171127'); l.addColorStop(1, '#2a1a2e'); g.fillStyle = l; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(160,130,220,0.07)'; g.lineWidth = 1; for (let y = ROOF + 18; y < H; y += 30) { g.beginPath(); g.moveTo(SIDE, y); g.lineTo(W - SIDE, y); g.stroke(); }
    for (const x of [0, W - SIDE]) { g.fillStyle = '#3a2c4a'; g.fillRect(x, ROOF - 4, SIDE, H); g.fillStyle = '#4d3b60'; g.fillRect(x ? x : SIDE - 2, ROOF - 4, 2, H); g.fillStyle = '#120c1b'; for (let y = ROOF + 8; y < H; y += 20) { box(g, x + 3.5, y, 5, 8, 2.5); g.fill(); } }
    g.fillStyle = '#3a2c4a'; g.fillRect(0, 0, W, ROOF - 2); g.fillStyle = '#4d3b60'; g.fillRect(0, ROOF - 3, W, 3);
  }
  /** One block, a small piece of gear. */
  block(g, c) {
    const t = tintOf(c), dark = 'rgba(20,12,32,0.72)', w = BW - 2, h = BH - 2; g.translate(1, 1); g.fillStyle = t; box(g, 0, 0, w, h, 2.6); g.fill(); g.fillStyle = 'rgba(255,255,255,0.32)'; box(g, 1.5, 1, w - 3, 1.6, 0.8); g.fill(); g.fillStyle = 'rgba(20,8,40,0.28)'; box(g, 0.5, h - 2.4, w - 1, 2.4, 1.6); g.fill(); g.fillStyle = g.strokeStyle = dark; g.lineWidth = 1.3; const m = h / 2 - 0.2, dot = (x, r) => { g.beginPath(); g.arc(x, m, r, 0, 7); g.fill(); };
    if (c === 1) { dot(w / 2, 3.7); g.fillStyle = t; dot(w / 2, 1.5); g.fillStyle = dark; dot(5, 1.1); dot(w - 5, 1.1); }
    else if (c === 2) for (const x of [6.5, w / 2, w - 6.5]) { dot(x, 2.9); g.strokeStyle = PALE; g.beginPath(); g.moveTo(x, m); g.lineTo(x + 1.5, m - 2); g.stroke(); }
    else if (c === 3) { for (let i = 1; i < 5; i++) { g.fillRect(i * w / 5 - 0.4, 1, 0.8, h - 2); if (i !== 3) g.fillRect(i * w / 5 - 1.5, 0.6, 3, 5.6); } }
    else if (c === 4) for (let i = 0; i < 4; i++) { const x = 5 + i * (w - 10) / 3; g.globalAlpha = 0.45; g.fillRect(x - 0.6, 1.8, 1.2, h - 4.2); g.globalAlpha = 1; g.fillRect(x - 2, [5.4, 2.6, 4.2, 3][i], 4, 2.2); }
    else if (c === 5) for (const x of [8, w - 8]) { dot(x, 3.5); g.fillStyle = t; dot(x, 1.1); g.fillRect(x - 0.5, m - 3, 1, 1.6); g.fillStyle = dark; }
    else if (c === 6) { box(g, 4, 1.8, w - 8, h - 4.4, 1.5); g.fill(); g.strokeStyle = '#e9ffd0'; g.lineWidth = 1; g.beginPath(); g.moveTo(w / 2, h - 3); g.lineTo(w / 2 + 6, 3.4); g.stroke(); }
    else if (c === AMP || c === CRACKED) { g.strokeStyle = LAMP; g.lineWidth = 1.2; box(g, 0.7, 0.7, w - 1.4, h - 1.4, 2.2); g.stroke(); g.fillStyle = dark; box(g, 4, 2.7, w - 8, h - 5.6, 1); g.fill(); g.fillStyle = LAMP; for (let i = 0; i < 4; i++) g.fillRect(7 + i * 4.3, 4, 1.6, 3); if (c === CRACKED) { g.strokeStyle = '#1a1026'; g.lineWidth = 1.7; g.beginPath(); g.moveTo(8, 0); g.lineTo(11, 4); g.lineTo(9, 6.5); g.lineTo(14, h); g.moveTo(20, 0); g.lineTo(18.5, 5); g.lineTo(22, h); g.stroke(); } }
    else if (c === STEEL) { g.fillStyle = 'rgba(255,255,255,0.28)'; for (const x of [4, w - 4]) dot(x, 1.4); g.strokeStyle = 'rgba(255,255,255,0.13)'; for (let x = 9; x < w - 7; x += 3) { g.beginPath(); g.moveTo(x, h - 3); g.lineTo(x + 2.5, 2.5); g.stroke(); } }
    else { g.fillStyle = '#1a1026'; dot(w / 2, 4.3); g.fillStyle = t; dot(w / 2, 2.6); g.fillStyle = '#1a1026'; dot(w / 2, 1.2); g.fillRect(3.5, m - 0.6, 5, 1.2); g.fillRect(w - 8.5, m - 0.6, 5, 1.2); }
  }

  // ---- what happened: sparks, words, light ----
  hear(events, game) {
    for (const [e, a, b, c, d] of events) {
      if (e === 'pop') { const [x, y] = place(a), t = tintOf(b); this.burst(x + BW / 2, y + BH / 2, t, this.calm ? 3 : 9); this.lit = Math.min(1, this.lit + 0.18); this.happy = 0.5; if (d > 4) this.word(`${c}`, x + BW / 2, y + BH / 2, t); }
      else if (e === 'crack') { const [x, y] = place(a); this.burst(x + BW / 2, y + BH / 2, LAMP, 3); }
      else if (e === 'take') this.say(DROP[a][0], DROP[a][1]); else if (e === 'lost') { this.sad = 1.2; this.shake = this.calm ? 0 : 1; this.trail.length = 0; } else if (e === 'wave') { this.waveAt = 1; this.shake = this.calm ? 0 : 0.6; } else if (e === 'saved') this.burst(a, H - 14, TEAL, 8); else if (e === 'board') { this.bits.length = 0; this.trail.length = 0; } else if (e === 'clear') this.happy = 2;
    }
  }
  burst(x, y, color, n) { for (let i = 0; i < n && this.bits.length < 90; i++) { const a = Math.random() * 6.28, v = 20 + Math.random() * 70; this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, t: 0.35 + Math.random() * 0.35, color }); } }
  word(text, x, y, color) { if (this.words.length < 8) this.words.push({ text, x, y, color, t: 0.8 }); }
  say(text, color = PALE) { this.said = { text, color, t: 1.5 }; }
  /** The robot whose plank it is: its colour. */
  robots(a, b) { this.colors = [a || TEAL, b || LAMP]; }

  text(t, x, y, size, color, align = 'center', weight = 700) { const g = this.g; g.font = `${weight} ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(t, x, y); }
  /** see: { show: 'title' | 'scores' | null, paused, best: [[name, points, board], ...], volume: null | 0..1, two, wait } */
  paint(game, dt, see) {
    const g = this.g; g.setTransform(S, 0, 0, S, 0, 0); g.drawImage(this.back, 0, 0, W, H); const t = game.time; this.lit *= Math.exp(-3 * dt); this.shake *= Math.exp(-9 * dt); this.happy = Math.max(0, this.happy - dt); this.sad = Math.max(0, this.sad - dt); const dim = see.show ? 0.42 : 1;
    g.save(); g.beginPath(); g.rect(SIDE, ROOF, W - 2 * SIDE, H - ROOF); g.clip(); if (this.shake > 0.02) g.translate(0, Math.sin(t * 60) * 2.2 * this.shake); g.globalAlpha = dim;
    // cables hang between the plugs, behind the blocks
    const ends = {}; for (let i = 0; i < game.cells.length; i++) if (game.cells[i] >= PLUG) (ends[game.cells[i]] ||= []).push(i); g.lineWidth = 2.2;
    const hang = (a, b) => { const [x, y] = place(a), [u, v] = place(b), dx = Math.abs(u - x), sag = 14 + dx * 0.11 + Math.sin(t * 1.3 + a) * (this.calm ? 0 : 1.2); return [x + BW / 2, y + BH / 2, (x + u + BW) / 2, Math.max(y, v) + BH / 2 + sag, u + BW / 2, v + BH / 2]; }, line = (q) => { g.beginPath(); g.moveTo(q[0], q[1]); g.quadraticCurveTo(q[2], q[3], q[4], q[5]); g.stroke(); };
    const cables = Object.entries(ends).filter(([, l]) => l.length === 2).map(([c, l]) => [tintOf(+c), hang(...l)]);
    for (let i = 0; i < game.cells.length; i++) { const c = game.cells[i]; if (!c) continue; const [x, y] = place(i); g.drawImage(this.sprites[c], x, y, BW, BH); }
    for (const [c, q] of cables) { g.strokeStyle = 'rgba(12,6,20,0.55)'; g.lineWidth = 4; line(q); g.strokeStyle = c; g.lineWidth = 2; line(q); }
    for (const [to, left, from, all] of game.runs) { const q = hang(from, to), k = clamp(1 - left / all, 0, 1), at = (n) => { const m = 1 - n; return [m * m * q[0] + 2 * m * n * q[2] + n * n * q[4], m * m * q[1] + 2 * m * n * q[3] + n * n * q[5]]; }; g.strokeStyle = 'rgba(255,241,214,0.35)'; g.lineWidth = 1.5; line(q); for (let i = 0; i < 5; i++) { const [x, y] = at(clamp(k - i * 0.035, 0, 1)); g.fillStyle = i ? LAMP : '#ffffff'; g.beginPath(); g.arc(x, y, 3.4 - i * 0.55, 0, 7); g.fill(); } }
    if (this.waveAt > 0) { const y = DECK - (1 - this.waveAt) * (DECK - TOP); g.strokeStyle = '#c58bff'; g.lineWidth = 3; g.globalAlpha = dim * this.waveAt; g.beginPath(); for (let x = SIDE; x <= W - SIDE; x += 6) g.lineTo(x, y + Math.sin(x * 0.12 + this.waveAt * 9) * 5); g.stroke(); g.globalAlpha = dim; this.waveAt -= dt * 2.6; }
    if (game.fx.cable) { g.strokeStyle = '#5fe0d0'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(SIDE, H - 11); g.quadraticCurveTo(W / 2, H - 5, W - SIDE, H - 11); g.stroke(); }
    for (const d of game.drops) { const c = DROP[d.k][1]; g.fillStyle = c; box(g, d.x - 9, d.y - 7, 18, 14, 4); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; box(g, d.x - 7, d.y - 6, 14, 2, 1); g.fill(); this.sign(d.k, d.x, d.y + 0.6); }
    this.sparks(game, dt); for (const [i, p] of game.pads.entries()) if (p.on) this.plank(game, p, i);
    for (let i = this.bits.length - 1; i >= 0; i--) { const b = this.bits[i]; b.t -= dt; if (b.t <= 0) { this.bits.splice(i, 1); continue; } b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 160 * dt; g.globalAlpha = dim * Math.min(1, b.t * 4); g.fillStyle = b.color; g.fillRect(b.x - 1.2, b.y - 1.2, 2.4, 2.4); }
    for (let i = this.words.length - 1; i >= 0; i--) { const w = this.words[i]; w.t -= dt; if (w.t <= 0) { this.words.splice(i, 1); continue; } g.globalAlpha = dim * Math.min(1, w.t * 3); this.text(w.text, w.x, w.y - (0.8 - w.t) * 22, 13, PALE); }
    g.globalAlpha = 1; g.restore(); this.top(game, see); this.over(game, see, dt); if (see.volume !== null && see.volume !== undefined) this.volume(see.volume);
  }
  sparks(game, dt) {
    const g = this.g, l = this.trail, live = game.balls.filter((b) => b.y < H + 6); const X = (b) => b.x + (b.ox || 0), Y = (b) => b.y + (b.oy || 0); l.push(live.map((b) => [X(b), Y(b)])); const keep = this.calm ? 3 : Math.max(3, Math.round(0.11 / Math.max(dt, 0.004))); while (l.length > keep) l.shift(); const was = g.globalAlpha;
    l.forEach((q, i) => { g.globalAlpha = was * 0.30 * (i + 1) / l.length; g.fillStyle = LAMP; for (const [x, y] of q) { g.beginPath(); g.arc(x, y, BALL * (0.35 + 0.6 * (i + 1) / l.length), 0, 7); g.fill(); } }); g.globalAlpha = was;
    for (const b of live) for (const [r, c] of [[BALL * 2.1, 'rgba(255,200,97,0.28)'], [BALL + 0.9, LAMP], [BALL - 0.9, '#fffbe8']]) { g.fillStyle = c; g.beginPath(); g.arc(X(b), Y(b), r, 0, 7); g.fill(); }
  }
  /** A small robot carries the plank on both hands and watches the spark. */
  plank(game, p, i) {
    const g = this.g, c = this.colors[i], x = p.show ?? p.x, y = DECK, b = game.balls.reduce((a, q) => (!a || q.y > a.y ? q : a), null), look = b ? clamp((b.x - x) / 90, -1, 1) : 0, up = b ? clamp((y - b.y) / 160, 0, 1) : 0; this.face[i] += (look - this.face[i]) * 0.25; const f = this.face[i];
    g.strokeStyle = '#7d7391'; g.lineWidth = 2; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 6, y + 21); g.quadraticCurveTo(x + s * 18, y + 20, x + s * 15, y + 7); g.stroke(); }
    g.fillStyle = c; box(g, x - 7.5, y + 18.5, 15, 14, 3); g.fill(); box(g, x - 9.5, y + 8.2, 19, 11.5, 4); g.fill(); g.fillStyle = 'rgba(255,255,255,0.3)'; box(g, x - 7.5, y + 9, 15, 1.6, 0.8); g.fill();
    g.fillStyle = '#1a1026'; box(g, x - 7.5, y + 10.6, 15, 6.6, 2.6); g.fill(); g.fillStyle = PALE; const shut = Math.sin(game.time * 0.9 + i * 2) > 0.992 ? 0.3 : 1, eye = this.sad > 0 ? 0.45 : 1; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * 3.3 + f * 1.6, y + 14 - up * 0.9, 1.5, 1.8 * shut * eye, 0, 0, 7); g.fill(); } if (this.happy > 0 && !this.sad) { g.strokeStyle = PALE; g.lineWidth = 0.8; g.beginPath(); g.arc(x + f * 1.6, y + 14.6, 1.4, 0.3, 2.8); g.stroke(); }
    const w = p.w; g.fillStyle = '#b06f3d'; box(g, x - w / 2, y, w, 7.5, 3.4); g.fill(); g.fillStyle = '#d9975a'; box(g, x - w / 2 + 1.5, y + 0.8, w - 3, 2.2, 1.1); g.fill(); g.fillStyle = c; for (const s of [-1, 1]) { box(g, x + s * (w / 2 - 4) - 4, y - 0.4, 8, 8.3, 3); g.fill(); } if (game.fx.bass) { g.strokeStyle = '#c58bff'; g.lineWidth = 1.6; box(g, x - w / 2 - 2, y - 2.2, w + 4, 11.8, 5); g.stroke(); }
  }
  sign(k, x, y) { const g = this.g; g.strokeStyle = g.fillStyle = '#1a1026'; g.lineWidth = 1.7; g.beginPath(); if (k === 'long') { g.moveTo(x - 5.5, y); g.lineTo(x + 5.5, y); g.moveTo(x - 3.5, y - 2.4); g.lineTo(x - 6, y); g.lineTo(x - 3.5, y + 2.4); g.moveTo(x + 3.5, y - 2.4); g.lineTo(x + 6, y); g.lineTo(x + 3.5, y + 2.4); g.stroke(); } else if (k === 'three') { for (const [a, b] of [[-3.8, 1.8], [3.8, 1.8], [0, -2.6]]) { g.moveTo(x + a, y + b); g.arc(x + a, y + b, 1.9, 0, 7); } g.fill(); } else if (k === 'slow') { g.arc(x, y, 4.4, 0, 7); g.moveTo(x, y - 2.6); g.lineTo(x, y); g.lineTo(x + 2, y + 1); g.stroke(); } else if (k === 'cable') { g.moveTo(x - 6, y - 2); g.quadraticCurveTo(x, y + 6, x + 6, y - 2); g.stroke(); } else { g.moveTo(x - 6, y); for (let i = -5; i <= 6; i++) g.lineTo(x + i, y + Math.sin(i * 1.15) * 3.2); g.stroke(); } }
  top(game, see) {
    if (see.show) return; this.text(String(game.score).padStart(6, '0'), 16, 12, 15, PALE, 'left'); this.text(`BOARD ${game.level + 1}`, W / 2, 12, 13, '#d8c8f0'); const g = this.g;
    for (let i = 0; i < Math.max(FUSES, game.fuses); i++) { const x = W - 24 - i * 17, on = i < game.fuses; g.fillStyle = on ? LAMP : '#241a33'; box(g, x - 6, 7, 12, 9, 2.5); g.fill(); g.fillStyle = on ? '#8d6a3a' : '#1a1226'; g.fillRect(x - 6, 7, 2.6, 9); g.fillRect(x + 3.4, 7, 2.6, 9); if (on) { g.strokeStyle = '#7a4d18'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 3, 11.5); g.lineTo(x + 3, 11.5); g.stroke(); } }
    let x = 86; for (const [k, v, of] of [['long', game.fx.long, 14], ['slow', game.fx.slow, 10], ['cable', game.fx.cable, 1], ['bass', game.fx.bass, 1]]) if (v > 0) { g.fillStyle = DROP[k][1]; box(g, x - 8, 5, 16, 13, 3.5); g.fill(); this.sign(k, x, 11.5); if (of > 1) { g.fillStyle = PALE; g.fillRect(x - 7, 19.5, 14 * clamp(v / of, 0, 1), 1.5); } x += 20; }
  }
  /** Words over the picture. */
  over(game, see, dt) {
    const g = this.g, plate = (y, h, a = 0.74) => { g.fillStyle = `rgba(16,9,26,${a})`; box(g, 58, y, W - 116, h, 9); g.fill(); }, mid = W / 2; if (this.said && (this.said.t -= dt) <= 0) this.said = null;
    if (see.show === 'title') { this.title(game.time); this.text('SIT DOWN AND PLAY', mid, 213, 17, PALE); if (see.best[0]) this.text(`BEST  ${see.best[0][1]}  ${see.best[0][0].toUpperCase()}`, mid, 237, 13, LAMP); return; }
    if (see.show === 'scores') { plate(48, 196, 0.8); this.text('BEST ON THIS TV', mid, 68, 15, LAMP); see.best.slice(0, 6).forEach(([n, p, b], i) => { const y = 96 + i * 23, c = i ? PALE : LAMP; this.text(`${i + 1}`, 76, y, 13, '#b9a8dc', 'left'); this.text(this.fit(n.toUpperCase(), 122, 13), 96, y, 13, c, 'left'); this.text(String(p), 272, y, 13, c, 'right'); this.text(`B ${b}`, 308, y, 12, '#b9a8dc', 'right'); }); return; }
    if (see.paused) { plate(116, 62); this.text('TAKING A BREAK', mid, 138, 18, PALE); this.text(see.wait ? 'WAITING FOR THE PLAYER' : 'CLICK OR SPACE TO GO ON', mid, 161, 13, LAMP); return; }
    if (game.mode === 'ready') { if (game.modeTime < 60) { plate(190, 48); this.text(game.name, mid, 204, 17, LAMP); this.text(see.wait ? 'READY' : 'CLICK OR SPACE: LET THE SPARK GO', mid, 224, 13, PALE); } }
    else if (game.mode === 'clear') { plate(116, 60); this.text('ALL PLUGGED IN!', mid, 137, 19, LAMP); this.text('+250   NEXT BOARD', mid, 161, 13, PALE); }
    else if (game.mode === 'over') { plate(84, 122); this.text('OUT OF FUSES', mid, 107, 20, ROSE); this.text(String(game.score), mid, 138, 28, PALE); if (see.place) this.text(see.place === 1 ? 'A NEW BEST ON THIS TV!' : `NUMBER ${see.place} ON THIS TV`, mid, 165, 13, LAMP); else if (see.best[0]) this.text(`BEST ${see.best[0][1]}`, mid, 165, 13, LAMP); if (game.modeTime > 1) this.text(see.wait ? 'WAITING FOR THE PLAYER' : 'CLICK OR SPACE: ONCE MORE', mid, 189, 13, PALE); }
    else if (this.said) { g.globalAlpha = Math.min(1, this.said.t * 2.5); this.text(this.said.text, mid, 226, 17, this.said.color); g.globalAlpha = 1; }
  }
  fit(t, w, size) { const g = this.g; g.font = `700 ${size}px ${FONT}`; while (t.length > 1 && g.measureText(t).width > w) t = t.slice(0, -1); return t; }
  /** The name, made of one long cable: the end of it has come loose and glows. */
  title(t) {
    const g = this.g; g.save(); g.fillStyle = 'rgba(16,9,26,0.72)'; box(g, 34, 62, W - 68, 126, 14); g.fill(); g.font = `800 50px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 7; g.strokeStyle = '#1a1026';
    for (const [w, y, c] of [['LOOSE', 98, TEAL], ['SPARK', 148, LAMP]]) { g.strokeText(w, W / 2, y); g.fillStyle = c; g.fillText(w, W / 2, y); }
    const sway = this.calm ? 0 : Math.sin(t * 1.4) * 5, x = 328 + sway, y = 112; g.strokeStyle = '#8a6cd8'; g.lineWidth = 4; g.beginPath(); g.moveTo(40, 172); g.bezierCurveTo(120, 186, 250, 182, 306, 166); g.bezierCurveTo(338, 154, 336, 136, x, y); g.stroke(); g.fillStyle = '#d8cbe8'; box(g, x - 4, y - 13, 8, 13, 2); g.fill(); g.fillStyle = '#8f839f'; g.fillRect(x - 1.5, y - 20, 3, 7);
    const glow = 0.6 + 0.25 * Math.sin(t * 2.2); g.fillStyle = `rgba(255,214,110,${0.28 * glow})`; g.beginPath(); g.arc(x, y - 24, 12, 0, 7); g.fill(); g.strokeStyle = '#fff3c8'; g.lineWidth = 1.8; for (let i = 0; i < 6; i++) { const a = i * 1.047 + t * (this.calm ? 0 : 0.5); g.beginPath(); g.moveTo(x + Math.cos(a) * 3.5, y - 24 + Math.sin(a) * 3.5); g.lineTo(x + Math.cos(a) * 7.5, y - 24 + Math.sin(a) * 7.5); g.stroke(); } g.restore();
  }
  volume(v) { const g = this.g; g.fillStyle = 'rgba(16,9,26,0.7)'; box(g, 86, H - 40, W - 172, 22, 6); g.fill(); this.text(v > 0.001 ? 'SOUND' : 'SOUND OFF', 94, H - 29, 12, TEAL, 'left'); if (v > 0.001) for (let i = 0; i < 12; i++) { g.fillStyle = i < Math.round(v * 12) ? TEAL : '#33284a'; g.fillRect(164 + i * 10, H - 35, 7, 12); } }
  /** The colour of the light that the picture throws into the room: what is left of the blocks, softly. Goes into out (r, g, b from 0 to 1, as light). */
  light(game, out, see) { let r = 0, g = 0, b = 0, n = 0; for (const c of game.cells) if (c) { const q = LIGHT[c]; r += q[0]; g += q[1]; b += q[2]; n++; } const k = (see.show ? 0.55 : 1) / 60; out.r = 0.12 + r * k + this.lit * 0.10; out.g = 0.10 + g * k + this.lit * 0.08; out.b = 0.20 + b * k + this.lit * 0.04; return out; }
}
const LIGHT = Array.from({ length: 16 }, (_, c) => { if (!c) return [0, 0, 0]; const h = tintOf(c); return [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2); });
