// The picture on the big 3D screen, drawn from the song itself: what plays, its name, bar and beat, the instruments
// lighting up, the level. Second view: the level in dB with the loudness (the same picture as meter/). One canvas for any material:
//   const screen = new BigScreen({ desk, meter });  texture = new T.CanvasTexture(screen.canvas);
//   each picture of the game:  if (screen.tick(seconds, seen)) texture.needsUpdate = true;
// It draws only when something it shows has changed, at most 12 times a second, and nothing while it is not seen.
// Made to be read from the middle of the room: few things, big letters.
import { drawMeter, say, zone } from '../meter/draw.js';
import { loopOf } from './clock.js';

const RATE = 12, ROWS = 6, W = 1024, H = 576, FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
const C = { bg: '#1b100e', well: '#2b1a16', cell: '#38231d', cell2: '#432b24', line: '#4a2f27', ink: '#fdeedd', soft: '#cda68e', good: '#3fd0bd', near: '#ffc15a', over: '#ff7359' };
const TRACK = ['#ef7a6a', '#f09a4c', '#dcc04e', '#a5cf5a', '#5cc77f', '#4cc2b2', '#56b2e6', '#7092f0', '#9b7ff0', '#cb7ae0', '#ee76aa', '#b6a88e']; // the instrument colours of the desk
const LEFT = { x: 32, w: 262 }, GRID = { x: 326, y: 112, w: 666, row: 58, name: 218 }, SONG = { x: 32, y: 490, w: 960, h: 58 };
const mod = (a, b) => ((a % b) + b) % b, level = (v) => (v > 0.001 ? Math.max(0, Math.min(1, 1 + 20 * Math.log10(v) / 48)) : 0); // -48 dB .. 0

export class BigScreen {
  /** desk: the Desk (desk.js); meter: the Meter (meter/meter.js), may be left out. */
  constructor({ desk, meter = null, view = 'song' } = {}) {
    this.desk = desk; this.meter = meter; this.view = view; this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H;
    this.g = this.canvas.getContext('2d', { alpha: false }); this.base = document.createElement('canvas'); this.base.width = W; this.base.height = H; this.b = this.base.getContext('2d', { alpha: false });
    this.last = -1; this.sign = ''; this.baseSign = ''; this.rev = 0; this.inside = null; this.off = []; this.glow = {}; this.drawn = 0; this.now = null; this.loud = 0; this.high = -Infinity; this.highAt = 0; this.tick(0);
  }
  get views() { return this.meter ? ['song', 'loudness'] : ['song']; }
  show(view) { if (this.views.includes(view)) this.view = view; }
  /** The other view: for a click on the screen. While the red light is on, the click switches that off first. */
  flip() { if (this.view === 'loudness' && this.meter.calm()) return this.view; const v = this.views; this.view = v[(v.indexOf(this.view) + 1) % v.length]; return this.view; }

  /** @param {number} seconds any clock that goes forward  @param {boolean} [seen] is the screen in the picture?  @returns {boolean} true when it was drawn anew */
  tick(seconds, seen = true) {
    if (!seen || (seconds >= this.last && seconds - this.last < 1 / RATE - 0.004 && this.last >= 0)) return false;
    const inside = this.desk?.inside || null; if (inside !== this.inside) this.plug(inside);
    this.time = seconds; const sign = this.view === 'loudness' ? this.loudSign() : this.songSign(); if (sign === this.sign) return false;
    this.sign = sign; this.last = seconds; this.drawn++;
    if (this.view === 'loudness') { const m = this.meter; this.g.setTransform(1, 0, 0, 1, 0, 0); drawMeter(this.g, W, H, m); } else this.drawSong();
    return true;
  }
  plug(inside) { for (const f of this.off) f(); this.off = []; this.inside = inside; this.rev++; if (inside) { const more = () => { this.rev++; }; this.off = [inside.game.store.subscribe((edit, meta) => { more(); if (meta?.replace) this.meter?.calm(); }), /* another song: the red light goes out */ inside.game.sessionStore.subscribe(more)]; } }

