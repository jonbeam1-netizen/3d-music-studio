// The page to play with friends: a room of your own or a code from a friend, names, colours, who is here, leaving.
// The same page stands in the settings and on the first screen.
import { COLORS } from './settings.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
export class FriendsPage {
  constructor(root, friends, settings) {
    Object.assign(this, { root, friends, settings }); root.classList.add('friends'); this.key = '';
    const me = el('div', 'me'), label = el('label', '', 'Your name'), name = this.name = el('input'); name.type = 'text'; name.maxLength = 20; name.placeholder = 'Player'; name.autocomplete = 'off'; name.spellcheck = false; label.append(name); name.oninput = () => settings.set('name', name.value.trim());
    const colors = this.colors = el('div', 'dots'); colors.setAttribute('role', 'group'); colors.setAttribute('aria-label', 'Colour of your robot'); for (const [n, hex, seen] of COLORS) { const b = el('button'); b.style.setProperty('--c', seen || hex); b.title = n; b.setAttribute('aria-label', n); b.val = hex; b.onclick = () => settings.set('color', hex); colors.append(b); }
    const hear = this.hear = el('input'), live = el('label', 'hear'), words = el('span', '', 'Hear friends live'); hear.type = 'checkbox'; words.append(el('small', '', 'What they play by hand sounds here at once, over the internet with a small delay.')); live.append(hear, words); hear.onchange = () => { settings.set('hear', hear.checked); hear.blur(); };
    me.append(label, colors); this.body = el('div', 'room'); this.body.setAttribute('aria-live', 'polite'); root.append(me, live, this.body); for (const t of ['keydown', 'keyup']) root.addEventListener(t, (e) => { if (e.target.tagName === 'INPUT' && e.code !== 'Escape') e.stopPropagation(); }); this.refresh();
  }
  refresh() {
    const F = this.friends, S = this.settings.v; if (document.activeElement !== this.name) this.name.value = S.name; this.name.placeholder = F.name || 'Player'; for (const b of this.colors.children) b.setAttribute('aria-pressed', String(b.val === F.color)); this.hear.checked = S.hear;
    const people = F.people, key = JSON.stringify([F.busy, F.inRoom, F.code, F.note, people.map((p) => [p.name, p.color, p.host, p.me])]); if (key === this.key) return; this.key = key;
    if (F.busy) { const p = el('p', 'wait', 'One moment, opening the door'); this.body.replaceChildren(p); } else if (F.inRoom) this.inside(people); else this.outside();
  }
  outside() {
    const F = this.friends, make = el('div', 'way'), go = el('button', 'big', 'Make a room'); make.append(el('b', '', 'Start here'), el('p', '', 'You get a code of four letters and numbers. Tell it to up to three friends.'), go); go.onclick = () => F.enter();
    const join = el('form', 'way'), code = el('input', 'code'), on = el('button', 'big', 'Join'); on.type = 'submit'; Object.assign(code, { type: 'text', maxLength: 4, placeholder: 'CODE', autocomplete: 'off', spellcheck: false }); code.setAttribute('aria-label', 'The code of your friend\'s room'); code.oninput = () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
    const line = el('div', 'line2'); line.append(code, on); join.append(el('b', '', 'Got a code?'), el('p', '', 'Your own studio is kept and comes back when you leave.'), line); join.onsubmit = (e) => { e.preventDefault(); F.enter(code.value); };
    const ways = el('div', 'ways'); ways.append(make, join); const out = [ways, el('p', 'honest', 'In a room your friends\' sounds come into your studio, and yours into theirs. Your computers connect to each other directly. So only play with people you know.')]; if (F.note) out.unshift(el('p', 'oops', F.note)); this.body.replaceChildren(...out);
  }
  inside(people) {
    const F = this.friends, top = el('div', 'open'), code = el('strong', '', F.code), copy = el('button', '', 'Copy'); code.setAttribute('aria-label', 'Code ' + [...F.code].join(' ')); copy.onclick = async () => { try { await navigator.clipboard.writeText(F.code); copy.textContent = 'Copied'; } catch { copy.textContent = 'Select it and copy'; } setTimeout(() => { copy.textContent = 'Copy'; }, 1600); };
    const words = el('div'); words.append(el('span', '', 'The code of this room'), code); top.append(words, copy); const list = el('ul');
    for (const p of people) { const li = el('li'), dot = el('i'); dot.style.setProperty('--c', p.color); li.append(dot, el('b', '', p.name), el('small', '', [p.me ? 'you' : '', p.host ? 'made the room' : ''].filter(Boolean).join(', '))); list.append(li); }
    if (people.length < 4) list.append(el('li', 'empty', people.length === 1 ? 'Nobody else yet. Read the code to a friend.' : `Room for ${4 - people.length} more`));
    const out = el('button', 'leave', 'Leave the room'); out.onclick = () => F.leave(); this.body.replaceChildren(top, list, el('p', 'honest', 'You share the robots, the gear and its settings, the effects board, the mix and the song on the big desk. A beat you start or stop starts or stops for all. What you play by hand is heard by all, a blink later.'), out);
  }
}
