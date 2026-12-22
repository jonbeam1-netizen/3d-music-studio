// The red drum set in the amp den as a station of the studio (the shape is told in stations/stations.js): walk up, E, the robot
// goes around it, sits down and plays. One at a time; friends see and hear every hit. Sound: sound/gear/ROOM-GEAR.md.
import * as T from '../lib/three.module.min.js';
import { clamp } from '../core/util.js';
import { Shared, pick } from '../tables/shared.js';
import { TableNet } from '../tables/net.js';
import { Voice, hasEngine } from '../tables/voice.js';
import { DRUM_PIECES, ROOM_GEAR } from '../sound/gear/roomGear.js';
import { bringDrums, drumHit, drumOf } from '../sound/gear/drumPlay.js';
import { FOOT, IDS, KEYS, SPOT, STAND, STOOL, top } from './plan.js';
import { Kit } from './kit.js';
import { Player } from './player.js';

const SOUNDS = ROOM_GEAR.drumSet.sounds, NAMES = Object.fromEntries(DRUM_PIECES.map((d) => [d.id, d.name])), ID = 'drumSet';
const WHERE = { snare: 0.16, smallTom: 0.22, bigTom: 0.22, floorTom: 0.20, hat: 0.80, crash: 0.90, ride: 0.55, kick: 0 }, TURN = { hat: 0.10, crash: -0.25, ride: 0.35 }; // where the keys hit, and from which side
const WAIT = 0.24, FAST = 11.5, LATE = 0.09; // seconds a key is held until it rolls; hits a second of a roll, about; a friend's hits all come this much later, so his rhythm stays even
/** Another machine until the engine is there: { its own note } */
const STAND_IN = { kind: 'punchyDrums', note: (n) => { const o = drumOf(n); return !o || o.how === 'grab' ? null : { 43: 45, 26: 46, 44: 42, 53: 51, 59: 51, 40: 38, 22: 42 }[n] ?? n; } };
const TIPS = { kick: 'Space', snare: 'D and H. Full in the middle, thinner towards the rim', smallTom: 'F', bigTom: 'J', floorTom: 'K', hat: 'S. Hold A: open', crash: 'E', ride: 'I. The bell is in the middle', foot: 'Hold it (or A): the plates open. Let go: they shut' };
const num = (v, a, b) => (Number.isFinite(v) ? clamp(v, a, b) : a);

