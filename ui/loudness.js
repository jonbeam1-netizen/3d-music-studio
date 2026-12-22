// The level meter on the glass, in two sizes: the full panel (meter/) and a small strip for while you play. dB big, LUFS small.
// Which size you like is remembered, apart for walking and for standing at a machine.
import { meterPanel } from '../meter/meter.js';
import { advice, level, levelBar, say, verdict, zone } from '../meter/draw.js';

const KEY = 'studio3d.loudness', FACE = { good: 'good', near: 'near', over: 'over', soft: '' };
export class Loudness {
  /** changed(on): shown or put away */
  constructor(root, meter, changed) {
    this.meter = meter; this.changed = changed; this.open = false; this.gear = false; this.size = { gear: 'small', walk: 'full' }; try { Object.assign(this.size, JSON.parse(localStorage.getItem(KEY))); } catch { /* the usual sizes */ }
    this.panel = meterPanel(meter, () => { if (this.open && !this.quiet) { this.open = false; changed(false); } });
    const small = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Make small', title: 'Only the level in dB, the red light and the advice' }); small.onclick = () => { this.pick('small'); small.blur(); }; this.panel.el.querySelector('div').prepend(small);
    const e = this.strip = document.createElement('div'); e.id = 'loudstrip'; e.hidden = true; e.innerHTML = '<button type="button" class="more" title="Open the whole meter. 0 dB is the ceiling"><b></b><em>dB</em><span><canvas width="380" height="44"></canvas><i></i><small></small></span></button><button type="button" class="red">TOO LOUD</button><button type="button" class="shut" aria-label="Close">&times;</button>'; root.append(e);
    [this.number] = e.getElementsByTagName('b'); [this.advice] = e.getElementsByTagName('i'); [this.song] = e.getElementsByTagName('small'); [this.bars] = e.getElementsByTagName('canvas'); this.red = e.children[1]; this.red.onclick = () => { this.meter.calm(); this.red.blur(); }; e.children[0].onclick = () => { this.pick('full'); document.activeElement?.blur(); }; e.children[2].onclick = () => { this.show(false); document.activeElement?.blur(); };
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
    const { now, target, peaks } = this.meter, a = advice(this.meter), v = verdict(now, target), put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
    put(this.number, level(peaks.live)); put(this.advice, a.text); put(this.song, isFinite(now.integrated) ? `whole song: ${say(now.integrated, 0)} LUFS, ${v.tone === 'good' ? v.text : v.text.split(':')[0]}` : 'whole song: \u2013 LUFS');
    const z = FACE[zone(peaks.live)] || '', on = peaks.over > 0; if (this.strip.className !== z) this.strip.className = z;
    this.red.classList.toggle('on', on); this.red.disabled = !on; this.red.title = on ? `${peaks.held ? `SAFETY had to take off ${say(peaks.over, 0)} dB` : `Went ${say(peaks.over)} dB over the ceiling`}. Click to switch the light off` : 'Lights up when the sound goes over 0 dB';
    const g = this.bars.getContext('2d'); g.clearRect(0, 0, 380, 44); levelBar(g, 0, 0, 380, 19, peaks.left, peaks.topLeft, { r: 5, well: '#00000066' }); levelBar(g, 0, 25, 380, 19, peaks.right, peaks.topRight, { r: 5, well: '#00000066' });
  }
}
