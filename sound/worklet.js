// The sound thread: plays every piece of gear in the room through the live desk. The page talks to it by messages
// (GearSound.js). All the work is in live/player.js. Output 0 is the whole mix, 1 and up are the spots by themselves,
// then what stands beside them (live/places.js).
// Which machines there are: kinds.js.
import { Player } from './live/player.js';

registerProcessor('gear', class extends AudioWorkletProcessor {
  constructor(o) { super(); this.player = new Player(sampleRate, (m, list) => this.port.postMessage(m, list), o.processorOptions?.spots ?? 6); this.port.onmessage = (e) => { if (e.data.type === 'load') { this.asked = e.data.on; this.busy = this.done = 0; } else this.player.take(e.data); }; this.asked = false; this.busy = 0; this.done = 0; }
  process(inputs, outputs) {
    const n = outputs[0][0].length; if (!this.asked) { this.player.process(outputs, n, currentFrame); return true; }
    // How much of the time there is gets used. This thread's only clock counts whole thousandths of a second; over a second's worth of blocks that evens out.
    const t = Date.now(); this.player.process(outputs, n, currentFrame); this.busy += Date.now() - t;
    if ((this.done += n) >= sampleRate) { this.port.postMessage({ type: 'load', value: this.busy / (this.done / sampleRate * 1000) }); this.busy = this.done = 0; } return true;
  }
});
