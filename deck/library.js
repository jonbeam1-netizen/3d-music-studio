// The player's own music files. They stay in this browser on this PC (IndexedDB) and are sent to nobody.
//   entry: { id, name, bytes: Blob, found: { bpm, first, key, seconds, sure } | null, fixed: { bpm, first } | null, added }
const DB = 'studio3d.deck-files-v1', STORE = 'files';
const wait = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
export class Library {
  constructor(name = DB) { this.name = name; this.files = new Map(); this.db = null; /** false: the browser keeps nothing, files are gone after closing */ this.keeps = true; this.opening = null; }
  open() { return (this.opening ||= (async () => { try { const r = indexedDB.open(this.name, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' }); this.db = await wait(r); for (const f of await wait(this.db.transaction(STORE).objectStore(STORE).getAll())) this.files.set(f.id, f); } catch { this.keeps = false; } return this; })()); }
  list() { return [...this.files.values()].sort((a, b) => a.added - b.added); }
  get(id) { return this.files.get(id); }
  async put(entry) { this.files.set(entry.id, entry); if (!this.db) return false; try { const t = this.db.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(entry); await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); return true; } catch { this.keeps = false; return false; } }
  async add(file) { await this.open(); const same = this.list().find((f) => f.name === clean(file.name) && f.bytes.size === file.size); if (same) return same; const e = { id: 'own:' + (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)), name: clean(file.name), bytes: new Blob([await file.arrayBuffer()]), found: null, fixed: null, added: Date.now() }; await this.put(e); return e; }
  /** Takes it out of the list here; the file on the PC itself is not touched. */
  async forget(id) { this.files.delete(id); if (this.db) try { await wait(this.db.transaction(STORE, 'readwrite').objectStore(STORE).delete(id)); } catch { /* it was not kept */ } }
}
const clean = (n) => String(n || 'Song').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_/g, ' ').trim().slice(0, 80) || 'Song';
