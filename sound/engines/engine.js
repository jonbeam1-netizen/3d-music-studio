// How the .wasm engines get to work, and what all instruments built on them share.
//
// On the page:       const bytes = await fetchEngines();            // {name: ArrayBuffer}
//                    node.port.postMessage({ type: 'engines', bytes });
// In the worklet:    giveEngines(bytes);  then  new BoomyKit(id, sampleRate)  as with all other gear.
// Without a worklet: await loadEngines()  does both, for rendering faster than real time.
// Every instrument gets its own copy of its engine, so two of the same kind never disturb each other.
import { defaultsOf } from '../dsp/mono.js';

export const ENGINE_FILES = Object.freeze(['drums', 'acid', 'ladder', 'fm', 'calc', 'strings', 'finish', 'chord']);
const modules = new Map();

/** Fetches the files. Page only: a worklet cannot fetch. */
export async function fetchEngines(names = ENGINE_FILES) {
  const got = await Promise.all(names.map(async (n) => {
    const r = await fetch(new URL(n + '.wasm', import.meta.url));
    if (!r.ok) throw new Error(`Sound engine ${n} is missing (${r.status})`);
    return [n, await r.arrayBuffer()];
  }));
  return Object.fromEntries(got);
}
/** Gets the engines ready, at once. For the worklet. */
export function giveEngines(bytes) { for (const n of Object.keys(bytes)) if (!modules.has(n)) modules.set(n, new WebAssembly.Module(bytes[n])); }
/** Fetch and get ready, on the page. */
export async function loadEngines(names = ENGINE_FILES) {
  const bytes = await fetchEngines(names.filter((n) => !modules.has(n)));
  await Promise.all(Object.keys(bytes).map(async (n) => modules.set(n, await WebAssembly.compile(bytes[n]))));
}
export const haveEngine = (name) => modules.has(name);

/** One running copy of an engine: its functions, and its two sound buffers of 128 samples. */
export function startEngine(name, sampleRate) {
  const module = modules.get(name);
  if (!module) throw new Error(`Sound engine ${name} is not loaded yet`);
  // The engines ask nothing of the outside world; what the C library mentions gets an empty answer.
  const imports = {};
  for (const i of WebAssembly.Module.imports(module)) (imports[i.module] ||= {})[i.name] = () => { throw new Error(`Sound engine ${name} stopped (${i.name})`); };
  const x = new WebAssembly.Instance(module, imports).exports;
  if (x._initialize) x._initialize();
  x.init(sampleRate);
  // All memory is asked for in init and the memory never grows after it, so these two views stay good.
  return { x, L: new Float32Array(x.memory.buffer, x.left(), 128), R: new Float32Array(x.memory.buffer, x.right(), 128) };
}

/**
 * The outside of an instrument, the same as for the gear in sound/gear. Inside, each kind has:
 *   push(now)            hand the knobs to the engine    begin(pitch, vel, pan, rel, slide, semis)
 *   end(pitch)           a key is let go                 hush()  silence at once
 *   sounding()           how many notes still sound
 */
export class EngineGear {
  /** @param {number} step knobs glide in steps of this many samples @param {number} gain evens out the kinds */
  constructor(id, sampleRate, knobs, file, step = 128, gain = 1) {
    this.id = id; this.sr = sampleRate; this.knobs = knobs; this.step = step; this.gain = gain; this.problems = 0;
    this.byId = new Map(knobs.map((k) => [k.id, k]));
    this.params = defaultsOf(knobs); this.now = { ...this.params };
    this.names = knobs.map((k) => k.id); this.steps = knobs.map((k) => !!k.steps);
    this.glide = 1 - Math.exp(-step / (0.008 * sampleRate));
    this.moving = 0; this.loud = 0; this.left = 0;
    const e = startEngine(file, sampleRate); this.x = e.x; this.L = e.L; this.R = e.R;
  }

  /** Jump all knobs to where they are set. */
  snap() { for (const id of this.names) this.now[id] = this.params[id]; this.moving = 0; this.loud = this.loudness(); this.push(this.now); }
  load(track, snap) {
    if (track && track.params) for (const k of Object.keys(track.params)) this.setParam(k, track.params[k]);
    if (snap) this.snap();
  }
  setParam(id, value) {
    const k = this.byId.get(id);
    if (!k || !Number.isFinite(value)) return;
    const v = Math.max(k.min, Math.min(k.max, value));
    this.params[id] = k.steps ? Math.round(v) : v;
    this.moving = Math.ceil(0.08 * this.sr / this.step);
  }
  loudness() { const v = this.now.volume; return v * v * this.gain; }

  noteOn(pitch, vel, pan, rel, slide, semis) {
    if (!Number.isFinite(pitch)) return;
    if (this.sounding() === 0 && this.moving > 0) this.snap(); // knobs turned in the silence are already there
    this.begin(pitch, Number.isFinite(vel) ? Math.max(0, Math.min(1, vel)) : 0.8, Math.max(-1, Math.min(1, pan || 0)), rel > 0 ? Math.min(100, rel) : 1, slide > 0 ? slide : 0, Number.isFinite(semis) ? semis : 0);
  }
  /** LIGHT, for engines that have a cheaper way inside; it counts from the next note after a silence. */
  setLight(on) { if (this.x.light) this.x.light(on ? 1 : 0); }
  noteOff(pitch) { this.end(pitch); }
  allOff() { this.hush(); this.left = 0; }
  activeCount() { return this.sounding(); }

  /** Hook: runs before every step. `moved` = a knob is on its way. */
  tick(moved) { if (moved) this.push(this.now); }

  /** Adds `n` samples to both channels from place `at`. @returns {number} notes still sounding */
  render(outL, outR, n, at) {
    const { x, L, R, step } = this;
    let done = 0;
    while (done < n) {
      if (this.left === 0) {
        const moved = this.moving > 0;
        if (moved) {
          this.moving--;
          const now = this.now, set = this.params, g = this.moving ? this.glide : 1;
          for (let i = 0; i < this.names.length; i++) { const k = this.names[i]; if (this.steps[i]) now[k] = set[k]; else now[k] += (set[k] - now[k]) * g; }
        }
        this.tick(moved);
        this.left = step;
      }
      const m = this.left < n - done ? this.left : n - done, o = at + done;
      x.render(m);
      const goal = this.loudness(); let loud = this.loud; const by = (goal - loud) / this.left;
      for (let i = 0; i < m; i++) {
        loud += by;
        let a = L[i] * loud, b = R[i] * loud;
        if (!(a > -8 && a < 8 && b > -8 && b < 8)) { a = b = 0; this.problems++; }
        outL[o + i] += a; outR[o + i] += b;
      }
      this.loud = loud;
      this.left -= m; done += m;
    }
    return this.sounding();
  }
}
