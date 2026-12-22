// Starts the untouched copy of Wavehouse inside the desk's frame, with the studio's hooks put in first.
// The page around it (desk.js) leaves an object on its window, __deskHost, and hears back through it:
//   context()   the studio's AudioContext; asked for at the moment Wavehouse wants to make its own
//   out()       the sound node Wavehouse plays into, instead of straight to the speakers (left out = the speakers)
//   door        false: without door.js, the announced start of the song (tests); guest: false: without guest.js, gear in the song (tests)
//   Peer        a stand-in for the connection library, for tests
//   progress(part 0..1), ready(desk), failed(sentence, detail), stepAway(), early(window) for tests
// What it gives: window.__desk, described at `desk` below. Nothing here changes a file of Wavehouse.
const t0 = performance.now(), base = new URL('./wavehouse/', import.meta.url), at = (p) => new URL(p, base).href;
const host = (parent !== window && parent.__deskHost) || window.__deskHost || {};
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const desk = (window.__desk = {
  /** Wavehouse's own GAME.debug: act, store, sessionStore, song, sounds, room, meter, ui, defs ... */ game: null,
  /** Wavehouse's Engine object */ engine: null,
  /** the live connection objects (PeerJS), and who hears of a friend's second line: onStudio(connection) */ peers: new Set(), onStudio: null,
  /** milliseconds since the frame began */ times: {},
  /** true once door.js and guest.js are in the sound thread; else what went wrong with them */ door: false, guest: false, wrong: {},
  window, retries: [], base: base.href, drawer: 'studio3d.desk.', shown: false, show,
  /** before the frame is thrown away: nothing of it may go on sounding */
  end() { const e = desk.engine; for (const n of [e?.node, e?.master]) try { n?.disconnect(); } catch { /* not connected */ } for (const p of [...desk.peers]) try { p.destroy(); } catch { /* gone */ } },
});

// ---- a file that does not arrive is asked for again ----
const plainFetch = window.fetch.bind(window);
const mistake = (e) => e instanceof SyntaxError || e instanceof ReferenceError || (e instanceof TypeError && !/fetch|load|import/i.test(e.message)); // in the file itself: asking again does not help
async function patient(what, fn, tries = 3) {
  for (let i = 1; ; i++) try { return await fn(i); } catch (e) { if (mistake(e)) throw Object.assign(new Error('Wavehouse itself has a mistake.'), { said: `${what}: ${e.message}` }); if (i >= tries) throw Object.assign(new Error('A file did not arrive: ' + what), { file: what }); desk.retries.push(what); await sleep(250 * i * i); }
}
const short = (u) => String(u).replace(base.href, '');
window.fetch = (input, init) => {
  const url = typeof input === 'string' || input instanceof URL ? new URL(input, document.baseURI).href : '';
  if (!url.startsWith(base.href) || (init?.method && init.method !== 'GET')) return plainFetch(input, init);
  return patient(short(url), async () => { const r = await plainFetch(url, init); if (r.status >= 500 || r.status === 429) throw new Error(String(r.status)); return r; });
};
const element = (tag, set, where) => new Promise((ok, no) => { const n = Object.assign(document.createElement(tag), set); n.onload = ok; n.onerror = () => { n.remove(); no(new Error('no answer')); }; where.append(n); });

// ---- while the desk is closed it draws 4 times a second instead of 60 or more: the song plays on, the 3D room gets the time ----
const raf = window.requestAnimationFrame.bind(window), noRaf = window.cancelAnimationFrame.bind(window), later = new Map(); let count = 1e9;
window.requestAnimationFrame = (fn) => { if (desk.shown) return raf(fn); const id = ++count; later.set(id, { fn, t: setTimeout(() => { later.delete(id); fn(performance.now()); }, 250) }); return id; };
window.cancelAnimationFrame = (id) => { const l = later.get(id); if (l) { clearTimeout(l.t); later.delete(id); } else noRaf(id); };
function show(on) { desk.shown = on; if (on) for (const [id, l] of [...later]) { clearTimeout(l.t); later.delete(id); raf(l.fn); } }

