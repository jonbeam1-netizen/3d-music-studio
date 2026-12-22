// The settings panel: tabs with small drawings on the left, the settings of one tab on the right.
import { SECTIONS, KEYS, keyName } from './settings.js';
import { icon, drawing } from './icons.js';
import { lookRows } from './look.js';

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; if (tag === 'button') e.type = 'button'; return e; };
export class Panel {
  /** act: { level() 0..1, tab(id), and one function for every setting of type 'button' } */
  constructor(root, settings, act) {
    this.settings = settings; this.act = act; this.show = {}; this.root = root; this.tab = 'sound'; root.innerHTML = '';
    const tabs = el('div', 'tabs'); tabs.setAttribute('role', 'tablist'); this.body = el('div', 'body'); this.tabs = {}; root.append(tabs, this.body);
    for (const s of SECTIONS) { const b = el('button', '', icon[s.id] + '<span>' + s.name + '</span>'); b.setAttribute('role', 'tab'); b.id = 'tab-' + s.id; b.onclick = () => this.go(s.id); this.tabs[s.id] = b; tabs.append(b); }
    tabs.onkeydown = (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.code]; if (!d) return; e.preventDefault(); e.stopPropagation(); const i = (SECTIONS.findIndex((s) => s.id === this.tab) + d + SECTIONS.length) % SECTIONS.length; this.go(SECTIONS[i].id); this.tabs[SECTIONS[i].id].focus(); };
    this.notes = {}; this.version = document.getElementById('version')?.textContent || ''; this.go('sound');
  }
  get open() { return !this.root.hidden; }
  go(id) {
    this.tab = id; const s = SECTIONS.find((q) => q.id === id); this.listen = null; this.show = {}; this.bars = null; for (const k in this.tabs) { this.tabs[k].setAttribute('aria-selected', String(k === id)); this.tabs[k].tabIndex = k === id ? 0 : -1; }
    const head = el('div', 'head', `<h2>${s.name}</h2>`), b = this.body; b.setAttribute('role', 'tabpanel'); b.setAttribute('aria-labelledby', 'tab-' + id); b.replaceChildren(head);
    if (id !== 'friends' && (s.items.length || id === 'controls')) { const r = el('button', 'reset', icon.back + 'Reset this page'); r.onclick = () => { this.settings.reset(s); this.go(id); }; head.append(r); }
    if (id === 'controls') this.controls(b); else if (id === 'friends') this.act.friends(b); else if (id === 'help') this.help(b); else for (const i of s.items) b.append(this.row(i)); b.scrollTop = 0; this.act.tab?.(id);
  }
  row(i) {
    if (i.type === 'look') return lookRows(this, i);
    const S = this.settings, v = () => S.v[i.id], r = el('div', 'row ' + i.type), text = el('div', 'text', `<span id="l-${i.id}">${i.label}</span>`), small = el('small'); if (i.note !== undefined) { small.textContent = i.note; text.append(small); } r.append(text);
    const by = (e) => { e.setAttribute('aria-labelledby', 'l-' + i.id); return e; };
    if (i.type === 'slider') { const box = el('div', 'slide'), e = by(el('input')), o = el('output'); Object.assign(e, { type: 'range', min: i.min, max: i.max, step: i.step }); e.oninput = () => S.set(i.id, +e.value); e.onchange = () => e.blur(); e.ondblclick = () => S.set(i.id, i.start); e.title = 'Double click: back to the start'; box.append(e, o); r.append(box); this.show[i.id] = () => { e.value = v(); o.textContent = i.text(v()); e.style.setProperty('--k', (v() - i.min) / (i.max - i.min)); }; }
    else if (i.type === 'toggle') { const e = by(el('button', 'switch', '<i></i>')); e.setAttribute('role', 'switch'); e.onclick = () => S.set(i.id, !v()); r.append(e); text.onclick = () => e.click(); this.show[i.id] = () => e.setAttribute('aria-checked', String(v())); }
    else if (i.type === 'choice') { const box = by(el('div', 'picks')); box.setAttribute('role', 'radiogroup'); for (const [val, name] of i.of) { const e = el('button', '', name); e.setAttribute('role', 'radio'); e.onclick = () => S.set(i.id, val); e.val = val; box.append(e); } r.append(box); this.show[i.id] = () => { for (const e of box.children) e.setAttribute('aria-checked', String(e.val === v())); if (i.id in this.notes) small.textContent = this.notes[i.id]; }; }
    else if (i.type === 'cards') { const box = by(el('div', 'cards')); box.setAttribute('role', 'radiogroup'); for (const o of i.of) { const e = el('button', '', `<svg viewBox="0 0 96 50" aria-hidden="true"><defs><linearGradient id="g-${o.id}" x2="0" y2="1"><stop stop-color="${o.c[0]}"/><stop offset="1" stop-color="${o.c[1]}"/></linearGradient></defs><rect width="96" height="50" fill="url(#g-${o.id})"/><rect x="11" y="9" width="24" height="20" rx="1.500" fill="${o.moonC}" opacity=".85"/><path d="M23 9v20M11 19h24" stroke="#2a1810" stroke-width="1.600"/><path d="M68 0v11" stroke="#2a1810" stroke-width="1.600"/><path d="M58 19c0-5 4-8 10-8s10 3 10 8z" fill="#2a1810"/><path d="M58 19h20l10 31H48z" fill="#fff0c0" opacity="${0.12 + 0.36 * o.lamps}"/><rect y="42" width="96" height="8" fill="#2a1810" opacity=".55"/></svg><span>${o.name}</span>`); e.setAttribute('role', 'radio'); e.val = o.id; e.onclick = () => S.set(i.id, o.id); box.append(e); } r.append(box); this.show[i.id] = () => { for (const e of box.children) e.setAttribute('aria-checked', String(e.val === v())); }; }
    else if (i.type === 'swatches') { const box = by(el('div', 'swatches')); for (const [name, hex, seen] of i.of) { const e = el('button', hex === '#000000' ? 'none' : '', `<i></i><span>${name}</span>`); e.style.setProperty('--c', seen || hex); e.val = hex; e.onclick = () => S.set(i.id, hex); box.append(e); } let free = null; if (i.free) { const l = el('label', 'free', '<i></i><span>Your own</span>'); free = el('input'); free.type = 'color'; free.setAttribute('aria-label', 'Your own colour'); free.oninput = () => S.set(i.id, free.value); l.prepend(free); box.append(l); } r.append(box);
      this.show[i.id] = () => { let hit = false; for (const e of box.children) if (e.val) { const same = e.val.toLowerCase() === v().toLowerCase(); hit ||= same; e.setAttribute('aria-pressed', String(same)); } if (free) { free.value = v(); free.parentElement.style.setProperty('--c', hit ? 'conic-gradient(#ee6a35, #f0b32a, #8aa53a, #2fa7c4, #a67fd0, #ec8493, #ee6a35)' : v()); free.parentElement.classList.toggle('on', !hit); } }; }
    else if (i.type === 'loud') { const m = el('div', 'level', '<i></i>'); r.append(m); this.bars = m.firstChild; }
    else if (i.type === 'button') { const e = el('button', 'big', (icon[i.icon] || icon.stop) + i.label); r.replaceChildren(e, el('small', '', i.text)); e.onclick = () => this.act[i.id](); }
    this.show[i.id]?.(); return r;
  }
  controls(b) {
    b.append(el('p', 'lead', 'Click a key to change it. The arrow keys always walk too, and Esc always steps back.')); const grid = el('div', 'keys'); b.append(grid);
    for (const [id, name] of KEYS) { const r = el('div', 'row'), e = el('button', 'keycap', ''); e.setAttribute('aria-label', name); r.append(el('span', '', name), e); grid.append(r); const say = this.show['key-' + id] = () => { const wait = this.listen === id; e.textContent = wait ? 'Press a key' : keyName(this.settings.keys[id]); e.classList.toggle('wait', wait); }; e.onclick = () => { this.listen = this.listen === id ? null : id; for (const k in this.show) this.show[k](); }; say(); }
    b.append(el('h3', '', 'Mouse'), el('div', 'keys', '<div class="row"><span>Look around</span><kbd>drag</kbd></div><div class="row"><span>Zoom</span><kbd>wheel</kbd></div><div class="row"><span>Play the gear</span><kbd>click it</kbd></div><div class="row"><span>Knobs and wheels</span><kbd>drag</kbd></div>'),
      el('h3', '', 'At the gear'), el('p', 'lead', 'The letters and numbers play the gear. Which ones is written at the bottom of the screen while you stand there. <kbd>Space</kbd> starts and stops a machine, <kbd>Esc</kbd> walks away.'));
  }
  help(b) {
    const k = (id) => keyName(this.settings.keys[id]), list = [[drawing.walk([k('forward'), k('left'), k('back'), k('right')]), 'Walk', 'Your robot goes where the view looks.'], [drawing.look(), 'Look', 'Hold the left mouse button and drag. The wheel zooms.'], [drawing.play(k('use')), 'Play', `Walk up to a table with gear and press ${k('use')}, or click the gear.`], [drawing.turn(), 'Turn knobs', 'Drag a knob up or down. Rest the mouse on a control to read what it does.'], [drawing.swap(k('before'), k('next')), 'Change gear', 'Every table can hold any piece. Nothing you made gets lost.'], [drawing.desk(), 'The big desk', 'Build whole songs. F9 opens the desk from anywhere and brings you back.'], [drawing.stop(k('stop') === 'Backspace' ? 'Back' : k('stop')), 'Stop everything', `${k('stop')} stops all machines and notes at once.`]];
    const grid = el('div', 'helps'); for (const [d, t, s] of list) grid.append(el('div', 'help', `${d}<b>${t}</b><p>${s}</p>`)); b.append(grid, el('p', 'lead', 'Machines keep playing when you walk away, and they all follow one beat. So start the drums, walk to a synth and play along.'), el('p', 'version', this.version));
  }
  /** A key was pressed while the panel waits for one. True if it was used. */
  key(code) { const id = this.listen; if (!id) return false; this.listen = null; if (code !== 'Escape' && !/^Arrow|^(Control|Alt|Meta)|^F\d/.test(code)) this.settings.bind(id, code); for (const k in this.show) this.show[k](); return true; }
  refresh(id) { if (id && this.show[id]) this.show[id](); if (id === 'keys') for (const k in this.show) this.show[k](); }
  /** The small line under a setting that says how it stands now. */
  tell(note, id = 'quality') { this.notes[id] = note; this.show[id]?.(); }
  update() { if (this.open && this.bars) this.bars.style.transform = `scaleX(${Math.min(1, this.act.level()).toFixed(3)})`; }
}
