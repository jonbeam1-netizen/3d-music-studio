// Remembers one thing between visits: call changed() as often as you like, it writes at most twice a second.
export function keepsake(key, data) {
  let timer = null, last = '';
  const k = {
    read() { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
    changed() { timer ??= setTimeout(k.save, 500); },
    save() { clearTimeout(timer); timer = null; try { const s = JSON.stringify(data()); if (s !== last) localStorage.setItem(key, last = s); } catch { /* private window: just not remembered */ } },
  };
  addEventListener('pagehide', () => { if (timer) k.save(); }); return k;
}
