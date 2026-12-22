// The engines without a message from the page: for a sound thread that must play at once, as in a song or its export.
// It costs about 650 KB of script and a few thousandths of a second. The live path fetches the .wasm files instead:
// they are a quarter smaller, come before the first click, and one that fails does not take the others with it.
import { giveEngines, haveEngine } from '../engines/engine.js';
import { PACKED } from './engine-bytes.js';

const CODE = new Uint8Array(128); [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'].forEach((c, i) => { CODE[c.charCodeAt(0)] = i; });
/** Text back to bytes. By hand, because a sound thread has no atob. */
export function unpack(text) {
  const n = text.length, out = new Uint8Array(n / 4 * 3 - (text[n - 1] === '=' ? 1 : 0) - (text[n - 2] === '=' ? 1 : 0));
  for (let i = 0, o = 0; i < n; i += 4) { const v = CODE[text.charCodeAt(i)] << 18 | CODE[text.charCodeAt(i + 1)] << 12 | (CODE[text.charCodeAt(i + 2) & 127] & 63) << 6 | CODE[text.charCodeAt(i + 3) & 127] & 63; out[o++] = v >> 16; if (o < out.length) out[o++] = v >> 8; if (o < out.length) out[o++] = v; }
  return out;
}
/** Safe to call many times; an engine that is there already is left alone. @param {string[]} [names] only these */
export function readyEngines(names = Object.keys(PACKED)) { for (const n of names) if (PACKED[n] && !haveEngine(n)) giveEngines({ [n]: unpack(PACKED[n]) }); }
