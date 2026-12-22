// Brings real sound to the scopes. Every picture the page lends a buffer to the sound thread and gets it
// back filled: no shared memory needed (so it works on GitHub Pages), no waiting, no pile-up.
import { SOURCES } from '../feed.js';

const EACH = 4096, HEAD = 16;

export class Tap {
  /** @param {import('../feed.js').Feed} feed */
  constructor(feed) { this.feed = feed; this.node = null; this.links = []; this.home = []; this.list = [null]; this.last = -1; this.take = this.take.bind(this); }

  /** Load the sound thread's part once. @param {BaseAudioContext} context */
  async open(context) {
    if (this.context === context) return; await context.audioWorklet.addModule(new URL('./worklet.js', import.meta.url)); this.close(); this.context = context;
    this.node = new AudioWorkletNode(context, 'scope-tap', { numberOfInputs: SOURCES.length, numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit' });
    this.node.port.onmessage = this.take; this.last = -1; this.feed.rate = context.sampleRate;
    this.home = [0, 1, 2].map(() => new ArrayBuffer((HEAD + EACH * SOURCES.length * 2) * 4));
  }
  /** Listen to one stereo output. id: 'all' or 'spot1'..'spot6' (feed.js). Call again to move it to another node. */
  listen(id, node, output = 0) { const i = SOURCES.indexOf(id); if (i < 0 || !this.node) return; this.unlisten(id); node.connect(this.node, output, i); this.links.push({ id, node, output, i }); }
  unlisten(id) { this.links = this.links.filter((l) => { if (l.id !== id) return true; try { l.node.disconnect(this.node, l.output, l.i); } catch { /* already gone */ } return false; }); }
  close() { if (!this.node) return; for (const l of [...this.links]) this.unlisten(l.id); this.node.port.postMessage('end'); this.node = null; }

  /** Once per picture: ask for everything new. */
  ask(want) { const b = this.home.pop(); if (!b || !this.node) return; new Float64Array(b, 0, 1)[0] = want; this.list[0] = b; this.node.port.postMessage(b, this.list); }

  take(e) {
    const b = e.data, head = new Float64Array(b, 0, 8), data = new Float32Array(b, HEAD * 4), want = head[0], start = head[1], n = head[2]; this.home.push(b);
    if (!n) return; const at = this.feed.begin(n, this.last < 0 ? 0 : start - this.last); this.last = start + n; let slot = 0;
    for (let k = 0; k < SOURCES.length; k++) if (want >> k & 1) { this.feed.put(SOURCES[k], at, data, slot * EACH, (slot + 1) * EACH, n); slot += 2; } else this.feed.silence(SOURCES[k], at, n);
  }

  /** Make a test tone heard (only after a "hear it" switch). out: the node it should go into. */
  hear(on, kind, freq, out) {
    if (on && !this.voice && this.context && out) { this.voice = new AudioWorkletNode(this.context, 'scope-voice', { numberOfInputs: 0, outputChannelCount: [2] }); this.voice.connect(out); }
    if (this.voice) this.voice.port.postMessage({ on, kind, freq });
  }
}
