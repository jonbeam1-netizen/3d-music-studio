// The small panel "Into the song" beside a machine: three big choices, and what happened, in plain words.
//   const panel = new RecordPanel({ recorder, soundTake, sources, openDesk });
//   panel.at({ id: 'spot1', name: 'acid box' });  panel.at(null);  panel.open(true);  panel.dispose();
import { AS_LIVE } from './capsule.js';
import { Recorder } from './record.js';
import { SoundTake } from './take.js';

const STYLE = `
.into{position:fixed;right:240px;top:16px;z-index:30;display:flex;flex-direction:column;align-items:flex-end;gap:8px;max-width:calc(100vw - 340px);max-height:calc(100vh - 146px);box-sizing:border-box;color:#f6ead2;font:600 15px/1.25 "Trebuchet MS","Segoe UI",sans-serif;user-select:none;pointer-events:none}
.into>*{pointer-events:auto}.into[hidden],.into [hidden]{display:none!important}
.into button{font:inherit;color:inherit;border:0;cursor:pointer;text-align:left}
.into button:focus-visible{outline:2px solid #ffc678;outline-offset:2px}
.into .pill,.into .bar,.into .said,.into .more{border:1px solid rgba(246,234,210,.2);border-radius:12px;background:rgba(32,20,17,.88)}
.into .pill{display:flex;align-items:center;gap:9px;min-height:40px;padding:0 15px 0 13px}.into .pill:hover{background:rgba(84,52,34,.95)}
.into .dot{width:12px;height:12px;border-radius:50%;background:#ff6f61;flex:none}
#ui .into.col{right:14px;top:66px;width:180px;align-items:stretch;overflow:hidden auto;scrollbar-width:thin;scrollbar-color:rgba(246,234,210,.3) transparent}
#ui.settings .into.col.live{display:flex;right:auto;left:18px;top:auto;bottom:62px}
#ui.ownscreen:not(.settings) .into.col{top:auto;bottom:66px;width:122px}#ui.ownscreen .into .line{gap:7px;padding:3px 2px}#ui.ownscreen .into .now p{font-size:12.5px}
.into .bar,.into .more{display:flex;flex-direction:column;gap:6px;padding:7px;flex:none}
.into .top{display:flex;align-items:center;justify-content:space-between;gap:6px;padding-left:5px;font-size:14px}.into .top .flat{padding:6px 9px;font-size:13px}
.into .big{display:flex;align-items:center;gap:9px;padding:7px 8px;border-radius:9px;background:#4a2d23;font-size:14.5px;white-space:normal}.into .big div{flex:1;min-width:0}
.into .big:hover{background:#63402f}.into .big[disabled]{opacity:.42;cursor:default;background:#4a2d23}
.into .big svg{width:26px;height:26px;flex:none}.into .big span{display:block;font-size:12px;font-weight:500;color:#d9c6a4}
.into .flat{padding:9px 10px;text-align:center;border-radius:9px;background:none;font-size:14px;color:#d9c6a4!important}.into .flat:hover,.into .flat[aria-expanded=true]{background:rgba(255,198,120,.16);color:#f6ead2!important}
.into .more{background:rgba(32,20,17,.95);gap:4px}.into h4{margin:7px 5px 0;font-size:13px;color:#ffc678}
.into .choice{display:flex;flex-wrap:wrap;gap:4px;padding:0 5px 4px}.into .choice i,.into .choice em{font-style:normal;font-weight:500;flex:1 0 100%}.into .choice i{font-size:14px}.into .choice em{font-size:12px;color:#d9c6a4}
.into .choice button{flex:1 0 auto;white-space:nowrap;text-align:center;padding:6px 5px;border-radius:8px;background:#ffffff12;font-size:13px}.into .choice button:hover{background:#ffffff24}
.into .choice button[aria-pressed=true]{background:#ffc678;color:#2a1810}
.into .now .line{display:flex;align-items:center;gap:12px;padding:3px 6px}.into .now .n{font-size:36px;line-height:1;min-width:26px;text-align:center;font-variant-numeric:tabular-nums}
.into .now p{margin:0;font-weight:500;font-size:14px}.into .lamps{padding:0 6px 3px}
.into .lamps{display:flex;gap:5px}.into .lamps i{flex:1;height:8px;border-radius:4px;background:#ffffff20}.into .lamps i.on{background:#ffc678}.into .rec .lamps i.on{background:#ff6f61}
.into .stop{padding:11px;text-align:center!important;border-radius:9px;background:#ff6f61;color:#2b0d09!important;font-size:17px}.into .stop:hover{background:#ff8a7e}.into .stop[disabled]{opacity:.5;cursor:default}
.into .said{display:flex;flex-direction:column;gap:8px;flex:none;padding:10px;background:rgba(23,66,60,.96);font-weight:500}.into .said.no{background:rgba(93,51,34,.96)}
.into .said b{font-weight:600}.into .said div{display:flex;flex-direction:column;gap:5px}.into .said button{padding:8px 10px;text-align:center;border-radius:8px;background:#ffffff1f}.into .said button:hover{background:#ffffff36}.into .said button.go{background:#3fd0bd;color:#0d2b28}
@media(max-height:560px){.into .big span{display:none}}@media(max-width:860px){.into{top:66px;right:16px;max-width:calc(100vw - 32px)}}`;
const el = (tag, set = {}, ...kids) => { const n = Object.assign(document.createElement(tag), set); n.append(...kids); return n; };
const icon = (inner) => { const s = el('span'); s.innerHTML = `<svg viewBox="0 0 34 34" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`; return s.firstChild; };
const GRID = icon('<g fill="#ffc15a"><rect x="3" y="5" width="8" height="6" rx="2"/><rect x="13" y="14" width="8" height="6" rx="2"/><rect x="23" y="5" width="8" height="6" rx="2"/><rect x="3" y="23" width="8" height="6" rx="2"/></g><g fill="#ffffff22"><rect x="13" y="5" width="8" height="6" rx="2"/><rect x="3" y="14" width="8" height="6" rx="2"/><rect x="23" y="14" width="8" height="6" rx="2"/><rect x="13" y="23" width="8" height="6" rx="2"/><rect x="23" y="23" width="8" height="6" rx="2"/></g>');
const KEYS = icon('<rect x="3" y="7" width="28" height="20" rx="3" fill="#fdeedd"/><path d="M12.3 7v20M21.7 7v20" stroke="#2b1a16" stroke-width="1.6"/><path d="M9.500 7h5.600v11h-5.600zM18.900 7h5.600v11h-5.600z" fill="#2b1a16"/><circle cx="27" cy="26" r="6" fill="#ff6f61" stroke="#4a2d23" stroke-width="2"/>');
const WAVE = icon('<path d="M3 17h1M8 12v10M12.500 7v20M17 11v12M21.500 5v24M26 12v10M30.500 16v2" stroke="#3fd0bd" stroke-width="3"/>');

