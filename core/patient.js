// Nothing may make the player wait for ever: a step of loading gets a time limit and one more try.
/** work() -> promise. Gives what it gives, or fails with a plain sentence: "<what> took too long" or "<what> did not come: ...". */
export async function patient(work, { what = 'Something', limit = 12000, tries = 2 } = {}) {
  for (let n = 1; ; n++) {
    let timer; const late = new Promise((_, no) => { timer = setTimeout(no, limit, new Error(`${what} took too long`)); });
    try { return await Promise.race([Promise.resolve().then(work), late]); }
    catch (e) { if (n >= tries) throw /took too long$/.test(e?.message) ? e : new Error(`${what} did not come: ${e?.message || e}`); }
    finally { clearTimeout(timer); }
  }
}
/** Waits for a promise, but not longer than ms; then the game goes on without it. */
export const atMost = (promise, ms) => new Promise((go) => { const t = setTimeout(go, ms); promise.then((v) => { clearTimeout(t); go(v); }, () => { clearTimeout(t); go(); }); });
