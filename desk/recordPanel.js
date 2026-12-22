// The small panel "Into the song" beside a machine: three big choices, and what happened, in plain words.
//   const panel = new RecordPanel({ recorder, soundTake, sources, openDesk });
//   panel.at({ id: 'spot1', name: 'acid box' });  panel.at(null);  panel.open(true);  panel.dispose();
import { AS_LIVE } from './capsule.js';
import { Recorder } from './record.js';
import { SoundTake } from './take.js';

const STYLE = `
.into{position:fixed;right:240px;top:16px;z-index:30;display:flex;flex-direction:column;align-items:flex-end;gap:8px;max-width:calc(100vw - 340px);box-sizing:border-box;color:#f6ead2;font:600 15px/1.25 "Trebuchet MS","Segoe UI",sans-serif;user-select:none;pointer-events:none}
.into>*{pointer-events:auto}.into[hidden],.into [hidden]{display:none!important}
.into button{font:inherit;color:inherit;border:0;cursor:pointer;text-align:left}
.into button:focus-visible{outline:2px solid #ffc678;outline-offset:2px}
.into .pill,.into .bar,.into .said,.into .more{border:1px solid rgba(246,234,210,.2);border-radius:12px;background:rgba(32,20,17,.88)}
.into .pill{display:flex;align-items:center;gap:9px;min-height:40px;padding:0 15px 0 13px}.into .pill:hover{background:rgba(84,52,34,.95)}
.into .dot{width:12px;height:12px;border-radius:50%;background:#ff6f61;flex:none}
.into .bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:6px;padding:6px}
.into .big{display:flex;align-items:center;gap:9px;padding:6px 13px 6px 9px;border-radius:9px;background:#4a2d23;white-space:nowrap}
.into .big:hover{background:#63402f}.into .big[disabled]{opacity:.42;cursor:default;background:#4a2d23}
.into .big svg{width:26px;height:26px;flex:none}.into .big span{display:block;font-size:12px;font-weight:500;color:#d9c6a4}
.into .flat{padding:12px 11px;border-radius:9px;background:none;font-size:14px;color:#d9c6a4!important}.into .flat:hover,.into .flat[aria-expanded=true]{background:rgba(255,198,120,.16);color:#f6ead2!important}
.into .more{width:330px;padding:4px 12px 12px;background:rgba(32,20,17,.95)}
.into .choice{display:flex;align-items:center;gap:6px;margin-top:8px}.into .choice i{font-style:normal;font-weight:500;font-size:14px;color:#d9c6a4;width:76px;flex:none}
.into .choice button{flex:1 0 auto;white-space:nowrap;text-align:center;padding:7px 4px;border-radius:8px;background:#ffffff12;font-size:13px}.into .choice button:hover{background:#ffffff24}
.into .choice button[aria-pressed=true]{background:#ffc678;color:#2a1810}
.into .now{gap:14px;padding:6px 6px 6px 18px}.into .now .n{font-size:38px;line-height:1;min-width:30px;text-align:center;font-variant-numeric:tabular-nums}
.into .now p{margin:0;min-width:128px;font-weight:500}
.into .lamps{display:flex;gap:5px}.into .lamps i{width:24px;height:8px;border-radius:4px;background:#ffffff20}.into .lamps i.on{background:#ffc678}.into .rec .lamps i.on{background:#ff6f61}
.into .stop{padding:12px 26px;border-radius:9px;background:#ff6f61;color:#2b0d09!important;font-size:17px}.into .stop:hover{background:#ff8a7e}.into .stop[disabled]{opacity:.5;cursor:default}
.into .said{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:6px 12px;max-width:640px;padding:7px 7px 7px 14px;background:rgba(23,66,60,.96);font-weight:500}.into .said.no{background:rgba(93,51,34,.96)}
.into .said b{font-weight:600}.into .said div{display:flex;gap:6px}.into .said button{padding:8px 13px;border-radius:8px;background:#ffffff1f}.into .said button:hover{background:#ffffff36}.into .said button.go{background:#3fd0bd;color:#0d2b28}
@media(max-width:1180px){.into .big span{display:none}}@media(max-width:860px){.into{top:66px;right:16px;max-width:calc(100vw - 32px)}}`;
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
   * @param {(on: boolean) => void} [o.onOpen]  the panel was opened or folded
   * @param {HTMLElement} [o.parent]
   */
  constructor(o) {
    Object.assign(this, { openDesk: null, onOpen: null, sources: null }, o); this.place = null; this.isOpen = false; this.unfolded = false; this.said = null; this.want = { into: 'new', tidy: true, bars: 0, only: false }; if (!document.getElementById('into-style')) document.head.append(el('style', { id: 'into-style', textContent: STYLE }));
    this.root = el('section', { className: 'into', hidden: true, ariaLabel: 'Into the song' }); for (const t of ['pointerdown', 'pointerup', 'wheel', 'contextmenu']) this.root.addEventListener(t, (e) => e.stopPropagation()); // the studio behind it must not feel this
    this.root.addEventListener('click', () => document.activeElement?.blur?.()); // the keys go on playing the machine
    (o.parent || document.body).append(this.root); this.recorder.onChange = this.soundTake.onChange = () => this.draw(); this.soundTake.onDone = (r) => this.result(r, SoundTake.say(r)); this.draw();
  }
  get busy() { return this.recorder.phase !== 'idle' || this.soundTake.phase !== 'idle'; }
  /** Which machine the player stands at: { id, name, notes: false = only sound, pattern: false = has none }, or null. A running recording goes on. */
  at(place) { if (place?.id !== this.place?.id && !this.busy) this.said = null; if (place || !this.busy) this.place = place; this.away = !place && this.busy; this.recorder.watch(this.isOpen && !!this.place); this.draw(); }
  open(on = !this.isOpen) { if (this.isOpen === on) return; this.isOpen = on; this.recorder.watch(on && !!this.place); this.draw(); this.onOpen?.(on); }
  result(r, text) { this.said = { ok: r.ok, need: r.need, text, r }; if (this.away) { this.place = null; this.away = false; } this.draw(); }
  dispose() { this.root.remove(); this.recorder.watch(false); this.recorder.onChange = this.soundTake.onChange = this.soundTake.onDone = null; }

  // ---- the three choices ----
  async run(fn, again) { this.said = null; this.unfolded = false; this.again = again; try { return await fn(); } catch (e) { console.error(e); return { ok: false, why: 'That did not work. Nothing was changed.' }; } }
  async put() { const { id } = this.place, r = await this.run(() => this.recorder.putPattern(id), () => this.put()); this.result(r, Recorder.say(r)); }
  async play() { const { id } = this.place, { into, tidy } = this.want, r = await this.run(() => this.recorder.start(id, { into, tidy }), () => this.play()); if (!r.ok) this.result(r, r.why); }
  /** Only this machine? Not asked, and never so, where there are only sounds (bowls, dice, floor, wall): they live from the room around them. */
  get alone() { return this.want.only && this.place?.notes !== false; }
  async tape() { const p = this.place, { bars } = this.want, only = this.alone, r = await this.run(() => this.soundTake.start({ sources: () => this.sources(p, only), bars, gain: only ? AS_LIVE : 0, name: only || p.notes === false ? p.name[0].toUpperCase() + p.name.slice(1) : 'Studio' }), () => this.tape()); if (!r.ok) this.result(r, r.why); }
  async stop() { if (this.soundTake.phase !== 'idle') { this.soundTake.stop(); return; } const r = await this.recorder.stop(); this.result(r, Recorder.say(r)); }
  cancel() { this.recorder.cancel(); this.soundTake.cancel(); this.draw(); }
  async newSong() { const g = this.recorder.game, then = this.again; if (!g) return; g.act('newSong'); for (let i = 0; i < 200 && g.engine().status !== 'running'; i++) await new Promise((ok) => setTimeout(ok, 50)); this.said = null; this.draw(); if (g.engine().status === 'running') then?.(); }
  listen() { const g = this.recorder.game, s = g.sessionStore, r = this.said?.r; if (s.session.playing) s.request({ op: 'stop' }); else if (r?.start === null || r?.start === undefined) { s.request({ op: 'pick', patternId: r.patternId, atStep: 0 }); s.request({ op: 'play', mode: 'pattern', fromStep: 0 }); } else s.request({ op: 'play', mode: 'song', fromStep: r.start }); this.draw(); }
  undo() { this.recorder.game?.act('undo'); this.said = { ok: true, text: 'Taken back.', done: true }; this.draw(); }

  // ---- the picture ----
  draw() {
    const { root, recorder: rec, soundTake: snd } = this, p = this.place; root.hidden = !p; if (!p) return; const on = (r) => r.phase !== 'idle' && r.phase !== 'busy', live = on(rec) ? rec : on(snd) ? snd : null, show = this.isOpen || this.busy;
    if (!show) { root.replaceChildren(el('button', { className: 'pill', title: `Put what the ${p.name} plays into the song at the big desk`, onclick: () => this.open(true) }, el('i', { className: 'dot' }), 'Into the song')); return; }
    if (this.busy) { root.replaceChildren(live ? this.running(live) : el('div', { className: 'bar now' }, el('p', { textContent: 'Writing it into the song...' }))); return; }
    root.replaceChildren(this.choices(p), ...(this.unfolded ? [this.options(p)] : []), ...(this.said ? [this.answer()] : []));
  }
  choices(p) {
    const big = (pic, title, text, onclick, no) => { const b = el('button', { className: 'big', title: no || text, onclick }, pic.cloneNode(true), el('div', {}, title, el('span', { textContent: no || text }))); b.disabled = !!no; return b; };
    const only = p.notes === false ? 'Only as sound' : '', none = p.pattern === false ? 'It has no pattern' : '', more = el('button', { className: 'flat', textContent: 'Choices', onclick: () => { this.unfolded = !this.unfolded; this.draw(); } }); more.setAttribute('aria-expanded', String(!!this.unfolded));
    return el('div', { className: 'bar' }, big(GRID, 'Put in the song', 'Its own pattern', () => this.put(), only || none), big(KEYS, 'Record what I play', 'Four clicks, then play', () => this.play(), only), ...(this.sources ? [big(WAVE, 'Record as sound', this.alone ? 'Only this machine, without the room' : 'All machines, as you hear them', () => this.tape())] : []), more, el('button', { className: 'flat', textContent: 'Fold', onclick: () => this.open(false) }));
  }
  options(p) {
    const pick = (label, key, list) => el('div', { className: 'choice' }, el('i', { textContent: label }), ...list.map(([v, t]) => { const b = el('button', { textContent: t, onclick: () => { this.want[key] = v; this.draw(); } }); b.setAttribute('aria-pressed', String(this.want[key] === v)); return b; }));
    return el('div', { className: 'more' }, ...(p.notes === false ? [] : [pick('My notes', 'into', [['new', 'New clip'], ['open', 'Open clip']]), pick('Timing', 'tidy', [[true, 'Tidy'], [false, 'As played']])]), ...(this.sources ? [...(p.notes === false ? [] : [pick('Sound of', 'only', [[false, 'Everything'], [true, 'This one']])]), pick('Sound', 'bars', [[0, 'Until stop'], [2, '2 bars'], [4, '4'], [8, '8']])] : []));
  }
  running(r) {
    const count = r.phase === 'count', mine = r === this.recorder, bar = (mine ? r.take?.bar : r.bar) || 1, want = !mine && r.take?.own ? r.take.want : 0, notes = mine ? r.take?.events.filter((e) => e[0] === 1).length || 0 : 0;
    const text = count ? 'Get ready' : r.phase === 'end' ? 'To the end of this bar' : !mine ? (want ? `Bar ${bar} of ${want}` : `Bar ${bar}`) : notes ? `Bar ${bar}, ${notes} ${notes === 1 ? 'note' : 'notes'}` : `Bar ${bar}. Play now`;
    const stop = el('button', { className: 'stop', textContent: count ? 'Not now' : 'Stop', onclick: () => (count ? this.cancel() : this.stop()) }); stop.disabled = r.phase === 'end';
    const box = el('div', { className: 'bar now' + (count ? '' : ' rec') }, el('div', { className: 'n', textContent: count ? r.count || '' : bar }), el('p', { textContent: text }), el('div', { className: 'lamps' }, ...Array.from({ length: 4 }, (_, i) => el('i', { className: (count ? r.count && i <= 4 - r.count : i <= (bar - 1) % 4) ? 'on' : '' }))), stop);
    if (!count) box.append(el('button', { className: 'flat', textContent: 'Throw away', onclick: () => this.cancel() })); return box;
  }
  answer() {
    const s = this.said, box = el('div', { className: 'said' + (s.ok ? '' : ' no'), role: 'status' }), row = el('div'), add = (t, onclick, go) => row.append(el('button', { textContent: t, onclick, className: go ? 'go' : '' }));
    if (s.done) { box.append(s.text); return box; } box.append(el('span', {}, ...(s.ok ? [el('b', { textContent: 'It is in the song. ' })] : []), s.text));
    if (s.ok) { add(this.recorder.game?.sessionStore.session.playing ? 'Stop' : 'Listen', () => this.listen(), true); add('Undo', () => this.undo()); } if (s.need === 'song') add('Start a new song', () => this.newSong(), true);
    if ((s.ok || s.need) && this.openDesk) add('Open the desk', () => this.openDesk()); if (row.childElementCount) box.append(row); return box;
  }
}
