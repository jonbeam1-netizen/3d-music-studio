// "Does this Wavehouse fit the studio?" Every line says what the studio would lose. It makes a throwaway song, so it is
// for the tools (tools/desk_check.py and update_wavehouse.py), which use a throwaway browser profile. Not for the game.
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** @param {object} desk what shell.js gives  @param {AudioContext} context the studio's  @returns {Promise<{ok: boolean, name: string, why?: string, loses?: string}[]>} */
export async function selfTest(desk, context) {
  const out = [], g = desk.game, frame = desk.window; let tid = '', pid = '';
  const step = async (name, loses, fn) => {
    let t; try { const v = await Promise.race([Promise.resolve().then(fn), new Promise((_, no) => { t = setTimeout(() => no(new Error('no answer in 8 seconds')), 8000); })]); if (v === false) throw new Error('it did not do what it should'); out.push({ ok: true, name }); }
    catch (e) { out.push({ ok: false, name, why: String(e?.message || e).slice(0, 200), loses }); } finally { clearTimeout(t); }
  };
  const ask = (step_) => { if (!step_) throw new Error('refused'); return true; };
  const text = async (p) => (await frame.fetch(desk.base + p)).text();
  await step('Wavehouse starts', 'the whole desk', () => { if (!g) throw new Error('GAME.debug is not there'); for (const k of ['act', 'store', 'sessionStore', 'song', 'engine', 'sounds', 'room', 'meter', 'ui', 'defs', 'library', 'autosave']) if (!g[k]) throw new Error('GAME.debug.' + k + ' is gone'); });
  await step('its songs stay apart from the normal Wavehouse', 'the safety of saved songs', () => { const k = 'selftest'; frame.localStorage.setItem(k, '1'); const ok = localStorage.getItem(desk.drawer + k) === '1' && localStorage.getItem(k) === null; frame.localStorage.removeItem(k); return ok; });
  await step('a song opens and the sound runs', 'everything that sounds', async () => { g.act('newSong'); while (g.engine().status !== 'running') { if (g.engine().status === 'failed') throw new Error(g.engine().error); await sleep(20); } });
  await step('its sound engine can be reached', 'one clock, the song in the studio\'s meter and volume', () => !!desk.engine?.node && !!desk.engine.master && !!desk.engine.context);
  await step('it uses the studio\'s sound clock', 'exact timing between gear and song', () => desk.engine.context === context);
  await step('its sound goes through the studio', 'the studio\'s volume, mute, meter and scopes', () => desk.engine.master.__studio === true);
  await step('tempo can be read and set', 'one tempo', () => { g.store.request({ op: 'songSet', key: 'bpm', value: 111 }); return g.song().bpm === 111; });
  await step('changes are told', 'the clock and the big screen', async () => { let a = 0, b = 0; const x = g.store.subscribe(() => a++), y = g.sessionStore.subscribe(() => b++); g.store.request({ op: 'songSet', key: 'bpm', value: 112 }); g.sessionStore.request({ op: 'loopSet', on: false, startStep: 0, endStep: 16 }); x(); y(); if (!a || !b) throw new Error(!a ? 'nothing about the song' : 'nothing about play and stop'); });
  await step('an instrument can be added', 'gear in the song', () => { const had = new Set(g.song().trackOrder); g.act('trackAdd', { kind: 'synth' }); tid = g.song().trackOrder.find((t) => !had.has(t)); return !!tid; });
  await step('notes can be written into a pattern', 'recording gear', () => { pid = g.song().patternOrder[0]; for (const s of [0, 4, 8, 12]) ask(g.store.request({ op: 'noteAdd', patternId: pid, trackId: tid, note: { id: g.store.newId(), start: s * 24, length: 48, pitch: 52, vel: 0.8 } })); });
  await step('play only for me', 'the choice "Only me" at the desk', () => { const S = g.sessionStore; for (const k of ['request', 'applyRemote', 'replace', 'setForward', 'isForwarding', 'subscribe']) if (typeof S[k] !== 'function') throw new Error('sessionStore.' + k + ' is not there'); if (!('onLocalOp' in S)) throw new Error('sessionStore.onLocalOp is not there'); });
  await step('play works', 'shared play and stop', async () => { ask(g.sessionStore.request({ op: 'pick', patternId: pid, atStep: 0 })); ask(g.sessionStore.request({ op: 'play', mode: 'pattern', fromStep: 0 })); for (let i = 0; i < 100 && !g.meter()?.playing; i++) await sleep(20); return g.meter()?.playing === true; });
  await step('the bar position can be asked exactly', 'machines on the beat of the song', async () => {
    const { askWhere } = await import('./clock.js'), a = await askWhere(desk); await sleep(400); const b = await askWhere(desk); if (!a?.playing || !b?.playing) throw new Error('no answer while it plays');
    const off = Math.abs((b.step - a.step) - (b.time - a.time) * 112 / 15); if (off > 0.01) throw new Error('off by ' + off.toFixed(3) + ' steps');
  });
  await step('the song is heard and levels are told', 'lights and levels on the big screen', async () => { let p = 0; for (let i = 0; i < 60 && p < 0.01; i++) { p = Math.max(p, g.meter()?.tracks?.[tid] || 0); await sleep(30); } if (p < 0.01) throw new Error('level only ' + p.toFixed(5)); });
  await step('stop works', 'shared play and stop', async () => { g.sessionStore.request({ op: 'stop' }); for (let i = 0; i < 100 && g.meter()?.playing; i++) await sleep(20); return g.meter()?.playing === false; });
  await step('the song can be exported', 'WAV files from the desk', async () => { ask(g.store.request({ op: 'placeAdd', placement: { id: g.store.newId(), patternId: pid, lane: 0, startStep: 0, lengthSteps: 16 } })); const b = await desk.engine.renderWav(g.defs(), g.song(), { tailSeconds: 0 }), v = new Int16Array(await b.slice(44, 44 + 400000).arrayBuffer()); let p = 0; for (const x of v) p = Math.max(p, Math.abs(x)); if (p < 300) throw new Error('the file is silent'); });
  await step('songs are kept', 'saving songs', async () => { await g.autosave.flush(); for (let i = 0; i < 100; i++) { if ((await g.library.list()).length) return true; await sleep(30); } throw new Error('nothing in the song list'); });
  await step('the connection carries the studio\'s own line', 'friends in the studio', async () => {
    if (!(await text('net/protocol.js')).includes("'wavehouse-'")) throw new Error('the address of a code changed');
    const t = await import(desk.base + 'net/transport.js'); // in this window the library would not be ours, so the frame's own copy is asked
    if (typeof t.loadPeerJs !== 'function') throw new Error('it loads its connection library another way'); const P = await frame.eval(`import(${JSON.stringify(desk.base + 'net/transport.js')}).then((m) => m.loadPeerJs())`); if (P !== frame.Peer || !/onStudio/.test(P.toString())) throw new Error('it no longer uses the connection we hold');
  });
  await step('gear can still become an instrument of the song', 'gear in the song (build step 6)', async () => { const { SamplerTrack } = await import(desk.base + 'engine/dsp/sampler.js'); for (const k of ['load', 'noteOn', 'noteOff', 'allOff', 'activeCount', 'render']) if (typeof SamplerTrack?.prototype[k] !== 'function') throw new Error('SamplerTrack.' + k + ' is gone'); });
  await step('F9 is free for "Step away"', 'leaving the desk with a key', async () => { const f = JSON.parse(await text('data/keymap.json')).shortcuts.find((s) => s.code === 'F9'); if (f) throw new Error('Wavehouse uses F9 for ' + f.action); });
  return out;
}
/** The failed lines in plain words, '' when all is well. */
export const words = (list) => list.filter((r) => !r.ok).map((r) => `BROKEN: ${r.name} (${r.why}). Lost: ${r.loses}.`).join('\n');
