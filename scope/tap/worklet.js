// The scopes' ear in the sound thread. It has no output: it only listens, so it cannot change or
// delay the sound. It answers when the page asks (once per picture) by filling the buffer the page
// lent it and handing it straight back, so nothing piles up in a hidden tab.
import { PICTURES, Tone } from '../tones.js';

const RING = 8192, MASK = RING - 1, HEAD = 16; // the buffer starts with 8 doubles: wanted, start, count, rate

registerProcessor('scope-tap', class extends AudioWorkletProcessor {
  constructor(o) {
    super(); this.n = o.numberOfInputs; this.ring = Array.from({ length: this.n * 2 }, () => new Float32Array(RING));
    this.at = 0; this.sent = 0; this.list = [null]; this.over = false; this.lent = [];
    this.port.onmessage = (e) => { if (e.data === 'end') this.over = true; else this.lent.push(e.data); };
  }
  give() {
    const buf = this.lent.shift(); if (!buf) return;
    const head = new Float64Array(buf, 0, 8), data = new Float32Array(buf, HEAD * 4), each = data.length / (this.n * 2) | 0, want = head[0];
    let n = this.at - this.sent; if (n > each) n = each; // the oldest are dropped if the page was away
    const start = this.at - n; let slot = 0;
    for (let k = 0; k < this.n; k++) if (want >> k & 1) for (let c = 0; c < 2; c++) {
      const r = this.ring[k * 2 + c], a = start & MASK, first = Math.min(n, RING - a), to = slot++ * each;
      data.set(r.subarray(a, a + first), to); if (first < n) data.set(r.subarray(0, n - first), to + first);
    }
    head[1] = start; head[2] = n; head[3] = sampleRate; this.sent = this.at;
    this.list[0] = buf; this.port.postMessage(buf, this.list);
  }
  process(inputs) {
    const a = this.at & MASK;
    for (let k = 0; k < this.n; k++) { const i = inputs[k], L = this.ring[k * 2], R = this.ring[k * 2 + 1]; if (i.length) { L.set(i[0], a); R.set(i[1] || i[0], a); } else { L.fill(0, a, a + 128); R.fill(0, a, a + 128); } }
    this.at += 128; if (this.lent.length) this.give();
    return !this.over;
  }
});

// The test tone, only made when somebody switched "hear it" on.
registerProcessor('scope-voice', class extends AudioWorkletProcessor {
  constructor() { super(); this.tone = new Tone(sampleRate); this.to = 0; this.now = 0; this.freq = 220; this.soft = 1; this.a = this.b = 0; this.port.onmessage = (e) => { const m = e.data; if (m === 'end') { this.to = 0; this.over = true; return; } this.tone.kind = m.kind; this.freq = m.freq; this.to = m.on ? 0.22 : 0; if (this.now === 0) this.tone.freq = m.freq; }; }
  process(_, [[L, R]]) {
    const n = L.length, r = R || L; if (this.now < 1e-5 && this.to === 0) { this.now = 0; return !this.over; }
    this.tone.freq += (this.freq - this.tone.freq) * 0.15; this.tone.level = 1; this.tone.render(L, r, 0, n);
    const soft = PICTURES.includes(this.tone.kind) ? 0.28 : 1; // the corners of a picture would buzz
    for (let i = 0; i < n; i++) { this.now += (this.to - this.now) * 0.0015; this.soft += (soft - this.soft) * 0.001; this.a += (L[i] - this.a) * this.soft; this.b += (r[i] - this.b) * this.soft; L[i] = this.a * this.now; if (r !== L) r[i] = this.b * this.now; }
    return true;
  }
});
