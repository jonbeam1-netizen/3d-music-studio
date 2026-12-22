// The desk: the full Wavehouse, opening over the 3D picture. What the game must call: desk/WIRING.md
//   const desk = new Desk({ context: () => audioContext, out: () => soundNode, onOpen, onClose });
//   desk.prepare();  desk.open();  desk.close();  desk.isOpen
// The frame is loaded once, hidden, and stays: closing the desk only hides it, so the song plays on.
import { Alone } from './alone.js';
const QUICK = 240, TRIES = 3, SLOW = 45000; // ms to open; how often a failed start is tried by itself; ms until a start counts as stuck

const STYLE = `
.desk{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;background:#1b100e;color:#fdeedd;font:600 15px "Trebuchet MS","Segoe UI",sans-serif;visibility:hidden;transform-origin:50% 50%;overflow:hidden}
.desk.on{visibility:visible}
.desk header{flex:none;height:42px;display:flex;align-items:center;gap:12px;padding:0 12px 0 6px;background:linear-gradient(#3a241e,#2b1a16);box-shadow:0 2px 0 #0006;user-select:none}
.desk button{font:inherit;color:inherit;background:#5a372c;border:0;border-radius:9px;padding:6px 14px;cursor:pointer}
.desk button:hover{background:#70463a}.desk button:focus-visible{outline:2px solid #fdeedd;outline-offset:2px}
.desk button.go{background:#3fd0bd;color:#0d2b28}.desk button.go:hover{background:#62e0cf}
.desk kbd{font:inherit;font-size:12px;opacity:.75;margin-left:8px;padding:1px 6px;border:1px solid #fdeedd55;border-radius:5px}
.desk header span{color:#cda68e;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.desk .who{margin-left:auto;display:flex;align-items:center;gap:8px;flex:none}.desk .who[hidden]{display:none}.desk .who b{font-weight:600;white-space:nowrap}
.desk .who div{display:flex;background:#1b100e;border-radius:10px;padding:3px}
.desk .who button{background:none;padding:5px 13px;border-radius:8px;color:#cda68e;white-space:nowrap}.desk .who button:hover{color:#fdeedd;background:#ffffff14}
.desk .who button[aria-checked=true]{background:#3fd0bd;color:#0d2b28}.desk .who.me button[aria-checked=true]{background:#ffc15a;color:#33200a}
.desk .plays{margin-left:auto;display:flex;align-items:center;gap:10px;flex:none;color:#fdeedd;font-weight:600}.desk .plays+.plays,.desk .plays:not([hidden])~.who{margin-left:6px}.desk .plays[hidden]{display:none}
.desk .plays i{font-style:normal;max-width:30vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.desk .plays button{background:#ffc15a;color:#33200a;padding:5px 14px}.desk .plays button:hover{background:#ffd284}
.desk .tape::before{content:"";width:11px;height:11px;border-radius:50%;background:#3fd0bd}.desk .tape.on::before,.desk .tape button{background:#ff6f61}.desk .tape button:hover{background:#ff8a7e}
.desk main{flex:1;position:relative;min-height:0}
.desk iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#14161c;color-scheme:normal}
.desk .wait{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;text-align:center;background:#1b100e;padding:24px;font-size:17px;font-weight:500;transition:opacity .2s}
.desk .wait[hidden]{display:none}
.desk .wait h2{margin:0;font-size:28px;font-weight:600}.desk .wait p{margin:0;max-width:34em;line-height:1.5;color:#cda68e}
.desk .wait small{color:#a07f6c;font-size:13px}.desk .wait div{display:flex;gap:10px}
.desk .bar{width:min(340px,70vw);height:10px;border-radius:5px;background:#3a241e;overflow:hidden}
.desk .bar i{display:block;height:100%;width:100%;background:#ffc15a;border-radius:5px;transform-origin:0 50%;transform:scaleX(0);transition:transform .2s}
@media (max-width:1000px){.desk header>span{display:none}}@media (max-width:700px){.desk .plays i{max-width:22vw}}@media (max-width:560px){.desk .who b{display:none}}`;