export class RecordPanel {
  /**
   * @param {object} o
   * @param {Recorder} o.recorder
   * @param {SoundTake} o.soundTake
   * @param {(place: object, only: boolean) => Array} [o.sources]  what to record as sound: [[node, output], ...]; only: just this machine. Left out = that choice is not shown
   * @param {() => void} [o.openDesk]
   * @param {Desk} [o.big]  the big desk: its strip shows a recording that goes on, and it opens on SONG after something was put in
   * @param {(on: boolean) => void} [o.onOpen]  the panel was opened or folded
   * @param {HTMLElement} [o.parent]
   */
  constructor(o) {
    Object.assign(this, { openDesk: null, onOpen: null, sources: null, big: null }, o); this.place = null; this.isOpen = false; this.unfolded = false; this.said = null; this.want = { into: 'new', tidy: true, bars: 0, only: false }; if (!document.getElementById('into-style')) document.head.append(el('style', { id: 'into-style', textContent: STYLE }));
    this.root = el('section', { className: 'into', hidden: true, ariaLabel: 'Into the song' }); for (const t of ['pointerdown', 'pointerup', 'wheel', 'contextmenu']) this.root.addEventListener(t, (e) => e.stopPropagation()); // the studio behind it must not feel this
    this.root.addEventListener('click', () => document.activeElement?.blur?.()); // the keys go on playing the machine
    (o.parent || document.body).append(this.root); this.recorder.onChange = this.soundTake.onChange = () => this.draw(); this.soundTake.onDone = (r) => this.result(r, SoundTake.say(r)); this.draw();
  }
  get busy() { return this.recorder.phase !== 'idle' || this.soundTake.phase !== 'idle'; }
  /** Which machine the player stands at: { id, name, notes: false = only sound, pattern: false = has none }, or null. A running recording goes on, and its bar stays in sight with its Stop, wherever he walks. At another machine the panel is folded again. */
  at(place) { const key = place?.id.replace(/^wall\d+$/, 'wall'); if (place && key !== this.last) { this.isOpen = this.unfolded = false; this.last = key; } if (place?.id !== this.place?.id && !this.busy) this.said = null; this.place = place; this.recorder.watch((this.isOpen || this.busy) && !!place); this.draw(); }
  open(on = !this.isOpen) { if (this.isOpen === on) return; this.isOpen = on; this.unfolded = false; this.recorder.watch(on && !!this.place); this.draw(); this.onOpen?.(on); }
  result(r, text) {
    this.said = { ok: r.ok, need: r.need, text, r }; if (r.ok && Number.isFinite(r.start)) this.big?.toSong(); this.draw(); this.fade();
  }
  /** Nobody at a machine: the answer goes by itself after a while. */
  fade() { clearTimeout(this.gone); const said = this.said; this.gone = setTimeout(() => { if (this.said === said && !this.place) { this.said = null; this.draw(); } }, 14000); }
  dispose() { clearTimeout(this.gone); this.big?.tape(null); this.root.remove(); this.recorder.watch(false); this.recorder.onChange = this.soundTake.onChange = this.soundTake.onDone = null; }

