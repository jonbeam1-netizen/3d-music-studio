// Everything on the glass: the first screen, the prompt near gear, the small help line, what is
// playing, the words next to the mouse at the gear, and the settings.
import { keyName } from './settings.js';
import { Panel } from './panel.js';
import { icon, drawing } from './icons.js';
import { FriendsPage } from './friends.js';

const text = (e, t) => { if (e.textContent !== t) e.textContent = t; };
export class UI {
  constructor(root, settings, act) {
    root.innerHTML = `
      <div id="prompt" hidden>
        <button class="play" type="button"><kbd></kbd><span></span></button>
        <div class="flip"><button type="button" aria-label="Gear before"><kbd></kbd><i>&#9664;</i></button><span></span><button type="button" aria-label="Next gear"><i>&#9654;</i><kbd></kbd></button></div>
      </div>
      <p id="hint"></p>
      <div id="playing" hidden aria-label="Playing now"><div class="list"></div><button id="stopall" type="button">${icon.stop}<span>Stop everything</span><em></em><kbd></kbd></button></div>
      <p id="fps" hidden></p>
      <div id="tip" hidden role="status"><b></b><output></output><p></p><i><u></u></i></div>
      <button id="loudness" type="button" aria-pressed="false">${icon.loudness}<span>Level</span></button>
      <button id="gearwheel" type="button" aria-expanded="false" aria-controls="panel">Settings</button>
      <section id="panel" hidden aria-label="Settings"></section>`;
    const q = (s) => root.querySelector(s); this.root = root; this.settings = settings; this.act = act;
    this.prompt = q('#prompt'); this.hintEl = q('#hint'); this.panel = q('#panel'); this.wheel = q('#gearwheel'); this.playing = q('#playing'); this.fps = q('#fps'); this.tipEl = q('#tip');
    this.set = new Panel(this.panel, settings, act); this.wheel.onclick = () => this.open(this.panel.hidden); this.loud = q('#loudness'); this.loud.onclick = () => { act.loudness(); document.activeElement?.blur(); };
    this.play = q('#prompt .play'); this.which = q('#prompt .flip span'); const [before, next] = this.flips = root.querySelectorAll('#prompt .flip button');
    this.play.onclick = () => { act.use(); this.play.blur(); }; before.onclick = () => { act.flip(-1); before.blur(); }; next.onclick = () => { act.flip(1); next.blur(); }; q('#stopall').onclick = () => { act.stopAll(); document.activeElement?.blur(); };
    this.caps = [q('#prompt .play kbd'), q('#prompt .flip button:first-child kbd'), q('#prompt .flip button:last-child kbd'), q('#stopall kbd')]; this.chips = new Map(); this.keysChanged();
  }
  keysChanged() { const k = this.settings.keys; ['use', 'before', 'next', 'stop'].forEach((id, i) => text(this.caps[i], keyName(k[id]))); this.loud.title = `Level in dB and loudness (${keyName(k.meter)})`; }
  open(v, tab) { if (v) { this.act.opened(); if (tab) this.set.go(tab); this.tip(null); } this.panel.hidden = !v; this.root.classList.toggle('settings', v); text(this.wheel, v ? 'Close' : 'Settings'); this.wheel.setAttribute('aria-expanded', String(v)); if (!v) { this.set.listen = null; if (this.root.contains(document.activeElement)) document.activeElement.blur(); } this.act.tab(v ? this.set.tab : null); }
  /** Standing at a machine: the corners of the picture make room for it. */
  atGear(v, own = false) { this.root.classList.toggle('atgear', v); this.root.classList.toggle('ownscreen', own); }
  hint(t) { text(this.hintEl, t); }
  /** A word that shows for a moment (the name of the gear that just arrived). */
  say(t) { const e = this.sayEl ??= Object.assign(document.createElement('p'), { id: 'say' }); if (!e.isConnected) this.hintEl.after(e); e.textContent = t; e.getAnimations().forEach((a) => a.cancel()); e.animate([{ opacity: 0, transform: 'translate(-50%, 8px)' }, { opacity: 1, transform: 'translate(-50%, 0)', offset: 0.12 }, { opacity: 1, transform: 'translate(-50%, 0)', offset: 0.7 }, { opacity: 0, transform: 'translate(-50%, -6px)' }], { duration: 1500, fill: 'forwards' }); }
  /** what: { play, which, taken } or null; taken: a friend plays there, so the gear stays */
  showPrompt(what, x, y) {
    if (this.prompt.hidden !== !what) this.prompt.hidden = !what; if (!what) return;
    text(this.play.lastElementChild, what.play); text(this.which, what.which); this.which.parentElement.hidden = !what.which; for (const b of this.flips) b.style.display = what.taken ? 'none' : '';
    const words = what.play + what.which; if (words !== this.words || !this.half || this.wide !== innerWidth) { this.words = words; this.wide = innerWidth; this.half = this.prompt.offsetWidth / 2; this.tall = this.prompt.offsetHeight; } // whole on the screen, below the buttons at the top
    x = Math.max(this.half + 14, Math.min(innerWidth - this.half - 14, x)); y = Math.max(this.tall + 66, Math.min(innerHeight - 64, y));
    const at = `translate(-50%,-100%) translate(${Math.round(x)}px,${Math.round(y)}px)`; if (this.at !== at) this.prompt.style.transform = this.at = at;
  }
  /** list: [{ i, place, gear }] of the spots that play by themselves */
  showPlaying(list) {
    const key = list.map((s) => s.i + s.gear).join('|'); if (key === this.playKey) return; this.playKey = key; this.playing.hidden = !list.length; const n = this.playing.querySelector('em'); text(n, String(list.length)); n.parentElement.setAttribute('aria-label', 'Stop everything'); const box = this.playing.firstElementChild; box.replaceChildren();
    for (const s of list) { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<i class="bars"><u></u><u></u><u></u></i><span><b></b><small></small></span>' + icon.close; text(b.querySelector('b'), s.place); text(b.querySelector('small'), s.gear); b.setAttribute('aria-label', `Stop ${s.gear}, ${s.place}`); b.title = 'Stop this one'; b.onclick = () => { this.act.stop(s.i); document.activeElement?.blur(); }; box.append(b); }
  }
  /** what: { label, value, tip, unit } or null; x: the mouse; top, foot: the control on the screen, which stays free */
  tip(what, x = 0, top = 0, foot = 0) {
    const e = this.tipEl; if (e.hidden !== !what) e.hidden = !what; if (!what) return; const [b, o, p, i] = e.children; text(b, what.label); text(o, what.value ?? ''); text(p, what.tip ?? ''); p.hidden = !what.tip;
    i.hidden = what.unit == null; if (what.unit != null) i.firstChild.style.transform = `scaleX(${what.unit.toFixed(3)})`;
    const w = e.offsetWidth, h = e.offsetHeight, X = Math.min(innerWidth - w - 10, Math.max(10, x - 24)), Y = Math.max(8, foot + 22 + h > innerHeight - 8 ? top - h - 12 : foot + 22); const at = `translate(${Math.round(X)}px,${Math.round(Y)}px)`; if (this.tipAt !== at) e.style.transform = this.tipAt = at;
  }
}

// ---- the first screen: name, play-test number, real progress, then three small drawings ----
export class FirstScreen {
  constructor() { this.el = document.getElementById('first'); this.bar = this.el.querySelector('.bar i'); this.line = this.el.querySelector('.line'); this.k = 0; }
  /** k: 0..1 of the work is really done */
  at(k, what) { window.__door?.seen(); this.k = Math.max(this.k, k); this.bar.style.transform = `scaleX(${this.k.toFixed(3)})`; if (what) text(this.line, what); }
  /** Shows how to play and waits for the first click or key. */
  ready(settings, go, friends) {
    const k = (id) => keyName(settings.keys[id]), e = this.el; e.classList.add('ready'); text(this.line, 'Click or press any key to walk in');
    e.querySelector('.how').innerHTML = [[drawing.walk([k('forward'), k('left'), k('back'), k('right')]), 'Walk'], [drawing.look(), 'Hold and drag to look'], [drawing.play(k('use')), 'Play the gear'], [drawing.stop('Esc'), 'Step back']].map(([d, t]) => `<div>${d}<span>${t}</span></div>`).join('');
    let page = null; const more = document.createElement('button'), leaf = document.createElement('div'); more.type = 'button'; more.className = 'with'; more.innerHTML = icon.friends + 'Play with friends'; leaf.className = 'page'; leaf.hidden = true; leaf.innerHTML = '<h2>Play with friends</h2><div></div><div class="go"><button type="button" class="big">Walk in</button><button type="button">Back</button></div>'; e.append(more, leaf);
    const turn = (on) => { leaf.hidden = !on; e.classList.toggle('paged', on); if (on && !page) page = this.page = new FriendsPage(leaf.children[1], friends, settings); }, [walk, back] = leaf.querySelectorAll('.go button'); more.onclick = () => { turn(true); more.blur(); }; back.onclick = () => turn(false); walk.onclick = () => { this.leave(); go(); };
    const enter = (v) => { if (!leaf.hidden || more.contains(v.target)) { if (v.code === 'Escape') turn(false); return; } if (v.type === 'keydown' && (v.repeat || v.ctrlKey || v.altKey || v.metaKey)) return; v.preventDefault(); v.stopPropagation(); this.leave(); go(); };
    this.off = () => { removeEventListener('keydown', enter, true); e.removeEventListener('pointerdown', enter); }; addEventListener('keydown', enter, true); e.addEventListener('pointerdown', enter);
  }
  leave() { if (this.gone) return; this.gone = true; this.off?.(); this.el.classList.add('gone'); setTimeout(() => this.el.remove(), 700); }
}
