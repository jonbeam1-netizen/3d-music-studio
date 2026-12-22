// Has the big surface pictures painted by a few helper threads at once, so the page never stands still.
import { PAINTERS } from './paint.js';
const made = {};
export const painted = (name) => { const p = made[name] ??= PAINTERS[name](true); return p; };

/** step(done, all) after every picture. */
export async function paintAll({ fine = true, step = () => {} } = {}) {
  const names = Object.keys(PAINTERS), all = names.length; let next = 0, done = 0;
  const put = (name, out) => { if (!made[name]) { made[name] = out; step(++done, all); } };
  // a helper that says nothing for nine seconds is sent home; what it was painting is painted below
  const helper = () => new Promise((end) => {
    let w, slow; const stop = () => { clearTimeout(slow); w?.terminate(); end(); }; const give = () => { clearTimeout(slow); slow = setTimeout(stop, 9000); if (next < all) w.postMessage({ name: names[next++], fine }); else stop(); };
    try { w = new Worker(new URL('./painter.worker.js', import.meta.url), { type: 'module' }); } catch { end(); return; }
    w.onerror = stop; slow = setTimeout(stop, 9000); w.onmessage = ({ data }) => { if (!data.ready) put(data.name, data.out); give(); };
  });
  await Promise.all(Array.from({ length: Math.max(1, Math.min(5, (navigator.hardwareConcurrency || 4) - 1)) }, helper));
  for (const name of names) if (!made[name]) { put(name, PAINTERS[name](fine)); await new Promise((r) => setTimeout(r)); } // no helper threads here: paint in between
}