const el = (tag, set = {}, ...kids) => { const n = Object.assign(document.createElement(tag), set); n.append(...kids); return n; };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Desk {
  /**
   * @param {object} o
   * @param {() => (AudioContext|null)} [o.context]  the studio's sound clock; asked for when the first song opens at the desk
   * @param {() => (AudioNode|null)} [o.out]         where the song's sound goes in (left out: straight to the speakers)
   * @param {() => void} [o.onOpen]                  the desk takes the screen and the keys: pause the 3D picture, let go of keys
   * @param {() => void} [o.onClose]                 and gives them back: starts when the desk begins to leave, so the room is there behind it
   * @param {(state: string) => void} [o.onState]    'asleep', 'loading', 'ready' or 'broken'
   * @param {(inside: object) => void} [o.onReady]   Wavehouse stands (also after a new start): what shell.js gives
   * @param {boolean} [o.mute]                       a silent visit (tests)
   * @param {string} [o.play]                        'all' or 'me': who hears Play in a room; left out: what this person chose last (tests)
   * @param {string} [o.guest]                       false: without gear in the song (tests)
   */
  constructor(o = {}) {
    this.o = o; this.state = 'asleep'; /** Wavehouse from the inside once it stands, else null. */ this.inside = null;
    /** What the room's machines do, for the strip: { list: () => names of what plays, stop: () => void }. main.js puts it in. */ this.machines = null; this.names = '';
    this.isOpen = false; this.tries = 0; this.part = 0; this.why = { text: '', small: '' }; this.moving = null; this.waiting = null; this.build();
  }
  build() {
    if (!document.getElementById('desk-style')) document.head.append(el('style', { id: 'desk-style', textContent: STYLE }));
    this.away = el('button', { type: 'button', title: 'Back into the room. The song plays on.' }, 'Step away', el('kbd', { textContent: 'F9' })); this.away.onclick = () => this.close();
    this.note = el('span'); this.who = el('div', { className: 'who', hidden: true }, el('b', { textContent: 'Play is heard by' })); const pick = el('div'); pick.setAttribute('role', 'radiogroup'); pick.setAttribute('aria-label', 'Who hears Play');
    this.picks = [['all', 'Everyone', 'Play and Stop count for the whole room.'], ['me', 'Only me', 'You play and stop just for yourself. The song at the desk stays the same song for all, and machines in the room are still heard by everyone.']].map(([wish, textContent, title]) => { const b = el('button', { type: 'button', textContent, title }); b.wish = wish; b.setAttribute('role', 'radio'); b.onclick = () => this.inside?.alone.choose(wish); return b; }); pick.append(...this.picks); this.who.append(pick);
    this.plays = el('div', { className: 'plays', hidden: true }, el('i'), el('button', { type: 'button', textContent: 'Stop' })); this.plays.lastChild.onclick = () => { this.machines?.stop(); this.look(); };
    this.taped = el('div', { className: 'plays tape', hidden: true }, el('i'), el('button', { type: 'button', textContent: 'Stop', title: 'It records on to the end of this bar, then it is in the song.' })); this.taped.setAttribute('role', 'status');
    this.fill = el('i'); this.head = el('h2'); this.text = el('p'); this.small = el('small'); this.bar = el('div', { className: 'bar' }, this.fill);
    this.again = el('button', { type: 'button', className: 'go', textContent: 'Try again' }); this.again.onclick = () => { this.tries = 0; this.start(); };
    this.wait = el('div', { className: 'wait' }, this.head, this.text, this.bar, el('div', {}, this.again), this.small); this.wait.setAttribute('role', 'status');
    this.stage = el('main', {}, this.wait); this.el = el('section', { className: 'desk' }, el('header', {}, this.away, this.note, this.plays, this.taped, this.who), this.stage);
    this.el.setAttribute('aria-label', 'The desk'); this.el.inert = true; document.body.append(this.el);
    // Clicking the strip must not take the keys away from Wavehouse.
    this.el.querySelector('header').addEventListener('pointerup', () => { setTimeout(() => { if (this.isOpen) this.focus(); }); });
    // Keys that still land on the studio's page while the desk is open stop here: S must not walk.
    for (const kind of ['keydown', 'keyup']) addEventListener(kind, (e) => {
      if (!this.isOpen) return; if (kind === 'keydown' && e.code === 'F9') { e.preventDefault(); if (!e.repeat) this.close(); }
      e.stopImmediatePropagation(); if (kind === 'keydown' && this.state === 'ready' && !this.el.contains(e.target)) this.focus();
    }, true);
    this.tell();
  }

  /** Load Wavehouse out of sight. Safe to call at any time and more than once. @returns {Promise<object|null>} the inside, or null when it did not work */
  prepare() {
    if (this.state === 'ready') return Promise.resolve(this.inside);
    if (!this.waiting) { let ok; const p = new Promise((r) => { ok = r; }); this.waiting = { p, ok }; }
    const p = this.waiting.p; if (this.state !== 'loading') { this.tries = 0; this.start(); } return p;
  }
  start() {
    clearTimeout(this.stuck); this.drop(); this.tries++; this.part = 0; this.set('loading');
    const frame = el('iframe', { title: 'Wavehouse', allow: 'autoplay; midi; clipboard-write; fullscreen' }), mine = (f) => (...a) => { if (this.frame === frame) f(...a); };
    // The frame looks for this on the page it stands on. A desk that is started anew leaves a new one.
    window.__deskHost = {
      ...this.o.test, ...(this.o.guest === false ? { guest: false } : {}), context: () => this.o.context?.() || null, out: () => this.o.out?.() || null, stepAway: () => this.close(),
      progress: mine((v) => { this.part = v; this.tell(); }), ready: mine((inside) => this.done(inside)), failed: mine((text, small) => this.failed(text, small)),
    };
    this.frame = frame; frame.src = new URL('./shell.html' + (this.o.mute ? '?mute=1' : ''), import.meta.url).href;
    frame.onload = mine(() => { let there = false; try { there = !!frame.contentWindow.__desk; } catch { /* an error page of the browser */ } if (!there) this.failed('The desk could not be loaded.', 'desk/shell.js'); });
    this.stuck = setTimeout(mine(() => this.failed('The desk takes far too long to start.', '')), SLOW);
    this.stage.prepend(frame);
  }
  /** The strip: in a room it says who hears Play. */
  strip() {
    const a = this.inside?.alone, me = a?.on, theirs = me && a.session.playing; this.who.hidden = !a?.role; this.who.classList.toggle('me', a?.wish === 'me'); for (const b of this.picks) b.setAttribute('aria-checked', String(a?.wish === b.wish));
    this.note.textContent = !a?.role ? 'The desk. The song plays on when you step away.' : me ? (theirs ? 'Your friends are playing the song right now. Choose "Everyone" to hear it with them.' : 'Your Play is yours alone. Your friends do not hear it.') : 'When anyone presses Play, everyone hears the song.';
  }
  /** Machines in the room play on while the desk is open, and its own Stop is only for the song: the strip names them, with a Stop. */
  look() {
    this.first();
    const l = this.machines?.list() || [], names = l.join(', '); if (names === this.names) return; this.names = names; this.plays.hidden = !l.length; if (!l.length) return;
    this.plays.firstChild.textContent = 'Playing in the room: ' + (l.length > 2 ? `${l.length} machines` : l[0] === l[1] ? `${l[0]}, twice` : l.join(' and '));
    this.plays.firstChild.title = names; const b = this.plays.lastChild; b.title = `Stops ${l.length > 1 ? 'these machines' : 'this machine'} for everyone in the room: ${names}. The song is stopped with its own Stop.`; b.setAttribute('aria-label', 'Stop what plays in the room');
  }
  /** The first look at a song in this visit: blocks in the song, but the chosen clip is empty (a friend's work, a room just joined)? Then Play means the song. Asked once, as soon as the song is there. */
  first() {
    const g = this.inside?.game, u = g?.ui(); if (this.met || !this.isOpen || u?.screen !== 'work') return; this.met = true;
    const s = g.song(), p = s.patterns[u.patternId]; if (Object.keys(s.placements).length && !Object.values(p?.parts || {}).some((q) => Object.keys(q.notes || {}).length)) g.act('tabSelect', { group: 'playMode', id: 'song' });
  }
  /** A recording that goes on while somebody is at the desk. @param {{text: string, stop?: () => void}|null} t */
  tape(t) { this.taped.hidden = !t; if (!t) return; this.taped.classList.toggle('on', !!t.stop); this.taped.firstChild.textContent = this.taped.firstChild.title = t.text; const b = this.taped.lastChild; b.hidden = !t.stop; b.style.display = t.stop ? '' : 'none'; b.onclick = t.stop || null; }
  /** Something new stands in the song: the next Play here plays the song, not only the last clip. Never while somebody works here. */
  toSong() { if (!this.isOpen) this.inside?.game.act('tabSelect', { group: 'playMode', id: 'song' }); }
  drop() { const f = this.frame; this.frame = null; this.inside = null; if (!f) return; try { f.contentWindow.__desk?.end(); } catch { /* it never got that far */ } f.remove(); }
  done(inside) {
    clearTimeout(this.stuck); this.inside = inside; inside.alone = new Alone(inside, this.o.play); inside.alone.onChange = () => this.strip(); this.tries = 0; inside.show(this.isOpen); this.set('ready'); if (this.isOpen) this.focus();
    this.o.onReady?.(inside); this.waiting?.ok(inside); this.waiting = null;
  }
  failed(text, small) {
    clearTimeout(this.stuck); if (this.state !== 'loading') return;
    if (this.tries < TRIES) { const f = this.frame; setTimeout(() => { if (this.frame === f && this.state === 'loading') this.start(); }, 400 * this.tries); return; } // a new frame asks for everything afresh
    this.why = { text, small }; this.drop(); this.set('broken'); this.waiting?.ok(null); this.waiting = null;
  }
  set(state) { if (state !== this.state) { this.state = state; this.o.onState?.(state); } this.tell(); }
  tell() {
    this.strip();
    const broken = this.state === 'broken'; this.wait.hidden = this.state === 'ready'; this.bar.hidden = broken; this.again.hidden = !broken; this.fill.style.transform = `scaleX(${this.part})`;
    this.head.textContent = broken ? 'The desk did not start' : 'Getting the desk ready';
    this.text.textContent = !broken ? 'This only takes a moment.' : /did not arrive|could not be loaded|too long/.test(this.why.text) ? 'Some of its files did not come through. That is usually the internet having a hiccup. Your songs are safe.' : this.why.text + ' Your songs are safe, and the rest of the studio keeps working.';
    this.small.textContent = broken && this.why.small ? 'What went wrong: ' + this.why.small : '';
  }

  /** Sit down at the desk. @param {{x: number, y: number, w: number, h: number}} [from] where the 3D screen is on the page (pixels): the desk grows out of it */
  open(from) {
    if (this.isOpen) return; this.isOpen = true; this.from = from || null; this.el.inert = false; this.el.classList.add('on');
    if (this.state !== 'ready') this.prepare(); else this.inside.show(true);
    this.move(true); this.focus(); this.o.onOpen?.(); this.look(); clearInterval(this.watch); this.watch = setInterval(() => this.look(), 200);
  }
  /** Step away. The song plays on. */
  close() {
    if (!this.isOpen) return; this.isOpen = false; clearInterval(this.watch);
    try { this.frame?.contentWindow.blur(); } catch { /* fine */ } if (this.el.contains(document.activeElement)) document.activeElement.blur(); // Wavehouse lets go of held notes when it loses the keys
    window.focus(); this.el.inert = true; this.o.onClose?.(); this.move(false);
  }
  move(on) {
    this.moving?.cancel(); const r = this.from, W = innerWidth, H = innerHeight;
    const small = r && !calm() ? `translate(${r.x + r.w / 2 - W / 2}px,${r.y + r.h / 2 - H / 2}px) scale(${Math.max(0.05, r.w / W)},${Math.max(0.05, r.h / H)})` : calm() ? 'none' : 'scale(.94)';
    const away = { transform: small, opacity: 0, borderRadius: '18px' }, here = { transform: 'none', opacity: 1, borderRadius: '0' };
    const a = this.moving = this.el.animate(on ? [away, { opacity: 1, offset: 0.45 }, here] : [here, away], { duration: on ? QUICK : QUICK * 0.75, easing: on ? 'cubic-bezier(.2,.9,.3,1)' : 'cubic-bezier(.5,0,.9,.4)' });
    a.onfinish = () => { this.moving = null; if (!this.isOpen) { this.el.classList.remove('on'); this.inside?.show(false); } };
  }
  focus() { if (this.state === 'ready' && this.frame) { this.frame.focus({ preventScroll: true }); this.frame.contentWindow.focus(); } else this.away.focus({ preventScroll: true }); }
  /** Take the desk out of the page for good. */
  dispose() { clearTimeout(this.stuck); clearInterval(this.watch); this.drop(); this.isOpen = false; this.state = 'asleep'; this.el.remove(); }
}