  // ---- the three choices ----
  async run(fn, again) { this.said = null; this.unfolded = false; this.again = again; try { return await fn(); } catch (e) { console.error(e); return { ok: false, why: 'That did not work. Nothing was changed.' }; } }
  async put() { if (!this.place) return; const { id } = this.place, r = await this.run(() => this.recorder.putPattern(id), () => this.put()); this.result(r, Recorder.say(r)); }
  async play() { if (!this.place) return; const { id } = this.place, { into, tidy } = this.want, r = await this.run(() => this.recorder.start(id, { into, tidy }), () => this.play()); if (!r.ok) this.result(r, r.why); }
  /** Only this machine? Not asked, and never so, where there are only sounds (bowls, dice, floor, wall): they live from the room around them. */
  get alone() { return this.want.only && this.place?.notes !== false; }
  async tape() { if (!this.place) return; const p = this.place, { bars } = this.want, only = this.alone, r = await this.run(() => this.soundTake.start({ sources: () => this.sources(p, only), bars, gain: only ? AS_LIVE : 0, name: only || p.notes === false ? p.name[0].toUpperCase() + p.name.slice(1) : 'Studio' }), () => this.tape()); if (!r.ok) this.result(r, r.why); }
  async stop() { if (this.soundTake.phase !== 'idle') { this.soundTake.stop(); return; } const r = await this.recorder.stop(); this.result(r, Recorder.say(r)); }
  cancel() { this.recorder.cancel(); this.soundTake.cancel(); this.draw(); }
  async newSong() { const g = this.recorder.game, then = this.again; if (!g) return; g.act('newSong'); for (let i = 0; i < 200 && g.engine().status !== 'running'; i++) await new Promise((ok) => setTimeout(ok, 50)); this.said = null; this.draw(); if (g.engine().status === 'running') then?.(); }
  listen() { const g = this.recorder.game, s = g.sessionStore, r = this.said?.r; if (s.session.playing) s.request({ op: 'stop' }); else if (r?.start === null || r?.start === undefined) { s.request({ op: 'pick', patternId: r.patternId, atStep: 0 }); s.request({ op: 'play', mode: 'pattern', fromStep: 0 }); } else s.request({ op: 'play', mode: 'song', fromStep: r.start }); this.draw(); }
  undo() { this.recorder.game?.act('undo'); this.said = { ok: true, text: 'Taken back.', done: true }; this.draw(); this.fade(); }

