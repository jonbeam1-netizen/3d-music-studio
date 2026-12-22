// Every setting of the studio in one list: what it is called, what it may be, and what it starts as.
// The panel (ui/panel.js) is built from this list; main.js makes each one do its work.
import { MOODS, NEONS } from '../world/mood.js';

// name, the paint (strong, because the warm lamps take a lot of the blue away), and how it looks in the room
export const COLORS = [['Turquoise', '#32b4fb', '#2ca0be'], ['Tomato', '#ff8050', '#ee6a35'], ['Marigold', '#ffc428', '#f0b32a'], ['Lilac', '#b596ff', '#a67fd0'], ['Cream', '#fff4e2', '#efdfc0'], ['Moss', '#93bd45', '#8aa53a'], ['Night blue', '#2f7cff', '#3468cf'], ['Rose', '#ff9cc4', '#ec8493']];
const OLD = { '#27b1c9': 0, '#d8442f': 1, '#eda22a': 2, '#8f79d6': 3, '#ece0c6': 4, '#6f8f3d': 5, '#2f4f9e': 6, '#e27a96': 7 }; // the first palette, seen in warm light

const pc = (v) => Math.round(v * 100) + ' %', on = (id, label, start, note) => ({ id, type: 'toggle', label, start, note }), bar = (id, label, min, max, step, start, text, note) => ({ id, type: 'slider', label, min, max, step, start, text, note });
export const SECTIONS = [
  { id: 'sound', name: 'Sound', items: [
    bar('volume', 'Volume', 0, 1, 0.01, 0.8, pc), on('muted', 'Mute everything', false),
    { id: 'level', type: 'loud', label: 'Coming out now' },
    { id: 'sound', type: 'choice', label: 'Sound quality', start: 'auto', of: [['auto', 'Auto'], ['light', 'Light'], ['full', 'Full']], note: '' },
    { id: 'other', type: 'choice', label: 'Sound from the other floor', start: 'off', of: [['off', 'Off'], ['quiet', 'Quiet'], ['full', 'Full']], note: 'Studio and basement. Quiet: as if through the ceiling. Only changes what you hear yourself' },
    on('away', 'Keep playing in the background', true, 'When you look at another tab or window'),
    { id: 'loudness', type: 'button', icon: 'loudness', label: 'Level meter', text: 'How loud it is right now in dB, a red light when it is too loud, and whether the song fits streaming, clubs or TV' },
    { id: 'stopAll', type: 'button', label: 'Stop everything', text: 'Stops all machines and notes' }] },
  { id: 'picture', name: 'Picture', items: [
    { id: 'quality', type: 'choice', label: 'Quality', start: 'auto', of: [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], note: '' },
    bar('sharp', 'Sharpness', 0.5, 1.5, 0.05, 1, pc, 'Lower is faster'), bar('bright', 'Brightness', 0.7, 1.4, 0.01, 1, pc), bar('warm', 'Warmth', -1, 1, 0.05, 0, (v) => (v > 0.02 ? 'warmer' : v < -0.02 ? 'cooler' : 'normal')), bar('glow', 'Glow of lights', 0, 2, 0.05, 1, pc),
    bar('detail', 'Small things far away', 0.4, 2, 0.1, 1, (v) => (v < 0.8 ? 'fewer' : v > 1.25 ? 'more' : 'normal')),
    on('corner', 'Soft shade in corners', true, 'Not used on Low'), on('walkers', 'Robot shadow', true),
    { id: 'limit', type: 'choice', label: 'Most pictures a second', start: 0, of: [[30, '30'], [60, '60'], [120, '120'], [0, 'No limit']] }, on('fps', 'Show pictures a second', false)] },
  { id: 'camera', name: 'Camera', items: [
    bar('mouse', 'Mouse speed', 0.3, 2.5, 0.05, 1, pc), on('flip', 'Swap up and down', false, 'Drag down to look up'), bar('wheel', 'Zoom speed', 0.3, 2.5, 0.05, 1, pc), bar('fov', 'Width of view', 36, 64, 1, 46, (v) => v + '\u00b0'),
    { id: 'pace', type: 'choice', label: 'Moving in at the gear', start: 1, of: [[1.5, 'Calm'], [1, 'Normal'], [0.6, 'Quick']] }, on('swing', 'Follow round behind the robot', true, 'Off: the view turns only with the mouse')] },
  { id: 'robot', name: 'Robot', items: [{ id: 'color', type: 'swatches', label: 'Colour', start: COLORS[0][1], of: COLORS, free: true }, { id: 'look', type: 'look', label: 'Head and hair', start: '' }] }, // look: robot/look.js
  { id: 'friends', name: 'Friends', items: [{ id: 'name', type: 'text', label: 'Your name', start: '', max: 20 }, on('hear', 'Hear friends live', true, 'What friends play by hand sounds in your studio at once')] },
  { id: 'room', name: 'Room', items: [
    { id: 'mood', type: 'cards', label: 'Light', start: 'evening', of: MOODS }, on('lamps', 'Lamps', true), on('strings', 'String lights', true),
    { id: 'neon', type: 'swatches', label: 'Neon sign in the amp den', start: NEONS[0][1], of: NEONS }, on('dust', 'Dust in the light', true), on('signs', 'Notes over playing gear', true)] },
  { id: 'controls', name: 'Controls', items: [] },
  { id: 'help', name: 'Help', items: [] },
];
export const KEYS = [['forward', 'Walk forward', 'KeyW'], ['left', 'Walk left', 'KeyA'], ['back', 'Walk back', 'KeyS'], ['right', 'Walk right', 'KeyD'], ['use', 'Play the gear', 'KeyF'], ['before', 'Gear before', 'KeyQ'], ['next', 'Next gear', 'KeyE'], ['dance', 'Dance the robot', 'KeyG'], ['stop', 'Stop everything', 'Backspace'], ['meter', 'Loudness meter', 'KeyM'], ['settings', 'Settings', 'KeyO']];
const NAMES = { BracketLeft: '[', BracketRight: ']', Backspace: 'Backspace', Space: 'Space', Minus: '-', Equal: '=', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Backquote: '`', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', Delete: 'Delete', Enter: 'Enter', Tab: 'Tab' };
export const keyName = (code) => NAMES[code] || code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');

const KEY = 'studio3d.settings', ITEMS = SECTIONS.flatMap((s) => s.items).filter((i) => 'start' in i), HEX = /^#[0-9a-f]{6}$/i;
const good = (i, v) => i.type === 'toggle' ? typeof v === 'boolean' : i.type === 'look' ? typeof v === 'string' && /^[a-z]{0,24}$/.test(v) : i.type === 'text' ? typeof v === 'string' && v.length <= i.max : i.type === 'slider' ? Number.isFinite(v) && v >= i.min && v <= i.max : i.type === 'choice' ? i.of.some((o) => o[0] === v) : i.type === 'cards' ? i.of.some((o) => o.id === v) : HEX.test(v || '');
export class Settings {
  constructor() {
    this.v = {}; this.keys = {}; let k = {}; const read = (n) => { try { return JSON.parse(localStorage.getItem(n)) || {}; } catch { return {}; } };
    k = read(KEY); const old = read('studio3d.sound'); let color; try { color = localStorage.getItem('studio3d.robotColor'); } catch { /* private window */ } // from the first version
    const first = { volume: old.volume, muted: old.muted, color: OLD[color?.toLowerCase()] !== undefined ? COLORS[OLD[color.toLowerCase()]][1] : color };
    for (const i of ITEMS) { const v = k.v?.[i.id] ?? first[i.id]; this.v[i.id] = good(i, v) ? v : i.start; }
    for (const [id, , start] of KEYS) this.keys[id] = typeof k.keys?.[id] === 'string' ? k.keys[id] : start;
    if (k.keys && !k.near) for (const [id, was, now] of [['use', 'KeyE', 'KeyF'], ['before', 'BracketLeft', 'KeyQ'], ['next', 'BracketRight', 'KeyE']]) if (this.keys[id] === was && !Object.values(this.keys).includes(now)) this.keys[id] = now; // up to play test 0.009: E to use, [ and ] to change, far from the walking hand
    this.kept = k.kept || null; /** the colour was really chosen, also when it is the first one */ this.picked = !!k.picked; this.on = () => {};
  }
  save() { clearTimeout(this.timer); this.timer = setTimeout(() => this.now(), 250); }
  now() { clearTimeout(this.timer); try { localStorage.setItem(KEY, JSON.stringify({ v: this.v, keys: this.keys, kept: this.kept, picked: this.picked, near: true })); } catch { /* private window: just not remembered */ } }
  /** Has the player chosen a colour or a name? If not, a room with friends lends one (friends/friends.js). */
  chose(id) { return id === 'color' ? this.picked || this.v.color !== COLORS[0][1] : !!this.v[id]; }
  set(id, v) { const now = id === 'color' && !this.picked; if (now) this.picked = true; if (this.v[id] === v && !now) return; this.v[id] = v; this.save(); this.on(id); }
  /** Gives a key a new job; if another job had it, the two change places. */
  bind(id, code) { const other = Object.keys(this.keys).find((k) => k !== id && this.keys[k] === code); if (other) this.keys[other] = this.keys[id]; this.keys[id] = code; this.save(); this.on('keys'); }
  reset(section) { if (section.id === 'controls') { for (const [id, , start] of KEYS) this.keys[id] = start; this.save(); this.on('keys'); } for (const i of section.items) if ('start' in i) this.set(i.id, i.start); if (section.id === 'robot') { this.picked = false; this.save(); } }
}