/** robot: my own robot, to lead it around the drums; friends(): the game's Friends (friends/friends.js); clock: for the speed of rolls */
export function drumStation({ scene, room, clock, robot, friends = null }) {
  const holder = new T.Group(); holder.position.set(SPOT.x, room.groundY(SPOT.x, SPOT.z), SPOT.z); holder.rotation.y = SPOT.rot; scene.add(holder); const kit = new Kit(room.materials), player = new Player(kit); holder.add(kit.group); holder.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(kit.group), V = new T.Vector3(), P = new T.Vector3(), inv = new T.Matrix4(), local = new T.Ray(), at = (x, z) => { V.set(x, 0, z); return holder.localToWorld(V); }, mineAt = (x, z) => { P.set(x, 0, z); return holder.worldToLocal(P); };
  let voice = null, sound = null, net = null, used = null, mine = null, own = null, last = 0, ready = 'far', both = 0, footDown = false, seed = 1, playedBy = null, stool = null, way = null, playedFrom = 1;
  const held = new Map(), rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; let mouse = { on: null, down: false, trail: [], in: false };
  const state = new Shared({ sound: pick(0, SOUNDS.length) }, { events: { hit: (d) => (Array.isArray(d) && IDS[d[0]] ? [d[0], num(d[1], 0.02, 1), num(d[2], 0, 1), num(d[3], -3.2, 3.2), num(d[4], 0, 1)] : undefined), foot: (d) => (d === 0 || d === 1 ? d : undefined), still: () => 1 } });
  const seated = () => used === places[0] && !!robot.pose;

  // ---- sound ----
  const params = () => SOUNDS[state.get('sound')].params;
  function bring() { if (!sound || !hasEngine(ID)) { if (sound) ready = 'yes'; return; } ready = 'coming'; const p = params(); bringDrums(sound, ID, p).then((ok) => { if (p === params()) ready = ok ? 'yes' : 'simple'; }); }
  state.onChange = (f) => { if (f.includes('sound') && voice) { for (const [k, v] of Object.entries(params())) voice.param(k, v); if (ready !== 'far') bring(); } me.changed?.(); };
  // ---- hits: mine at once, a friend's all equally late ----
  const later = (s, fn) => (s > 0.004 ? setTimeout(fn, s * 1000) : fn());
  state.onEvent = (name, d, w, ago) => {
    const wait = w === state.me ? 0 : Math.max(0, LATE - ago), when = wait && sound ? sound.now + wait : 0, heard = voice && ago < 1.5; if (ago > 1.5 && name === 'hit') return;
    if (name === 'still') { if (heard) for (const id of ['hat', 'crash', 'ride']) { const h = drumHit(id, { how: 'grab', strength: 1 }); voice.noteOn(h.note, h.vel, when, 0); } later(wait, () => kit.still()); return; }
    if (name === 'foot') { if (heard) { voice.param('pedal', 1 - d, when); if (!d) { const h = drumHit('hat', { how: 'foot', strength: 0.55 }); voice.noteOn(h.note, h.vel, when, h.slide); } } later(wait, () => { kit.open = d; kit.lit.foot = 1; kit.wake = 1; }); return; }
    const [i, s, where, a, open] = d, id = IDS[i], h = drumHit(id, { strength: s, where, pedal: 1 - open }); if (heard) voice.noteOn(h.note, h.vel, when, h.slide); later(wait, () => player.hit(id, s, where, a));
  };
  const strike = (id, s, where = WHERE[id], a = TURN[id] || 0) => state.fire('hit', [IDS.indexOf(id), Math.round(clamp(s, 0.02, 1) * 1000) / 1000, Math.round(where * 100) / 100, Math.round(a * 100) / 100, footDown ? 1 : 0]);
  const foot = (down) => { if (down === footDown) return; footDown = down; state.fire('foot', down ? 1 : 0); };
  /** One hit of a key or a roll: never twice the same. */
  const beat = (id, s, n = 0) => strike(id, s + (rnd() - 0.5) * 0.10 + (n % 2 ? -0.05 : 0), clamp(WHERE[id] + (id === 'kick' ? 0 : (rnd() - 0.5) * 0.14), 0, 1), (TURN[id] || 0) + (rnd() - 0.5) * 0.5);
  const step = () => { const b = 60 / (clock?.bpm || 110); let best = 0.09; for (const n of [3, 4, 6, 8, 12]) if (Math.abs(n / b - FAST) < Math.abs(1 / best - FAST)) best = b / n; return best; };
  function press(key, id, s, spot = null) { if (id === 'kick') kit.held = true; held.set(key, { id, n: 0, next: WAIT, spot, s }); if (spot) strike(id, s, spot.where, spot.a); else beat(id, s); }
  function roll(dt) { // the first hit as it was played, then even ones that swell a little
    for (const h of held.values()) { if (h.id === 'kick' || h.id === 'foot') continue; h.next -= dt; while (h.next <= 0) { h.next += step() * (0.965 + 0.07 * rnd()); h.n++; const s = clamp(h.s * (0.62 + 0.24 * Math.min(1, h.n / 16)), 0.2, 0.85); if (h.spot) strike(h.id, s * (0.94 + 0.12 * rnd()), clamp(h.spot.where + (rnd() - 0.5) * 0.10, 0, 1), h.spot.a + (rnd() - 0.5) * 0.2); else beat(h.id, s, h.n); } }
  }
  const letGo = () => { held.clear(); kit.held = false; mouse.down = false; foot(false); };
  const flip = (d) => { state.set({ sound: (state.get('sound') + d + SOUNDS.length) % SOUNDS.length }); };

  // ---- the mouse ----
  const speed = () => { const t = performance.now(); mouse.trail = mouse.trail.filter((q) => t - q[0] < 90); return mouse.trail.reduce((s, q) => s + q[1], 0) / 0.09; }; // points of the picture a second
  const hard = (q) => clamp((0.46 + 0.50 * clamp(speed() / 1900, 0, 1)) * (q.id === 'kick' || q.id === 'foot' ? 1.15 : 1 - 0.30 * q.where ** 2 * (['hat', 'crash', 'ride'].includes(q.id) ? 0 : 1)), 0.1, 1);
  function pointer(type, ray, e) {
    if (type === 'wheel') return; if (type === 'out' || type === 'cancel' || type === 'up') { if (type !== 'up') { mouse.in = false; mouse.on = null; } if (mouse.down) { mouse.down = false; if (held.get('mouse')?.id === 'foot') foot(false); held.delete('mouse'); kit.held = [...held.values()].some((h) => h.id === 'kick'); } return; }
    if (e.dx || e.dy) mouse.trail.push([performance.now(), Math.hypot(e.dx, e.dy)]); holder.updateWorldMatrix(true, false); inv.copy(holder.matrixWorld).invert(); const q = ray && kit.under(local.copy(ray).applyMatrix4(inv)), was = mouse.on?.id; mouse.on = q; mouse.in = true; if (!seated()) return;
    if (type === 'down') mouse.down = true; else if (!(type === 'move' && mouse.down && q && q.id !== was && q.id !== held.get('mouse')?.id)) { const h = held.get('mouse'); if (h && q?.id === h.id) h.spot = q; return; } // held and drawn over the drums: each one is hit on the way
    if (held.get('mouse')?.id === 'foot') foot(false); held.delete('mouse'); if (!q) return; if (q.id === 'foot') { foot(true); held.set('mouse', { id: 'foot' }); return; } press('mouse', q.id, hard(q), q);
  }

  // ---- the places: the stool, and the way around the drums to it ----
  const camera = { eye: [0, 2.25, -1.14], look: [0, 0.62, -0.075], fov: 53 }, info = { id: ID, name: ROOM_GEAR.drumSet.name, short: 'DRUM SET' }, controls = [];
  const loading = () => ready === 'coming' || ready === 'far', ask = () => (net?.taken.size ? '' : 'Play the drums' + (ready === 'coming' ? ' (their sound is loading)' : ''));
  const hint = () => (loading() ? 'The sound of the drums is loading, simple drums play until then. ' : '') + `The keys are on the drums, Space: bass drum. Hold a key: roll. Hold A: open hi-hat. Mouse: faster is louder. Q and R: ${SOUNDS[state.get('sound')].name}. Esc: leave`;
  const face = (stand, next) => ({
    info, name: 'drum set', tall: 1.25, group: kit.group, panel: kit.group, controls, by: {}, sound: null, camera, stand, get hint() { return hint(); }, repeats: [],
    get hands() { return next ? null : own; }, running: false, wall: { get walk() { if (!next) return null; const p = at(stand.x, stand.z); return Math.hypot(p.x - robot.x, p.z - robot.z) < 0.42 ? places[next()] : null; } },
    key(code, down) {
      if (code === 'KeyQ' || code === 'KeyR' || code === 'BracketLeft' || code === 'BracketRight') { if (down) flip(code === 'KeyQ' || code === 'BracketLeft' ? -1 : 1); return ID; }
      if (code === FOOT) { foot(down && seated()); return ID; } const id = KEYS[code]; if (!id) return null;
      if (!down) { held.delete(code); if (id === 'kick') kit.held = [...held.values()].some((h) => h.id === 'kick'); return ID; } if (seated() && !held.has(code)) press(code, id, id === 'kick' ? 0.74 : 0.70); return ID;
    },
    press() {}, release() {}, turn() {}, text: () => null, letGo, stop: () => me.stop(), pointer, clear: () => 0.62,
    words: () => (mouse.on ? { label: mouse.on.id === 'foot' ? 'PEDAL OF THE HI-HAT' : NAMES[mouse.on.id], tip: TIPS[mouse.on.id] } : null),
    sight: () => ({ see: SEE.map((p) => holder.localToWorld(new T.Vector3(...p))), mouse: mouse.in && mouse.on && mouse.on.id !== 'foot' ? holder.localToWorld(new T.Vector3(...top(mouse.on.id).p)) : null }),
  });
  const SEE = ['snare', 'smallTom', 'bigTom', 'floorTom', 'hat', 'crash', 'ride'].map((id) => top(id).p);
  // 0 the stool; 1, 2 beside the drums, left and right of who sits there; 3, 4 in front
  const WAY = [[...STAND, 0], [0.90, -0.74, -Math.PI / 2, () => 0], [-0.98, -0.72, Math.PI / 2, () => 0], [1.14, 0.42, Math.PI, () => 1], [-1.14, 0.42, Math.PI, () => 2]];
  const zone = (x, z) => { const p = mineAt(x, z), side = p.x > 0 ? 1 : 2; return Math.abs(p.x) < 0.75 && p.z < -0.35 || p.z < -0.75 ? 0 : p.z < 0.30 && Math.abs(p.x) > 0.75 ? side : side + 2; };
  const places = WAY.map(([x, z, heading, next], i) => ({ id: ID + (i + 1), holder, place: { x: at(0, 0).x, z: at(0, 0).z, rot: SPOT.rot, name: 'Amp den' }, gear: face({ x, z, heading }, next), fixed: true, own: true, get ask() { return ask(); }, box, s: i,
    near: (x, z) => { if (net?.taken.size || zone(x, z) !== i) return Infinity; const p = mineAt(x, z); return Math.hypot(Math.max(0, Math.abs(p.x) - 0.75), Math.max(0, Math.abs(p.z + 0.15) - 0.50)) / 0.85; } }));

  /** Behind the drums is a corner without a way ahead, so after getting up the robot walks back out by itself; from beside the drums on any key takes over. */
  function out() { const s = mineAt(robot.x, robot.z).x < -0.25 || playedFrom === 2 ? 2 : 1; way = [s, s + 2].map((i) => { const [x, z] = WAY[i], v = at(x, z); return { x: v.x, z: v.z, heading: SPOT.rot + (i > 2 ? 0 : s === 1 ? 0.6 : -0.6) }; }); robot.goal = way[0]; }
  function goOut() {
    if (robot.goal !== way[0]) { way = null; return; } const d = Math.hypot(way[0].x - robot.x, way[0].z - robot.z); if (d < 0.42 && way.length > 1) { way.shift(); robot.goal = way[0]; } else if (way.length < 2 && (d < 0.30 || robot.move.k > 0) || way[0].t > 3) { robot.goal = way = null; }
  }

  // ---- all of it ----
  const world = (p) => { const v = holder.localToWorld(V.set(...p)); return [v.x, v.y, v.z]; }, face2 = (f) => ({ p: world(f.p), pitch: f.pitch, yaw: f.yaw + SPOT.rot });
  const me = {
    id: ID, name: 'the drum set', places, state, kit, player, holder, get net() { return net; }, get ready() { return ready; }, data: () => mine || state.data(), load: (d) => state.load(d),
    solids(S) { // the ways in from both sides stay open; the stool only stands in the way of somebody who walks by
      const p = (x, z, r, h) => { const q = at(x, z); S.post(q.x, q.z, r, 0, h, { cam: false }); }, q = at(0, 0.03); S.box(q.x, q.z, 0.66, 0.54, SPOT.rot, 0, 0.85, { cam: false }); p(0.61, -0.12, 0.15, 0.85); p(0.50, 0.20, 0.20, 1.2); p(-0.66, 0.08, 0.20, 1.1); p(-0.52, -0.28, 0.20, 0.6); p(0.29, -0.33, 0.13, 0.65); p(0, STOOL.z - 0.02, 0.12, 0.5); stool = S.list[S.list.length - 1];
    },
    enterRoom({ id, now, host }) { if (!host && !mine) mine = state.data(); state.enter({ id, now, bring: host }); },
    leaveRoom() { state.enter({ id: 'me', now: () => performance.now(), bring: true }); state.onSend = null; if (mine) { const d = mine; mine = null; state.load(d); } kit.open = 0; }, move() {},
    listen(s) { sound = s; voice = new Voice(s, ID, { ...params() }, STAND_IN); if (ready !== 'far') bring(); }, quality() {},
    stop() { letGo(); if (used || !net?.taken.size) state.fire('still', 1); },
    update(dt, now, away) {
      last = performance.now(); net?.update(dt, now); if (now !== used) { if (!now) { letGo(); if (used === places[0] && !robot.goal) out(); } else { way = null; if (now.s) playedFrom = now.s > 2 ? now.s - 2 : now.s; } used = now; } if (way) goOut(); if (away < 6.5 && ready === 'far' && sound) bring(); roll(dt);
      if (stool) { const p = mineAt(robot.x, robot.z); const by = Math.hypot(p.x, p.z - STOOL.z); if (now || by < 0.42) stool.walk = false; else if (by > 0.55) stool.walk = true; }
      const friend = net?.taken.size ? [...net.taken][0] : null, sits = now === places[0] || friend?.[0] === 0; both = friend && now && friend[1] < state.me ? both + dt : 0; if (both > 0.5) { both = 0; friends()?.game.leave(); } // two came in the same moment: the later name gets up again
      if (playedBy !== (friend?.[1] ?? null)) { playedBy = friend?.[1] ?? null; if (!playedBy) kit.open = footDown ? 1 : 0; }
      if (sits || player.quiet < 1) { const h = player.update(dt), s = player.seat(); own = sits ? { ...h, seat: { p: world(s.p), lean: s.lean, turn: s.turn, L: face2(s.L), R: face2(s.R) } } : null; } else own = null;
      kit.update(dt, now === places[0], !!now || away < 14);
    },
  };
  if (friends) net = new TableNet({ kind: ID, friends, me, places });
  setInterval(() => { const t = performance.now(), dt = (t - last) / 1000; if (dt < 0.25) return; last = t; net?.update(dt, used); state.update(Math.min(dt, 1.1)); }, 90); // nothing is drawn (the big desk lies over it): friends play on
  const update = me.update; me.update = (dt, now, away) => { state.update(dt); update(dt, now, away); }; return me;
}