  // ---- the picture ----
  draw() {
    const { root, recorder: rec, soundTake: snd } = this, p = this.place, on = (r) => r.phase !== 'idle' && r.phase !== 'busy', live = on(rec) ? rec : on(snd) ? snd : null, col = this.busy || !!this.said || (this.isOpen && !!p);
    root.hidden = !p && !col; root.classList.toggle('col', col); root.classList.toggle('live', this.busy); this.tell(live); if (root.hidden) return;
    if (this.busy) { root.replaceChildren(live ? this.running(live) : el('div', { className: 'bar now' }, el('p', { textContent: 'Writing it into the song...' }))); return; }
    if (!col) { root.replaceChildren(el('button', { className: 'pill', title: `Put what the ${p.name} plays into the song at the big desk`, onclick: () => this.open(true) }, el('i', { className: 'dot' }), 'Into the song')); return; }
    root.replaceChildren(...(p && this.isOpen ? [this.unfolded ? this.options(p) : this.choices(p)] : []), ...(this.said ? [this.answer()] : []));
  }
  /** The same in one line for the strip above the big desk. */
  tell(live) { const s = this.said; this.big?.tape(live ? { text: 'Recording. ' + this.words(live), stop: live.phase === 'end' ? undefined : () => (live.phase === 'count' ? this.cancel() : this.stop()) } : this.busy ? { text: 'Writing it into the song...' } : s && !s.done ? { text: (s.ok ? 'It is in the song. ' : '') + s.text } : null); }
  head(text, label, onclick) { return el('div', { className: 'top' }, text, el('button', { className: 'flat', textContent: label, onclick })); }
  choices(p) {
    const big = (pic, title, text, onclick, no) => { const b = el('button', { className: 'big', title: no || text, onclick }, pic.cloneNode(true), el('div', {}, title, el('span', { textContent: no || text }))); b.disabled = !!no; return b; }, none = p.pattern === false ? 'It has no pattern' : '';
    return el('div', { className: 'bar' }, this.head('Into the song', 'Fold', () => this.open(false)), ...(p.notes === false ? [] : [big(GRID, 'Put in the song', 'Its own pattern', () => this.put(), none), big(KEYS, 'Record what I play', 'Four clicks, then play', () => this.play())]), ...(this.sources ? [big(WAVE, 'Record as sound', this.alone ? 'Only this machine' : 'Everything you hear', () => this.tape())] : []), el('button', { className: 'flat', textContent: 'Choices', title: 'How it is recorded: where the notes go, the timing, which sound and how long', onclick: () => { this.unfolded = true; this.draw(); } }));
  }
  /** Every choice says in one line what the chosen one does. list: [value, name, what it does] */
  options(p) {
    const pick = (label, key, list) => el('div', { className: 'choice', role: 'group', ariaLabel: label }, el('i', { textContent: label }), ...list.map(([v, t, tip]) => { const b = el('button', { textContent: t, title: tip, onclick: () => { this.want[key] = v; this.draw(); } }); b.setAttribute('aria-pressed', String(this.want[key] === v)); return b; }), el('em', { textContent: list.find(([v]) => v === this.want[key])[2] })), bars = (n) => `Stops by itself after ${n} bars.`;
    return el('div', { className: 'more' }, this.head('Choices', 'Done', () => { this.unfolded = false; this.draw(); }), ...(p.notes === false ? [] : [el('h4', { textContent: 'Record what I play' }), pick('Where the notes go', 'into', [['new', 'New clip', 'A new block of its own in the song.'], ['open', 'Open clip', 'Added to the clip that is open at the big desk.']]), pick('Timing', 'tidy', [[true, 'Tidy', 'Moves your notes onto the beat.'], [false, 'As played', 'Leaves your notes exactly where you played them.']])]),
      ...(this.sources ? [el('h4', { textContent: 'Record as sound' }), ...(p.notes === false ? [] : [pick('Which sound', 'only', [[false, 'All I hear', 'All machines, the room and the pedals.'], [true, 'Only this', `Only the ${p.name}, without the room.`]])]), pick('How long', 'bars', [[0, 'Until I stop', 'Goes on until you press Stop.'], [2, '2 bars', bars(2)], [4, '4 bars', bars(4)], [8, '8 bars', bars(8)]])] : []));
  }
  words(r) { const mine = r === this.recorder, bar = (mine ? r.take?.bar : r.bar) || 1, want = !mine && r.take?.own ? r.take.want : 0, notes = mine ? r.take?.events.filter((e) => e[0] === 1).length || 0 : 0; return r.phase === 'count' ? 'Get ready' : r.phase === 'end' ? 'To the end of this bar' : !mine ? (want ? `Bar ${bar} of ${want}` : `Bar ${bar}`) : notes ? `Bar ${bar}, ${notes} ${notes === 1 ? 'note' : 'notes'}` : `Bar ${bar}. Play now`; }
  running(r) {
    const count = r.phase === 'count', bar = (r === this.recorder ? r.take?.bar : r.bar) || 1, stop = el('button', { className: 'stop', textContent: count ? 'Not now' : 'Stop', onclick: () => (count ? this.cancel() : this.stop()) }); stop.disabled = r.phase === 'end';
    const box = el('div', { className: 'bar now' + (count ? '' : ' rec') }, el('div', { className: 'line' }, el('div', { className: 'n', textContent: count ? r.count || '' : bar }), el('p', {}, el('b', { textContent: r === this.recorder ? 'Recording notes' : 'Recording sound' }), el('br'), this.words(r))), el('div', { className: 'lamps' }, ...Array.from({ length: 4 }, (_, i) => el('i', { className: (count ? r.count && i <= 4 - r.count : i <= (bar - 1) % 4) ? 'on' : '' }))), stop);
    if (!count) box.append(el('button', { className: 'flat', textContent: 'Throw away', onclick: () => this.cancel() })); return box;
  }
  answer() {
    const s = this.said, box = el('div', { className: 'said' + (s.ok ? '' : ' no'), role: 'status' }), row = el('div'), add = (t, onclick, go) => row.append(el('button', { textContent: t, onclick, className: go ? 'go' : '' }));
    box.append(el('span', {}, ...(s.ok && !s.done ? [el('b', { textContent: 'It is in the song. ' })] : []), s.text));
    if (s.ok && !s.done) { add(this.recorder.game?.sessionStore.session.playing ? 'Stop' : 'Listen', () => this.listen(), true); add('Undo', () => this.undo()); } if (s.need === 'song' && this.place) add('Start a new song', () => this.newSong(), true);
    if (((s.ok && !s.done) || s.need) && this.openDesk) add('Open the desk', () => this.openDesk()); add('Close', () => { this.said = null; this.draw(); }); box.append(row); return box;
  }
}