  loudSign() {
    const m = this.meter, n = m.now, one = (v) => (isFinite(v) ? v.toFixed(1) : '-'); if (isFinite(n.momentary)) this.loud = m.history.n;
    const moving = m.history.n - this.loud <= m.history.a.length; // silent for a minute: the picture stands still
    const p = m.peaks; return ['l', m.target.id, one(p.live), one(p.left), one(p.right), one(p.over), Math.round(p.caught), one(n.momentary), one(n.short), one(n.integrated), one(n.peak), one(n.left), one(n.right), moving ? m.history.n + ' ' + Math.floor(n.seconds) : ''].join();
  }
  /** What the song picture will show, as short text; as long as it stays the same nothing is drawn. */
  songSign() {
    const i = this.inside; this.now = null; if (!i || !i.engine?.node) return 's' + (this.desk?.state || 'asleep') + !!i;
    const g = i.game, song = g.song(), m = g.meter() || {}, ses = g.sessionStore.session, playing = !!m.playing && !(m.countIn > 0), step = playing ? Math.max(0, m.step) : 0;
    const pattern = ses.playing ? ses.mode === 'pattern' : true, phase = pattern && ses.playing && ses.patternId ? ses.patternAt : 0, at = Math.max(0, step - (pattern ? phase : 0));
    const patId = pattern ? (ses.playing && ses.patternId) || g.ui().patternId || g.ui().pattern || song.patternOrder[0] : '', len = pattern ? song.patterns[patId]?.lengthSteps || 16 : 0;
    const dB = 20 * Math.log10(Math.max(1e-6, m.master?.[0] || 0, m.master?.[1] || 0)), n = (this.now = { song, playing, counting: m.countIn > 0 ? Math.ceil(m.countIn / 4) : 0, pattern, patId, at, bar: Math.floor(at / 16), cell: Math.floor(at) % 16, beat: Math.floor(at / 4) % 4, len, bpm: song.bpm, L: Math.round(level(m.master?.[0] || 0) * 20), R: Math.round(level(m.master?.[1] || 0) * 20), loop: loopOf(ses, song), lit: {} });
    for (const id of song.trackOrder) { const v = level(m.tracks?.[id] || 0), was = this.glow[id] || 0; this.glow[id] = Math.max(v, was * 0.6); n.lit[id] = Math.round(this.glow[id] * 8); }
    if (dB >= this.high || this.time - this.highAt > 1 || this.time < this.highAt) { this.high = dB; this.highAt = this.time; } n.dB = this.high > -60 ? Math.round(this.high) : -Infinity; // the highest of a second
    return ['s', n.dB, this.rev, n.playing, n.counting, patId, n.bar, n.cell, n.L, n.R, Object.values(n.lit).join('')].join();
  }

  text(g, t, x, y, size, col = C.ink, align = 'left', weight = 600, most = 0) {
    g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = col; g.textAlign = align;
    if (most && g.measureText(t).width > most) { while (t.length > 1 && g.measureText(t + '…').width > most) t = t.slice(0, -1); t = t.trimEnd() + '…'; }
    g.fillText(t, x, y);
  }
  box(g, x, y, w, h, r, col) { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }

  drawSong() {
    const { g } = this, n = this.now; g.setTransform(1, 0, 0, 1, 0, 0); g.textBaseline = 'alphabetic'; g.globalAlpha = 1;
    if (!n) return this.drawRest(g);
    const sign = [this.rev, n.bar, n.patId, n.playing].join(); if (sign !== this.baseSign) { this.baseSign = sign; this.drawBase(this.b, n); }
    g.drawImage(this.base, 0, 0);
    // bar and beat
    const x = LEFT.x; this.text(g, n.counting ? 'Get ready' : n.playing ? 'Bar' : 'Stopped', x, 150, 34, C.soft); this.text(g, n.counting ? String(n.counting) : n.playing ? String(n.bar + 1) : '\u2013', x - 4, 262, 124, n.playing ? C.ink : C.soft);
    for (let i = 0; i < 4; i++) { const on = n.playing && i === n.beat; this.box(g, x + i * 66, 290, 54, 30, 9, on ? (i ? C.near : C.over) : C.cell); }
    // level, left over right
    this.text(g, (n.dB > 0 ? '+' : '') + say(n.dB, 0) + ' dB', x + LEFT.w - 10, 416, 32, zone(n.dB) === 'soft' ? C.soft : C[zone(n.dB)], 'right');
    for (const [i, v] of [n.L, n.R].entries()) { this.box(g, x, 432 + i * 20, LEFT.w - 10, 14, 5, C.well); if (v) this.box(g, x, 432 + i * 20, (LEFT.w - 10) * v / 20, 14, 5, v >= 20 ? C.over : v >= 18 ? C.near : C.good); }
    // instruments light up while they sound; the step that plays is bright
    for (const [r, t] of this.rows.entries()) {
      const y = GRID.y + r * GRID.row, k = (n.lit[t.id] || 0) / 8; if (k) { g.globalAlpha = 0.25 + 0.75 * k; this.box(g, GRID.x, y + 7, 14, GRID.row - 18, 6, '#ffffff'); g.globalAlpha = 0.16 * k; this.box(g, GRID.x + 20, y + 3, GRID.name - 24, GRID.row - 10, 9, t.color); g.globalAlpha = 1; }
      if (n.playing) { const c = this.cell(r, n.cell); g.globalAlpha = t.cells[n.cell] ? 0.75 : 0.16; this.box(g, c.x, c.y, c.w, c.h, 6, '#fff6e8'); g.globalAlpha = 1; }
    }
    if (n.playing) { const at = this.along(n); g.fillStyle = C.ink; g.fillRect(at - 2, SONG.y - 6, 5, SONG.h + 12); }
  }
  cell(row, i) { const w = (GRID.w - GRID.name) / 16; return { x: GRID.x + GRID.name + i * w + (i >> 2) * 1.5 - 3, y: GRID.y + row * GRID.row + 6, w: w - 5, h: GRID.row - 16 }; }
  /** Where the play line stands in the strip at the bottom. */
  along(n) { return SONG.x + SONG.w * (n.pattern ? mod(n.at, n.len) / n.len : Math.min(1, n.at / this.total)); }

