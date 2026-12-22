// Recording into memory. In the sound thread: Tape copies samples into lists lent by the page and hands them back full.
// On the page: Take collects them and makes a WAV. Start and end are exact to the sample.
const SIZE = 16384; // samples for each side in one list, about a third of a second

/** One recording in the sound thread. */
class Reel {
  constructor(m, post) { this.id = m.id; this.what = m.what; this.raw = !!m.raw; this.from = m.from; this.to = m.to; this.post = post; this.spare = []; this.buf = null; this.at = 0; this.begun = -1; this.over = false; }
  add(L, R, n, frame) {
    let a = Math.max(0, this.from - frame), b = Math.min(n, this.to - frame);
    if (a < b) {
      if (this.begun < 0) this.begun = frame + a;
      while (a < b) {
        if (!this.buf) { this.buf = this.spare.pop() || new Float32Array(SIZE * 2); this.at = 0; }
        const m = Math.min(b - a, SIZE - this.at), x = this.buf, p = this.at; for (let i = 0; i < m; i++) { x[p + i] = L[a + i]; x[SIZE + p + i] = R[a + i]; }
        a += m; this.at += m; if (this.at === SIZE) this.send(false);
      }
    }
    if (frame + n >= this.to) this.send(true);
  }
  send(last) { if (last) this.over = true; const b = this.buf; this.buf = null; this.post({ type: 'tape', id: this.id, data: b, n: b ? this.at : 0, last, begun: this.begun }, b ? [b.buffer] : []); }
}
/** All recordings that run. */
export class Tape {
  constructor(post) { this.post = post; this.reels = []; this.frame = 0; }
  get on() { return this.reels.length > 0; }
  take(m) {
    if (m.type === 'record') this.reels.push(new Reel(m, this.post));
    else { const r = this.reels.find((v) => v.id === m.id); if (!r) return; if (m.type === 'lend') r.spare.push(m.data); else if (m.type === 'cut') r.to = m.to; }
  }
  spot(id, raw, L, R, n) { for (const r of this.reels) if (r.what === id && r.raw === raw) r.add(L, R, n, this.frame); }
  raw(L, R, n) { this.rawDone = true; this.spot('mix', true, L, R, n); }
  mix(L, R, outL, outR, n) { if (!this.rawDone) this.spot('mix', true, L, R, n); this.rawDone = false; this.spot('mix', false, outL, outR, n); }
  /** After each block. A spot that is gone, or silent, was not heard from: its reel gets silence. */
  next(n) { this.frame += n; for (const r of this.reels) if (!r.over && this.frame >= r.to) r.send(true); for (let i = this.reels.length - 1; i >= 0; i--) if (this.reels[i].over) this.reels.splice(i, 1); }
}

/** One recording on the page. `done` gives { left, right, sampleRate, start, wav(bits) } when it has ended. */
export class Take {
  constructor(id, sampleRate, send) { this.id = id; this.rate = sampleRate; this.send = send; this.lists = []; this.frames = 0; this.begun = -1; this.done = new Promise((ok) => { this.ok = ok; }); }
  begin() { for (let i = 0; i < 3; i++) this.lend(new Float32Array(SIZE * 2)); }
  lend(data) { this.send({ type: 'lend', id: this.id, data }, [data.buffer]); }
  get seconds() { return this.frames / this.rate; }
  /** Stop at this time on the sound clock; left out = now. */
  stop(time = 0) { this.send({ type: 'cut', id: this.id, to: Math.round(time * this.rate) }); return this.done; }
  got(m) {
    if (m.n) { this.lists.push([m.data.slice(0, m.n), m.data.slice(SIZE, SIZE + m.n)]); this.frames += m.n; if (!m.last) this.lend(m.data); }
    if (m.begun >= 0) this.begun = m.begun;
    if (m.last) { const join = (k) => { const x = new Float32Array(this.frames); let at = 0; for (const l of this.lists) { x.set(l[k], at); at += l[k].length; } return x; }, left = join(0), right = join(1), rate = this.rate; this.lists = []; this.ok({ left, right, sampleRate: rate, start: this.begun / rate, wav: (bits = 24) => wavOf(left, right, rate, bits) }); }
  }
}
/** A WAV file in memory. bits: 16, 24 or 32 (32 = numbers with a point, nothing is ever cut off). */
export function wavOf(left, right, rate, bits = 24) {
  const n = left.length, by = bits / 8, size = n * 2 * by, b = new ArrayBuffer(44 + size), v = new DataView(b), text = (at, s) => { for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i)); };
  text(0, 'RIFF'); v.setUint32(4, 36 + size, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, bits === 32 ? 3 : 1, true); v.setUint16(22, 2, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2 * by, true); v.setUint16(32, 2 * by, true); v.setUint16(34, bits, true); text(36, 'data'); v.setUint32(40, size, true);
  let at = 44; const full = 2 ** (bits - 1) - 1;
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++, at += by) {
    const x = k ? right[i] : left[i]; if (bits === 32) { v.setFloat32(at, x, true); continue; }
    const q = Math.round(Math.max(-1, Math.min(1, x)) * full); if (bits === 16) v.setInt16(at, q, true); else { v.setUint8(at, q & 255); v.setUint8(at + 1, q >> 8 & 255); v.setInt8(at + 2, q >> 16); }
  }
  return new Blob([b], { type: 'audio/wav' });
}
