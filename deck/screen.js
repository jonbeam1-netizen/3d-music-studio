// The screen of the DJ deck: both songs with their waves, the list of songs, and the settings one rarely needs. The waves are
// drawn by the graphics card from one strip of numbers a song; the words are painted again only when they change.
import * as T from '../lib/three.module.min.js';
import { canvas, toTex } from '../core/textures.js';
import { clamp } from '../core/util.js';
import { GLASS, MARKS, SIDE } from './booth.js';

const K = 1500, W = Math.round(GLASS.w * K), H = Math.round(GLASS.h * K), HALF = W / 2, PAD = 14, FONT = '"Trebuchet MS","Segoe UI",sans-serif', CREAM = '#fbeed2', SOFT = '#b9a98c', INK = '#17100c', BACK = '#0b0a0c', WIDE = 2048, SPAN = 8; // SPAN: seconds of music to be seen
const WAVE = [[104, 108], [216, 108]], LINE = [336, 30], FOOT = [378, 60]; // from the top and how high, in points of the picture
export const DEEP = [[1, 'gain'], [1, 'key'], [1, 'keep'], [1, 'snap'], [1, 'side'], [1, 'beat'], [0, 'curve'], [0, 'brake'], [0, 'fx1.to'], [0, 'fx2.kind'], [0, 'fx2.on'], [0, 'fx2.to'], [0, 'fx2.amount'], [0, 'fx2.beats'], [2, 'gain'], [2, 'key'], [2, 'keep'], [2, 'snap'], [2, 'side'], [2, 'beat']];
export const clockOf = (s) => (Number.isFinite(s) ? `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}` : '');

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAG = `varying vec2 vUv; uniform sampler2D tWave; uniform float uCount, uAt, uSee, uRate, uFirst, uBeat, uWhole, uOn, uGrip; uniform vec2 uLoop; uniform vec3 uDeep, uMid, uTop, uBack; uniform float uCue[8]; uniform vec3 uTint[8];
vec3 wave(float i) { if (i < 0.0 || i >= uCount) return vec3(0.0); int n = int(i); return texelFetch(tWave, ivec2(n % ${WIDE}, n / ${WIDE}), 0).rgb; }
void main() {
  float s = uAt + (vUv.x - mix(0.5, 0.0, uWhole)) * uSee, px = fwidth(s), y = abs(vUv.y - 0.5) * 2.0, k = s * uRate; vec3 c = uBack;
  vec3 a = max(wave(floor(k)), wave(floor(k + px * uRate * 0.5))); float soft = fwidth(y) * 1.2;
  if (uLoop.y > uLoop.x) c += uMid * 0.16 * step(uLoop.x, s) * step(s, uLoop.y);
  if (uBeat > 0.0 && uWhole < 0.5) { float b = (s - uFirst) / uBeat, f = abs(b - floor(b + 0.5)) * uBeat, one = step(abs(mod(floor(b + 0.5), 4.0)), 0.5); c += vec3(1.0, 0.9, 0.75) * mix(0.10, 0.34, one) * (1.0 - smoothstep(px * 0.6, px * 1.5, f)) * step(0.0, s); }
  c = mix(c, uDeep, 1.0 - smoothstep(a.r * 0.96 - soft, a.r * 0.96 + soft, y)); c = mix(c, uMid, 1.0 - smoothstep(a.g * 0.74 - soft, a.g * 0.74 + soft, y)); c = mix(c, uTop, 1.0 - smoothstep(a.b * 0.52 - soft, a.b * 0.52 + soft, y));
  if (uWhole > 0.5 && s < uGrip) c *= 0.32;
  for (int i = 0; i < 8; i++) if (uCue[i] >= 0.0) { float d = s - uCue[i], e = max(px, 0.0); c = mix(c, uTint[i] * 1.2, 1.0 - smoothstep(e * 1.0, e * 2.0, abs(d))); if (d >= 0.0 && d < e * (uWhole > 0.5 ? 6.0 : 13.0) && vUv.y > 0.86 - 0.3 * uWhole) c = uTint[i] * 1.2; }
  float h = uWhole > 0.5 ? abs(s - uGrip) : abs(s - uAt); c = mix(c, vec3(1.5, 1.42, 1.25), 1.0 - smoothstep(px * 1.2, px * 2.4, h)); gl_FragColor = vec4(c * uOn, 1.0);
  #include <colorspace_fragment>
}`;
const linear = (hex) => { const c = new T.Color(hex); return new T.Vector3(c.r, c.g, c.b); };
const LOOK = [['#a8481a', '#ffab45', '#fff2cf'], ['#17608f', '#58c0f2', '#e8f7ff']];