/** Its own drawer: the studio and the normal Wavehouse may live at one web address and so share one storage.
    Everything the desk keeps gets a name of its own; the normal Wavehouse's songs are never read or touched. */
function ownDrawer() {
  const pre = desk.drawer, L = window.localStorage, I = window.indexedDB, D = window.IDBFactory?.prototype;
  const names = () => Object.keys(L).filter((k) => k.startsWith(pre)).map((k) => k.slice(pre.length));
  const store = { getItem: (k) => L.getItem(pre + k), setItem: (k, v) => L.setItem(pre + k, v), removeItem: (k) => L.removeItem(pre + k), key: (i) => names()[i] ?? null, clear: () => { for (const k of names()) L.removeItem(pre + k); }, get length() { return names().length; } };
  const files = I && { open: (n, v) => (v === undefined ? D.open.call(I, pre + n) : D.open.call(I, pre + n, v)), deleteDatabase: (n) => D.deleteDatabase.call(I, pre + n), cmp: (a, b) => I.cmp(a, b), databases: async () => (await I.databases()).filter((d) => d.name.startsWith(pre)).map((d) => ({ ...d, name: d.name.slice(pre.length) })) };
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true }); Object.defineProperty(window, 'indexedDB', { value: files, configurable: true });
  if (window.localStorage !== store || window.indexedDB !== files) throw new Error('This browser does not let the desk keep its songs apart from Wavehouse, so it stays closed.');
}

/** One sound clock and one way out: Wavehouse gets the studio's context when it asks for one. */
function oneClock() {
  const Own = window.AudioContext; let first = true;
  window.AudioContext = function (options) { const c = first && host.context?.(); if (!c) return new Own(options); first = false; guard(c.audioWorklet, true); return c; };
  window.AudioContext.prototype = Own.prototype; guard(AudioWorklet.prototype, false);
}
/** Files for the sound thread: asked for again when they fail, and the studio's own module goes in first. */
function guard(worklet, own) {
  if (own) delete worklet.addModule; // what an earlier frame may have left there
  const add = worklet.addModule;
  const with_ = function (url, options) {
    const extra = (name, own) => (host[name] === false ? Promise.resolve() : go(new URL(`./${name}.js`, import.meta.url).href).then(() => { if (own) desk[name] = true; }, (e) => { desk.wrong[name] = e.said || e.message; })); // each by itself: without them the desk still works
    const u = String(url), go = (x) => patient(short(x), (i) => add.call(this, i > 1 ? `${x}?again=${i}` : x, options)); // under its old name the sound thread would only remember that it failed
    return u.startsWith(base.href) && u.endsWith('/engine/worklet/processor.js') ? extra('door', own).then(() => extra('guest', own)).then(() => go(u)) : go(u);
  };
  Object.defineProperty(worklet, 'addModule', { value: with_, configurable: true, writable: true });
}
function wayOut() { // as soon as Wavehouse's sound stands it goes through the studio's volume, meter and mute
  const e = desk.engine, out = host.out?.(); if (!e?.master || !out || e.master.__studio) return; e.master.__studio = true;
  e.master.connect(out); try { e.master.disconnect(e.context.destination); } catch { /* it was not connected there */ }
}

/** The connection: a second line called "studio" on the very same connection objects, unseen by Wavehouse. Wavehouse loads
    the library itself the first time somebody hosts or joins (it halts the page for about half a second, so not before);
    we wait at the place where it puts itself down. */
function secondLine() {
  let ours;
  const wrap = (Peer) => class extends Peer {
    constructor(...a) { super(...a); desk.peers.add(this); super.on('connection', (c) => { if (c.label === 'studio') { if (desk.onStudio) desk.onStudio(c, this); else c.close(); } }); super.on('close', () => desk.peers.delete(this)); }
    on(name, fn, ctx) { return name === 'connection' ? super.on(name, (c) => { if (c.label !== 'studio') fn.call(ctx || this, c); }, ctx) : super.on(name, fn, ctx); }
    destroy() { desk.peers.delete(this); return super.destroy(); }
  };
  Object.defineProperty(window, 'Peer', { configurable: true, get: () => ours, set: (P) => { ours = typeof P === 'function' ? wrap(P) : P; } });
  if (host.Peer) window.Peer = host.Peer;
}

