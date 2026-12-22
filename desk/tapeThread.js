// In the sound thread: writes down what comes in, from one sample to another, and hands it over in pieces.
const SIZE = 8192;
registerProcessor('studio-tape', class extends AudioWorkletProcessor {
  constructor({ processorOptions: o }) { super(); this.from = o.from; this.to = o.to; this.buf = null; this.at = 0; this.over = false; this.port.onmessage = ({ data }) => { if (data.to !== undefined) this.to = Math.max(this.from, data.to); }; }
  send(last) { const b = this.buf; this.buf = null; this.port.postMessage({ data: b, n: b ? this.at : 0, last }, b ? [b.buffer] : []); if (last) this.over = true; }
  process([input]) {
    if (this.over) return false; const n = 128, L = input[0], R = input[1] || L; let a = Math.max(0, this.from - currentFrame); const b = Math.min(n, this.to - currentFrame);
    for (; a < b; a++) { if (!this.buf) { this.buf = new Float32Array(SIZE * 2); this.at = 0; } this.buf[this.at] = L ? L[a] : 0; this.buf[SIZE + this.at] = R ? R[a] : 0; if (++this.at === SIZE) this.send(false); }
    if (currentFrame + n >= this.to) { this.send(true); return false; } return true;
  }
});
