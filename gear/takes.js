// The drawer for a player's own recordings (pad sampler). They are far too big for what is saved with a
// spot, so the spot only remembers their names (`own`), and the sound itself lies here, in the browser's
// database 'studio3d.takes' on this computer. A friend who gets such a name and does not have the
// recording can ask for it later: get(name) on one side, keep([take]) on the other.
const NAME = 'studio3d.takes', SPOTS = 'studio3d.spots';
export const LIMIT = 48e6; // bytes, about eight minutes in all
const here = new Map(), users = new Set(); let room = null, queue = Promise.resolve();

/** A take: { id, x: Float32Array (one channel), rate, name } */
export function make(x, rate, name) { const t = { id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), x, rate, name }; here.set(t.id, t); return t; }
export const isId = (id) => typeof id === 'string' && /^t[a-z0-9]{6,30}$/.test(id);
/** Whoever has recordings in use says so here: a function that gives their names. They are never swept out. */
export const inUse = (names) => users.add(names);

const asked = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const ended = (t) => new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error || new Error('stopped')); });
function open() {
  return room ||= new Promise((ok, no) => {
    const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => { r.result.createObjectStore('sound', { keyPath: 'id' }); r.result.createObjectStore('list', { keyPath: 'id' }); };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); room = null; }; r.result.onclose = () => { room = null; }; ok(r.result); }; r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked'));
  }).catch((e) => { room = null; throw e; });
}
const small = (x) => { const y = new Int16Array(x.length); for (let i = 0; i < y.length; i++) y[i] = Math.round(Math.max(-1, Math.min(1, x[i])) * 32767); return y; }, large = (y) => { const x = new Float32Array(y.length); for (let i = 0; i < x.length; i++) x[i] = y[i] / 32767; return x; };

/** What nobody uses any more, oldest first. Without a readable list of spots nothing counts as unused. */
function unused(list) {
  let text = null; try { text = localStorage.getItem(SPOTS); } catch { /* private window */ } if (!text) return [];
  const live = new Set(); for (const f of users) for (const id of f()) live.add(id); return list.filter((t) => !live.has(t.id) && !text.includes(t.id) && Date.now() - t.at > 60e3).sort((a, b) => a.at - b.at);
}
async function write(takes) {
  const db = await open(), list = await asked(db.transaction('list').objectStore('list').getAll()), had = new Set(list.map((t) => t.id)), rows = takes.filter((t) => !had.has(t.id)).map((t) => ({ id: t.id, name: t.name, rate: t.rate, x: small(t.x) }));
  let sum = list.reduce((a, t) => a + t.bytes, 0) + rows.reduce((a, t) => a + t.x.byteLength, 0); const out = [];
  if (sum > LIMIT) for (const t of unused(list)) { out.push(t.id); sum -= t.bytes; if (sum <= LIMIT) break; } if (sum > LIMIT) return 'full'; // only old ones that no spot knows any more make room
  const w = db.transaction(['sound', 'list'], 'readwrite'), done = ended(w), sound = w.objectStore('sound'), names = w.objectStore('list'); for (const id of out) { sound.delete(id); names.delete(id); } for (const r of rows) { sound.put(r); names.put({ id: r.id, bytes: r.x.byteLength, at: Date.now() }); } await done; return 'kept';
}
/** Puts takes into the drawer, all or none. @returns {Promise<'kept'|'full'|'closed'>} closed: this window has no drawer (a private one) */
export function keep(takes) { const job = queue.then(() => write(takes)).catch((e) => (e?.name === 'QuotaExceededError' ? 'full' : 'closed')); queue = job; return job; }
/** @returns {Promise<object|null>} the take, or null when it is not on this computer */
export async function get(id) {
  if (here.has(id)) return here.get(id); if (!isId(id)) return null;
  try { const r = await asked((await open()).transaction('sound').objectStore('sound').get(id)); if (!r || !(r.x instanceof Int16Array) || !(r.rate > 0)) return null; const t = here.get(id) || { id, name: String(r.name).slice(0, 12), rate: r.rate, x: large(r.x) }; here.set(id, t); return t; } catch { return null; }
}
/** Keep a friend's recording in memory, also when the drawer is full */
export const hold = (t) => { here.set(t.id, t); return t; };
/** The one in memory, at once, or null */
export const now = (id) => here.get(id) || null;
/** The same sound at another speed of the sound card (another loudspeaker since it was recorded) */
export function at(t, rate) {
  if (!rate || rate === t.rate) return t.x; const n = Math.max(1, Math.floor(t.x.length * rate / t.rate)), y = new Float32Array(n), by = t.rate / rate; for (let i = 0; i < n; i++) { const p = i * by, a = Math.floor(p), f = p - a; y[i] = t.x[a] * (1 - f) + (t.x[a + 1] ?? 0) * f; } return y;
}
/** @returns {Promise<{ bytes, count }>} how full it is */
export async function filled() { try { const l = await asked((await open()).transaction('list').objectStore('list').getAll()); return { bytes: l.reduce((a, t) => a + t.bytes, 0), count: l.length }; } catch { return { bytes: 0, count: 0 }; } }