class Strip {
  constructor(parent, side, whole, x, y, w, h) {
    const u = this.u = { tWave: { value: null }, uCount: { value: 0 }, uAt: { value: 0 }, uSee: { value: SPAN }, uRate: { value: 150 }, uFirst: { value: 0 }, uBeat: { value: 0 }, uWhole: { value: whole ? 1 : 0 }, uOn: { value: 1.15 }, uGrip: { value: 0 }, uLoop: { value: new T.Vector2() }, uCue: { value: new Float32Array(8).fill(-1) }, uTint: { value: MARKS[side].map(linear) }, uDeep: { value: linear(LOOK[side][0]) }, uMid: { value: linear(LOOK[side][1]) }, uTop: { value: linear(LOOK[side][2]) }, uBack: { value: linear(side ? '#0a1118' : '#170f0a') } };
    this.mesh = new T.Mesh(new T.PlaneGeometry(w / K, h / K).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG })); this.mesh.position.set((x + w / 2) / K - GLASS.w / 2, 0.0012, (y + h / 2) / K - GLASS.h / 2); parent.add(this.mesh);
  }
  fill(rows, n) { this.u.tWave.value?.dispose(); this.u.uCount.value = rows ? n : 0; if (!rows) { this.u.tWave.value = null; return; } const h = Math.ceil(n / WIDE), d = new Uint8Array(WIDE * h * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) d[i * 4 + k] = rows[k][i]; const t = new T.DataTexture(d, WIDE, h); t.needsUpdate = true; this.u.tWave.value = t; }
}