async function start() {
  host.early?.(window); ownDrawer(); oneClock();
  addEventListener('keydown', (e) => { if (e.code === 'F9' && host.stepAway) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) host.stepAway(); } }, true);
  // the page itself: links and body from its own index.html, so a new version's changes come along
  const answer = await window.fetch(at('index.html')); if (!answer.ok) throw Object.assign(new Error('A file did not arrive: index.html'), { file: 'index.html' });
  const doc = new DOMParser().parseFromString(await answer.text(), 'text/html');
  const scripts = [...doc.querySelectorAll('script[type=module][src]')].map((s) => s.getAttribute('src'));
  if (!scripts.length) throw new Error('Wavehouse has no start file where the studio looks for it.');
  await Promise.all([...doc.querySelectorAll('link[rel=stylesheet]')].map((l) => patient(l.getAttribute('href'), () => element('link', { rel: 'stylesheet', href: at(l.getAttribute('href')) }, document.head))));
  for (const n of [...doc.body.children]) if (n.tagName !== 'SCRIPT' && n.tagName !== 'NOSCRIPT') document.body.append(document.importNode(n, true));
  desk.times.page = performance.now() - t0; host.progress?.(0.1);
  await ahead();
  // the engine object, caught the first time any of its functions runs
  const { Engine } = await patient('engine/engine.js', () => import(at('engine/engine.js')));
  for (const k of Object.getOwnPropertyNames(Engine.prototype)) {
    const d = Object.getOwnPropertyDescriptor(Engine.prototype, k), f = d.value; if (k === 'constructor' || typeof f !== 'function') continue;
    Engine.prototype[k] = function (...a) { desk.engine ??= this; return f.apply(this, a); };
  }
  const once = Engine.prototype.startOnce;
  if (once) Engine.prototype.startOnce = async function (...a) { const r = await once.apply(this, a); wayOut(); return r; };
  secondLine();
  desk.times.hooks = performance.now() - t0; host.progress?.(0.75);
  for (const s of scripts) await patient(s, () => import(at(s)));
  for (const end = performance.now() + 20000; !window.GAME?.debug; await sleep(5)) if (performance.now() > end) throw Object.assign(new Error('Wavehouse did not get ready.'), { said: document.body.innerText.slice(0, 300) });
  desk.game = window.GAME.debug; desk.times.ready = performance.now() - t0; host.progress?.(1); host.ready?.(desk);
}

/** The program files a few at a time, so the 3D room keeps moving meanwhile. They wait, unpacked, until they are started.
    Only a head start: a list that is out of date or a file that fails here does no harm, the real start asks again. */
async function ahead() {
  const all = await plainFetch(new URL('./files.json', import.meta.url)).then((r) => r.json()).catch(() => ({})), list = all.page || []; let n = 0;
  const line = async () => { for (let p; (p = list.shift()); ) { await element('link', { rel: 'modulepreload', href: at(p) }, document.head).catch(() => desk.retries.push(p)); if (++n % 6 === 0) { host.progress?.(0.1 + 0.6 * n / (n + list.length)); await sleep(4); } } };
  await Promise.all([1, 2, 3, 4].map(line));
  // Those of the sound thread only into the browser's memory: it needs them when the first song opens, and it cannot ask again for one that failed.
  desk.sound = Promise.all((all.sound || []).map((p) => window.fetch(at(p)).then((r) => r.arrayBuffer()).catch(() => 0)));
  desk.times.ahead = performance.now() - t0; desk.files = n;
}

start().catch((e) => { console.error('The desk did not start:', e); if (host.failed) host.failed(e.message, e.said || desk.retries.at(-1) || e.file || ''); else document.body.textContent = 'The desk did not start. ' + e.message; });
