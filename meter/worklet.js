// The meter's ear in the sound thread. It only listens: nothing it does changes the sound.
import { Loudness } from './loudness.js';

registerProcessor('loudness', class extends AudioWorkletProcessor {
  constructor() {
    super(); this.meter = new Loudness(sampleRate); this.quiet = new Float32Array(128);
    this.port.onmessage = (e) => { if (e.data === 'reset') this.meter.reset(); if (e.data === 'end') this.over = true; };
  }
  process([input]) {
    const L = input[0] || this.quiet, R = input[1] || L;
    if (this.meter.feed(L, R, L.length)) this.port.postMessage(this.meter.now);
    return !this.over;
  }
});