export class DeckScreen {
  constructor(parent, decks) {
    this.decks = decks; const g = this.group = new T.Group(); g.position.set(0, GLASS.y, GLASS.z); g.rotation.x = Math.PI / 2 + GLASS.lean; parent.add(g);
    this.c = canvas(W, H); this.t = toTex(this.c, { repeat: false }); this.face = new T.Mesh(new T.PlaneGeometry(GLASS.w, GLASS.h).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: this.t, color: new T.Color(1.25, 1.25, 1.25) })); g.add(this.face);
    this.waves = [0, 1].map((s) => new Strip(g, s, false, 0, WAVE[s][0], W, WAVE[s][1])); this.lines = [0, 1].map((s) => new Strip(g, s, true, s * (HALF + 4) + PAD, LINE[0], HALF - 4 - PAD * 2, LINE[1]));
    this.page = 'play'; this.side = 0; this.from = 0; this.keys = []; this.was = ''; this.fresh = [true, true]; this.onKeys = null; this.lay();
  }
  /** page: 'play', 'songs' (side: for which plate), 'more' */
  open(page, side = this.side) { this.page = page; this.side = side; this.from = 0; this.was = ''; for (const s of [...this.waves, ...this.lines]) s.mesh.visible = page === 'play'; this.lay(); }
  song(ch) { if (ch) this.fresh[ch - 1] = true; this.was = ''; if (this.page === 'songs') this.lay(); }
  scroll(d) { this.from += d * 4; this.lay(); }
  /** Which keys are on the glass now, in points of the picture; onKeys gets them with their places in metres. */
  lay() {
    const k = [], add = (id, x, y, w, h, label, tip) => k.push({ id, x, y, w, h, label, tip }), [fy, fh] = FOOT;
    if (this.page === 'play') { for (const s of [0, 1]) { add('songs' + s, s ? W - PAD - 250 : PAD, fy, 250, fh, 'CHOOSE SONG ' + (s + 1), 'Opens the list: songs made here, the song of the big desk, and your own music files'); add('line' + s, s * (HALF + 4) + PAD, LINE[0], HALF - 4 - PAD * 2, LINE[1], 'THE WHOLE SONG', 'Click anywhere to jump there'); } add('more', HALF - 95, fy, 190, fh, 'MORE', 'Settings one rarely needs: key, second effect, how the crossfader feels ...'); }
    else {
      add('close', W - PAD - 220, 10, 220, 60, 'BACK', 'Back to the waves');
      if (this.page === 'songs') { const l = this.decks.list(); this.from = clamp(this.from, 0, Math.max(0, Math.ceil(l.length / 2) - 4) * 2); add('files', W - PAD - 220 - 16 - 400, 10, 400, 60, 'ADD YOUR OWN MUSIC', 'Choose music files from this PC (or drop them onto the window)'); l.slice(this.from, this.from + 8).forEach((e, i) => add('song:' + e.id, PAD + (i % 2) * (HALF - 40), 88 + Math.floor(i / 2) * 88, HALF - 54, 80, e.name, 'Lay this song on side ' + (this.side + 1))); if (l.length > 8) { add('up', W - PAD - 60, 88, 60, 168, 'UP', 'Songs further up'); add('down', W - PAD - 60, 264, 60, 168, 'DOWN', 'Songs further down'); } }
      else { const w = (W - PAD * 2) / 7; DEEP.forEach(([ch, what], n) => { const m = ch === 1 ? n : ch === 0 ? n - 6 : n - 14, cols = ch ? 2 : 3, x0 = ch === 1 ? 0 : ch === 0 ? 2 : 5; add(`deep:${ch ? `c${ch}.` : ''}${what}`, PAD + (x0 + m % cols) * w + 4, 88 + Math.floor(m / cols) * 118, w - 8, 110, '', ''); }); }
    }
    this.keys = k; this.was = ''; this.onKeys?.(k.map((q) => ({ ...q, cx: (q.x + q.w / 2) / K - GLASS.w / 2, cz: (q.y + q.h / 2) / K - GLASS.h / 2, cw: q.w / K, cd: q.h / K })));
  }
  /** views, words: of both sides; hint: [left, right], what to do next; hover: the key under the mouse; reads(id) -> [label, value] of a setting */
  update({ views, words, hint, hover, reads }) {
    const { decks } = this;
    if (this.page === 'play') for (const s of [0, 1]) {
      const v = views[s], o = v.song, strip = this.waves[s].u, line = this.lines[s].u; if (this.fresh[s]) { this.fresh[s] = false; const w = decks.waves(s + 1); this.waves[s].fill(w?.rows, w?.rows[0].length); this.lines[s].fill(w?.small, w?.small[0].length); strip.uRate.value = w?.columns || 150; }
      const len = o?.seconds || 1; strip.uAt.value = v.second; strip.uSee.value = SPAN * (o && v.bpm ? v.bpm / o.bpm : 1); strip.uFirst.value = o?.first || 0; strip.uBeat.value = o?.bpm && !o.loose ? 60 / o.bpm : 0; line.uAt.value = 0; line.uSee.value = len; line.uRate.value = (line.uCount.value || 1000) / len; line.uGrip.value = ((v.second % len) + len) % len;
      for (const u of [strip, line]) { u.uLoop.value.set(v.loop ? v.loop[0] : 0, v.loop ? v.loop[1] : 0); for (let i = 0; i < 8; i++) u.uCue.value[i] = v.cues?.[i] ?? -1; }
    }
    const say = [this.page, hover, hint, ...(this.page === 'play' ? views.flatMap((v, s) => [v.song?.name, v.loading, v.wrong, (v.bpm || 0).toFixed(1), v.key, clockOf(v.seconds - v.second), words[s]]) : this.page === 'more' ? this.keys.filter((k) => k.id.startsWith('deep:')).map((k) => reads(k.id.slice(5)).join()) : [this.from, this.side, this.keys.length, views[this.side].song?.id])].join('|'); if (say === this.was) return; this.was = say; this.paint(views, words, hint, hover, reads); this.t.needsUpdate = true;
  }
  paint(views, words, hint, hover, reads) {
    const x = this.c.getContext('2d'); x.fillStyle = BACK; x.fillRect(0, 0, W, H); x.textBaseline = 'middle'; const by = (id) => this.keys.find((k) => k.id === id);
    const text = (t, a, b, h, c = CREAM, align = 'left', wide = 1e9, w = 700) => { do { x.font = `${w} ${h}px ${FONT}`; h *= 0.96; } while (h > 10 && x.measureText(t).width > wide); x.fillStyle = c; x.textAlign = align; x.fillText(t, a, b); };
    const key = (k, c, on, t, h = 27) => { x.fillStyle = on ? c : '#26201f'; x.strokeStyle = c; x.lineWidth = 3; x.beginPath(); x.roundRect(k.x + 1.5, k.y + 1.5, k.w - 3, k.h - 3, 12); x.fill(); x.stroke(); if (t) text(t, k.x + k.w / 2, k.y + k.h / 2 + 2, h, on ? INK : c, 'center', k.w - 20); }, SAND = '#d8c49a';
    if (this.page === 'play') {
      for (const s of [0, 1]) {
        const v = views[s], o = v.song, a = s * (HALF + 4) + PAD, b = a + HALF - 4 - PAD * 2, c = SIDE[s]; x.fillStyle = c; x.beginPath(); x.roundRect(a, 14, 62, 76, 12); x.fill(); text(String(s + 1), a + 31, 55, 58, INK, 'center');
        text(v.loading || o?.name || 'No song', a + 78, 34, 40, CREAM, 'left', 420, 800); text(words[s] || o?.by || '', a + 78, 76, 25, v.wrong ? '#ff9a80' : SOFT, 'left', 470, 600);
        if (o) { text((v.bpm || o.bpm).toFixed(1), b - 150, 36, 42, c, 'right', 170, 800); text('BEATS A MINUTE', b - 150, 76, 19, SOFT, 'right', 190); text('-' + clockOf(v.seconds - v.second), b, 36, 42, CREAM, 'right', 130, 800); text(v.key ? 'KEY ' + v.key : 'LEFT', b, 76, 19, SOFT, 'right', 130); }
        key(by('songs' + s), c, hover === 'songs' + s, '\u266B  CHOOSE SONG');
      }
      key(by('more'), SAND, hover === 'more', 'MORE \u25B8'); const room = HALF - 95 - PAD - 250 - 32; (hint || []).forEach((t, i) => text(t, (i ? HALF + 95 : PAD + 250) + 16 + room / 2, FOOT[0] + 32, 27, CREAM, 'center', room)); return;
    }
    key(by('close'), SAND, hover === 'close', '\u25C2  BACK', 28);
    if (this.page === 'songs') {
      const col = SIDE[this.side]; text(`Which song for side ${this.side + 1}?`, PAD + 6, 42, 42, col, 'left', 900, 800); key(by('files'), col, hover === 'files', '+  ADD YOUR OWN MUSIC'); const l = this.decks.list();
      for (const k of this.keys) { if (!k.id.startsWith('song:')) continue; const e = l.find((q) => q.id === k.id.slice(5)); if (!e) continue; const on = hover === k.id, ink = on ? INK : CREAM, grey = on ? '#3a2a1c' : SOFT, r = k.x + k.w - 18; key(k, views[this.side].song?.id === e.id || on ? col : '#4a3f38', false); if (on) key(k, col, true); text(e.name, k.x + 20, k.y + 28, 32, ink, 'left', k.w - 260, 800); text(e.by + (e.everybody ? '' : ', only you hear it'), k.x + 20, k.y + 60, 21, grey, 'left', k.w - 260, 600); text(e.bpm ? `${Math.round(e.bpm)} a minute` : '', r, k.y + 28, 24, ink, 'right', 220); text([clockOf(e.seconds), e.key].filter(Boolean).join('   '), r, k.y + 60, 21, grey, 'right', 220); }
      for (const [id, t] of [['up', '\u25B2'], ['down', '\u25BC']]) { const k = by(id); if (k) key(k, col, hover === id, t, 30); } return;
    }
    text('MORE SETTINGS', PAD + 6, 42, 42, CREAM, 'left', 700, 800); text('Click the left half of a field for less, the right half for more', 480, 44, 25, SOFT, 'left', 900, 600);
    for (const k of this.keys) { if (!k.id.startsWith('deep:')) continue; const id = k.id.slice(5), s = /^c([12])/.exec(id), col = s ? SIDE[s[1] - 1] : SAND, [label, value] = reads(id); key(k, hover === k.id ? col : '#4a3f38', false); text(label, k.x + k.w / 2, k.y + 30, 22, col, 'center', k.w - 20); text(value, k.x + k.w / 2, k.y + 74, 32, CREAM, 'center', k.w - 84, 800); text('\u25C2', k.x + 22, k.y + 74, 30, col, 'center'); text('\u25B8', k.x + k.w - 22, k.y + 74, 30, col, 'center'); }
  }
}
