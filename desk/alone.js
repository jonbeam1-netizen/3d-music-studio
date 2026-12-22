// Play at the desk: for everyone in the room, or only for me.
// Wavehouse has one "what plays now" for the whole room. While somebody plays only for himself there are two on his PC:
//   mine     what his desk plays; Play, Stop, loop and the place in the song stay here and go to nobody
//   theirs   what the room plays; kept up to date all the same, because the room compares it and gives it to newcomers
// Wavehouse's part for the room (net/room.js) is always given theirs, everything else mine. No file of Wavehouse is changed.
// The beat of the machines meanwhile: desk/together.js.
import { loopOf } from './clock.js';
import { applySession, resolveSessionOp, createSession } from './wavehouse/song/session.js';

const DRAWER = 'studio3d.play', copy = (x) => JSON.parse(JSON.stringify(x));
/** What this person chose last: 'all' or 'me'. */
export function chosen() { try { return localStorage.getItem(DRAWER) === 'me' ? 'me' : 'all'; } catch { return 'all'; } }
function keep(v) { try { localStorage.setItem(DRAWER, v); } catch { /* then only until the page is closed */ } }

export class Alone {
  /** @param {object} desk what shell.js gives  @param {string} [wish] tests: 'me' or 'all', and nothing is remembered */
  constructor(desk, wish) {
    this.desk = desk; this.wish = wish ?? chosen(); this.keeps = wish === undefined; /** true while this PC plays for itself */ this.on = false; this.theirs = null; this.ears = new Set(); /** tells the strip at the desk */ this.onChange = null; this.said = '';
    /** the clock's Together, which knows where the room is */ this.beat = null; const S = this.S = desk.game.sessionStore, me = this, real = Object.getOwnPropertyDescriptor(S, 'session').get; this.mine = () => real.call(S);
    const { request, applyRemote, replace, setForward } = S; this.forward = S.isForwarding(); this.real = { replace, setForward, applyRemote };
    Object.defineProperty(S, 'session', { configurable: true, enumerable: true, get() { return me.on && askedByRoom() ? me.theirs : real.call(S); } });
    S.request = (op) => { if (!me.on) return request.call(S, op); const send = S.onLocalOp; S.onLocalOp = null; setForward.call(S, false); try { return request.call(S, op); } finally { S.onLocalOp = send; me.tell(); } };
    S.applyRemote = (op, meta) => { if (!me.on) return applyRemote.call(S, op, meta); if (!applySession(me.theirs, op)) return false; if (op.op === 'play' || op.op === 'seek') me.at = { step: me.theirs.fromStep, ms: performance.now() }; me.feed(copy(resolveSessionOp(me.theirs, op))); return true; };
    S.replace = (next, meta) => {
      if (!me.on && me.wish === 'me' && me.role === 'guest') { me.real.replace.call(S, createSession(), {}); me.begin(); } // somebody who plays only for himself comes into a room: nothing starts for him
      if (!me.on) return replace.call(S, next, meta); const fresh = !(meta?.position >= 0) && me.mine().playing; me.theirs = next; me.at = { step: meta?.position || 0, ms: performance.now() }; if (fresh && !next.playing) applyRemote.call(S, { op: 'stop' }, { local: true }); /* another song was opened for all */ me.feed(null);
    };
    S.setForward = (on) => { me.forward = on; if (!me.on) setForward.call(S, on); };
    S.subscribe((op) => { if (!me.on) for (const f of me.ears) f(op); me.tell(); });
    this.timer = desk.window.setInterval(() => this.look(), 150); this.look();
  }
  /** 'host', 'guest' or '' as Wavehouse says; only a room that is open counts. */
  get role() { const s = this.desk.game.room()?.status(); return s?.role === 'host' && (this.on || s.phase === 'open') ? 'host' : s?.role === 'guest' ? 'guest' : ''; }
  /** What the room plays, also while I am in it as everybody else. */
  get session() { return this.on ? this.theirs : this.mine(); }
  /** Hears every change of what the room plays. */
  listen(fn) { this.ears.add(fn); return () => this.ears.delete(fn); }
  feed(op) { for (const f of this.ears) f(op); this.tell(); }
  tell() { const s = this.role + this.on + this.wish + !!this.session.playing; if (s !== this.said) { this.said = s; this.onChange?.(this); } }

  /** The choice at the desk. */
  choose(wish) { if (wish !== 'me' && wish !== 'all') return; this.wish = wish; if (this.keeps) keep(wish); this.look(); this.tell(); }
  look() { const role = this.role, came = role && !this.was; this.was = role; if (role && this.wish === 'me' && !this.on) this.begin(came); else if (this.on && (!role || this.wish === 'all')) this.end(!!role); this.tell(); }
  /** came: the room has just been opened, so nothing plays in it yet */
  begin(came) {
    if (this.on) return; const mine = this.mine(); this.theirs = copy(mine); if (came) applySession(this.theirs, { op: 'stop' }); const g = this.desk.game; this.at = { step: g.meter()?.step || 0, ms: performance.now() }; this.on = true; this.real.setForward.call(this.S, false);
    if (mine.playing) mine.by = this.desk.game.room()?.status().me || ''; // it plays on without a gap, and from now on it is mine
  }
  /** Back to the others: what they play is what I hear. */
  end(room) {
    const theirs = this.theirs, song = this.desk.game.song(), w = theirs.playing ? this.beat?.place() : null, [a, b] = loopOf(theirs, song); let old = this.at.step + (performance.now() - this.at.ms) * song.bpm / 15000; if (b > a && old >= b) old = a + (old - a) % (b - a); // without the room's beat: reckoned by the page's clock
    this.on = false; this.theirs = null; this.real.setForward.call(this.S, room && this.forward);
    if (room) this.real.replace.call(this.S, theirs, theirs.playing ? { position: Math.max(0, w ?? old) } : {}); // outside a room my own play simply goes on
  }
}
/** Is it net/room.js that wants to know? Only it may see the room's session while I play for myself. */
function askedByRoom() { const was = Error.stackTraceLimit; Error.stackTraceLimit = 3; const s = new Error().stack || ''; Error.stackTraceLimit = was; const lines = s.split('\n').filter((l) => /[/:]\d+/.test(l) && !l.includes('/desk/alone.js')); return !!lines[0]?.includes('/net/room.js'); }
