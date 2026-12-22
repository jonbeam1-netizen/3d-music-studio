// The loudness meter on the glass, in two sizes: the full panel (meter/) and a small strip for while you play.
// Which size you like is remembered, apart for walking and for standing at a machine.
import { meterPanel } from '../meter/meter.js';
import { say, verdict } from '../meter/draw.js';

const KEY = 'studio3d.loudness', FACE = { good: 'good', near: 'near', over: 'over', soft: '' };
export class Loudness {
  /** changed(on): shown or put away */
  constructor(root, meter, changed) {
    this.meter = meter; this.changed = changed; this.open = false; this.gear = false; this.size = { gear: 'small', walk: 'full' }; try { Object.assign(this.size, JSON.parse(localStorage.getItem(KEY))); } catch { /* the usual sizes */ }
    this.panel = meterPanel(meter, () => { if (this.open && !this.quiet) { this.open = false; changed(false); } });
    const small = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Make small', title: 'Only the number and the advice' }); small.onclick = () => { this.pick('small'); small.blur(); }; this.panel.el.querySelector('div').prepend(small);
    const e = this.strip = document.createElement('div'); e.id = 'loudstrip'; e.hidden = true; e.innerHTML = '<button type="button" class="more" title="Open the whole meter"><b></b><span><i></i><small></small></span></button><button type="button" class="shut" aria-label="Close">&times;</button>'; root.append(e);
    [this.number] = e.getElementsByTagName('b'); [this.advice] = e.getElementsByTagName('i'); [this.peak] = e.getElementsByTagName('small'); e.children[0].onclick = () => { this.pick('full'); document.activeElement?.blur(); }; e.children[1].onclick = () => { this.show(false); document.activeElement?.blur(); };
    meter.add(document.createElement('canvas'), null, () => { if (!e.hidden) this.write(); return false; }); // comes by ten times a second, draws no picture
  }
  get now() { return this.size[this.gear ? 'gear' : 'walk']; }
  pick(size) { this.size[this.gear ? 'gear' : 'walk'] = size; try { localStorage.setItem(KEY, JSON.stringify(this.size)); } catch { /* private window */ } this.show(true); }
  show(on) {
    this.open = on; on &&= !this.own; const full = on && this.now === 'full'; this.quiet = true; if (this.panel.open !== full) this.panel.show(full); this.quiet = false;
    this.strip.hidden = !on || full; if (!this.strip.hidden) this.write(); this.changed(this.open);
  }
  /** own: the machine has a loudness screen itself, so ours waits until you walk on */
  atGear(v, own = false) { this.gear = v; this.own = own; if (this.open) this.show(true); }
  write() {
    const { now, target } = this.meter, v = verdict(now, target), put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
    put(this.number, say(isFinite(now.integrated) ? now.integrated : now.short)); put(this.advice, v.text); put(this.peak, `LUFS, whole song. Peak ${say(now.peak)} dB`); this.strip.className = FACE[v.tone];
  }
}