  /** Everything that only changes with the song or the bar. */
  drawBase(g, n) {
    const { song } = n; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.textBaseline = 'alphabetic'; g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
    this.text(g, song.name || 'New song', LEFT.x, 70, 50, C.ink, 'left', 600, 690); this.text(g, String(Math.round(song.bpm * 10) / 10), W - 116, 70, 50, C.near, 'right'); this.text(g, 'BPM', W - 32, 70, 32, C.soft, 'right');
    g.fillStyle = C.line; g.fillRect(LEFT.x, 92, W - 64, 3); this.text(g, 'Level', LEFT.x, 416, 28, C.soft, 'left', 500);
    const blocks = Object.values(song.placements).filter((p) => song.patterns[p.patternId]), here = n.pattern ? [{ patternId: n.patId, startStep: 0, lengthSteps: 1e9 }] : blocks.filter((p) => p.startStep < n.bar * 16 + 16 && p.startStep + p.lengthSteps > n.bar * 16);
    const rows = song.trackOrder.map((id) => { // which of the 16 steps of this bar have a note
      const cells = new Uint8Array(16); let any = false;
      for (const p of here) { const pat = song.patterns[p.patternId], part = pat?.parts?.[id]; if (!part) continue; any = true; const L = pat.lengthSteps || 16;
        for (const note of Object.values(part.notes || {})) { const at = Math.floor(note.start / 24); for (let i = 0; i < 16; i++) { const s = n.bar * 16 + i, q = s - p.startStep; if (q >= 0 && q < p.lengthSteps && mod(q + (p.offsetSteps || 0), L) === at) cells[i] = 1; } } }
      const t = song.tracks[id]; return { id, name: t?.name || 'Instrument', color: TRACK[t?.color] || TRACK[0], cells, any };
    });
    const busy = rows.filter((r) => r.any); this.rows = (busy.length > 0 ? [...busy, ...(busy.length < ROWS ? rows.filter((r) => !r.any) : [])] : rows).slice(0, ROWS);
    for (const [r, t] of this.rows.entries()) {
      const y = GRID.y + r * GRID.row; this.box(g, GRID.x, y + 7, 14, GRID.row - 18, 6, t.color); this.text(g, t.name, GRID.x + 28, y + 38, 29, t.any ? C.ink : C.soft, 'left', 600, GRID.name - 40);
      for (let i = 0; i < 16; i++) { const c = this.cell(r, i); this.box(g, c.x, c.y, c.w, c.h, 6, t.cells[i] ? t.color : i % 8 < 4 ? C.cell : C.cell2); }
    }
    if (!rows.length) this.text(g, 'No instruments yet', GRID.x + 28, GRID.y + 40, 30, C.soft, 'left', 500);
    const more = rows.length - this.rows.length; if (more > 0) this.text(g, `and ${more} more`, W - 32, 478, 24, C.soft, 'right', 500);
    // the whole song, or the one pattern that goes round
    this.box(g, SONG.x, SONG.y, SONG.w, SONG.h, 9, C.well); g.save(); g.beginPath(); g.roundRect(SONG.x, SONG.y, SONG.w, SONG.h, 9); g.clip();
    if (n.pattern) {
      const pat = song.patterns[n.patId], bars = Math.max(1, Math.ceil(n.len / 16)), w = SONG.w / (n.len / 16); g.fillStyle = C.line; for (let i = 1; i < bars; i++) g.fillRect(SONG.x + i * w - 1, SONG.y, 3, SONG.h);
      this.text(g, pat ? pat.name || 'Pattern ' + (song.patternOrder.indexOf(n.patId) + 1) : 'No pattern', SONG.x + 18, SONG.y + 39, 28, pat ? TRACK[pat.color] || C.ink : C.soft, 'left', 600, SONG.w - 40);
    } else {
      let end = 64, lanes = 1; for (const p of blocks) { end = Math.max(end, p.startStep + p.lengthSteps); lanes = Math.max(lanes, p.lane + 1); } this.total = end; const k = SONG.w / end, h = Math.max(4, SONG.h / Math.max(3, lanes));
      for (const p of blocks) this.box(g, SONG.x + p.startStep * k + 1, SONG.y + p.lane * h + 1, Math.max(3, p.lengthSteps * k - 2), h - 2, 4, TRACK[p.color] || TRACK[song.patterns[p.patternId].color] || TRACK[mod(song.patternOrder.indexOf(p.patternId), 12)]);
      const [a, b] = this.inside.game.sessionStore.session.loop?.on ? n.loop : [0, 0]; if (b > a) { g.strokeStyle = C.near; g.lineWidth = 5; g.strokeRect(SONG.x + a * k + 2, SONG.y + 2, (b - a) * k - 4, SONG.h - 4); }
    }
    g.restore();
  }
  /** No song on the desk. */
  drawRest(g) {
    const s = this.desk?.state, [a, b] = s === 'broken' ? ['The desk did not start', 'Sit down at it to try again'] : s === 'ready' ? ['No song yet', 'Sit down and start one, up to four at once'] : ['The desk is waking up', ''];
    g.fillStyle = C.bg; g.fillRect(0, 0, W, H); this.text(g, a, W / 2, 290, 72, C.ink, 'center'); this.text(g, b, W / 2, 356, 40, C.soft, 'center', 500);
    for (let i = 0; i < 16; i++) this.box(g, 192 + i * 40 + (i >> 2) * 4 - 6, 440, 32, 32, 7, i % 4 ? C.cell : TRACK[(i / 4) * 3]);
  }
  dispose() { this.plug(null); }
}
