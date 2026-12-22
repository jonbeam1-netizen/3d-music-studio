// The pool table as a station of the studio (the shape is told in stations/stations.js). Up to four play at it, all at once:
// no turns, no score; whoever wants to shoots as soon as the balls lie still.
//   aiming     the cue ball goes where the mouse points; near the left and right edge of the picture the view turns along
//   shooting   hold the button, pull back, let go; pushed back to the start = no shot
//   V from above, R rack again, B how loud the balls are
// Everything is reckoned from the middle of the table on the floor: x across, z along, y up.
import * as T from '../lib/three.module.min.js';
import { clamp, damp, smooth, wrapAngle } from '../core/util.js';
import { TableNet } from '../tables/net.js';
import { AimLine } from './line.js';
import { LIGHTS, TOP } from './body.js';
import { GEO, PoolGame } from './game.js';
import { IDLE, PULL, aimHands, besides, cueFor, dirOf, rise, restCue, restHands, standFor, way } from './cue.js';
import { LEVELS, PoolSound } from './sound.js';
import { MAX, R, sightLine } from './rules.js';
import { PoolTable } from './table.js';

const HAND_PX = 180, CURVE = 1.7, LEAST = 0.03, LOW = 0.015, STROKE = 90; // his numbers: pull for full power, its curve, smallest pull that shoots, softest shot; ms the cue needs to the ball
const SEE = 9, FAR = 4, HX = GEO.outerHalfW, HZ = GEO.outerHalfL;
export const info = { id: 'pool', name: 'Pool table', short: 'Knock balls around, alone or with friends' };
/** The lamp's lights for a table standing at x, z on a floor of height y: the list room.below.lights wants. */
export const lightsAt = (at, y) => LIGHTS.map(([p, to, ...rest]) => [[p[0] + at.x, p[1] + y, p[2] + at.z], [to[0] + at.x, to[1] + y, to[2] + at.z], ...rest]);
const swing = (from, to, k) => from + wrapAngle(to - from) * k, mixed = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

/** at: { x, z } the middle; y: the floor there; ceiling: metres over that floor, beam: the lowest beam; parent: the group it stands in (world coordinates); robot: mine; friends(): the game's Friends */
export function poolStation({ parent, room, robot, friends = null, at, y = 0, ceiling = 2.46, beam = 2.29, id = 'pool', where = 'the pool table' }) {
  const floor = y, holder = new T.Group(); holder.position.set(at.x, floor, at.z); holder.name = 'pool'; parent.add(holder);
  const table = new PoolTable({ materials: room.materials, ceiling }), game = new PoolGame(), sound = new PoolSound(), { state } = game, line = new AimLine(table.top); holder.add(table.group); holder.updateMatrixWorld(true);
  const place = (r) => ({ x: r.x - at.x, z: r.z - at.z }), crew = () => (net?.in ? net.crew : null), here = () => Math.abs(room.groundY(robot.x, robot.z) - floor) < 1; // on this floor?
  let net = null, used = null, mine = null, last = 0, level = 1, drawn = -1, swap = null;

  // ---- me ----
  const me = { a: Math.PI, view: Math.PI, p: 0, down: null, spin: 0, above: false, fine: false, arrows: new Set(), walk: false, bends: false, stand: { x: HX + 0.36, z: 0, heading: 0 }, goal: null, rest: 0, up: false }, mouse = { x: 0, y: 0, ray: null, in: false };
  const cue = () => game.cue, ready = () => !!used && game.still, backOf = (pull) => IDLE + PULL * pull, local = new T.Ray(), inv = new T.Matrix4();
  /** The stroke that is going on: { by, a, ball, ms (0 = the tip is at the ball), full } or null */
  function stroke() { const p = state.get('play'); if (!p?.s) return null; const ms = state.now() - p.t; return ms < 650 ? { by: game.by, a: Math.atan2(p.s[0], p.s[1]), ball: { x: p.b[0][0], z: p.b[0][1] }, ms, full: Math.pow(p.s[2] / MAX, 1 / CURVE) } : null; }
  /** Turn my shot towards the place under the mouse. */
  function point() {
    const { ray } = mouse; if (!ray || !ready() || me.down) return; const c = cue(), [vx, vz] = dirOf(me.view), dy = ray.direction.y, t = dy < -1e-4 ? Math.min((TOP - ray.origin.y) / dy, 40) : 40, x = ray.origin.x + ray.direction.x * t - c.x, z = ray.origin.z + ray.direction.z * t - c.z;
    if (me.above) { if (Math.hypot(x, z) > R * 1.5) me.a = Math.atan2(x, z); return; }
    const ahead = x * vx + z * vz, side = (x * vz - z * vx) * (ahead > FAR ? FAR / ahead : 1); me.a = me.view + Math.atan2(clamp(side, -FAR, FAR), clamp(ahead, 0.45, FAR));
  }
  function pointer(type, ray, e) {
    mouse.in = type !== 'out'; mouse.x = e.x ?? mouse.x; mouse.y = e.y ?? mouse.y; if (ray) mouse.ray = local.copy(ray).applyMatrix4(inv.copy(holder.matrixWorld).invert());
    if (type === 'down') { if (!me.fine) point(); if (ready()) me.down = { py: 0, max: clamp((1 + mouse.y) / 2 * innerHeight - 14, 70, HAND_PX) }; } // near the lower edge a shorter pull is enough
    else if (type === 'move' && me.down) { me.down.py = clamp(me.down.py + (e.dy || 0), 0, me.down.max); me.p = me.down.py / me.down.max; }
    else if (type === 'up' && me.down) { const p = me.p; me.down = null; me.p = 0; if (p >= LEAST && ready()) { const [x, z] = dirOf(me.a); game.shoot(x, z, MAX * Math.max(LOW, Math.pow(p, CURVE)), STROKE); } }
    else if (type === 'cancel') { me.down = null; me.p = 0; }
    else if (type === 'hover' && (e.dx || e.dy || !me.fine)) { if (e.fine) { me.fine = true; me.a -= (e.dx || 0) * 0.00033; } else { me.fine = false; point(); } } // Shift: a seventh as fast
  }
  function key(code, down) {
    if (code === 'ArrowLeft' || code === 'ArrowRight') { if (down) me.arrows.add(code); else me.arrows.delete(code); return down ? id : null; } if (!down) return null;
    if (code === 'KeyV') me.above = !me.above; else if (code === 'KeyR') { letGo(); game.rack(); } else if (code === 'KeyB') { sound.level = (sound.level + 1) % LEVELS.length; friends?.()?.game?.say(`Ball sounds: ${LEVELS[sound.level][0]}`); station.changed?.(); } else return null; return id;
  }
  function letGo() { me.down = null; me.p = 0; me.arrows.clear(); }
  /** Does somebody else stand there already? */
  const crowded = (s) => { for (const who of net?.taken.values() || []) { const w = crew()?.where(who); if (w && Math.hypot(w.x - at.x - s.x, w.z - at.z - s.z) < 0.5) return true; } return false; };
  /** The way to the ball that is the easiest to see from here, the nearer to my view the better. */
  function best(c) { let top = -9, a = me.view; for (const b of game.play.balls) { if (!b.id || b.where !== 'table') continue; const w = Math.atan2(b.x - c.x, b.z - c.z), s = sightLine(game.play.balls, Math.sin(w), Math.cos(w)); if (s.hit !== b) continue; const v = Math.cos(wrapAngle(w - me.stand.heading)) - Math.hypot(b.x - c.x, b.z - c.z) * 0.25; if (v > top) { top = v; a = w; } } return a; }
  function aim(dt) {
    const still = game.still, c = cue(); if (!still) { letGo(); me.rest = 0; me.up = false; return; }
    if (!me.up) { me.up = true; me.view = me.a = best(c); me.fine = false; }
    const edge = !me.above && mouse.in && !me.down && Math.abs(mouse.x) > 0.55 && Math.abs(mouse.y) < 0.98; me.spin = edge ? damp(me.spin, -Math.sign(mouse.x) * smooth(0.55, 1, Math.abs(mouse.x)) * 1.7, 9, dt) : damp(me.spin, 0, 14, dt);
    if (Math.abs(me.spin) > 1e-3) { me.view += me.spin * dt; if (me.fine) me.a += me.spin * dt; } if (!me.fine && mouse.in) point();
    for (const k of me.arrows) { me.a += (k === 'ArrowLeft' ? 1 : -1) * dt * 0.10; me.fine = true; }
    if (me.above) me.view = me.a; else if (me.fine) me.view = swing(me.view, me.a, 1 - Math.exp(-3 * dt)); me.a = wrapAngle(me.a); me.view = wrapAngle(me.view);
    const turned = Math.abs(wrapAngle(me.a - (me.seen ?? me.a))) > 0.004; me.seen = me.a; me.rest = turned && !me.down ? 0 : me.rest + dt;
    // the robot goes where one stands for this shot, once the aim has rested for a moment
    const s = standFor(me.a, c), taken = crowded(s), off = Math.hypot(s.x - me.stand.x, s.z - me.stand.z), round = Math.abs(wrapAngle(s.heading - me.stand.heading)); if ((off > 0.14 || round > 0.16) && (me.rest > 0.22 || me.walk || off > 0.9) && !taken) { me.stand = s; me.walk = true; }
    me.bends = Math.hypot(s.x - me.stand.x, s.z - me.stand.z) < 0.25;
  }
  /** Two at the same place (both set off at once): the one whose name comes later goes to the nearest free place beside the table. */
  function aside() {
    if (me.walk || !net?.taken.size) return; const s = me.stand; let other = false; for (const who of net.taken.values()) { const w = crew()?.where(who); if (w && who < state.me && w.walk < 0.1 && Math.hypot(w.x - at.x - s.x, w.z - at.z - s.z) < 0.42) other = true; } if (!other) return;
    for (const d of [0.6, -0.6, 1, -1, 1.5, -1.5]) { const q = besides(s.x + Math.cos(s.heading) * d, s.z - Math.sin(s.heading) * d); if (!crowded(q)) { me.stand = q; me.walk = true; me.bends = false; return; } }
  }
  function go() {
    if (!me.walk) return; const f = place(robot), s = me.stand; if (Math.hypot(s.x - f.x, s.z - f.z) < 0.05 && Math.abs(wrapAngle(s.heading - robot.heading)) < 0.12) { me.walk = false; me.goal = null; return; }
    const w = way([f.x, f.z], [s.x, s.z]); me.goal = w.last ? s : { x: w.x, z: w.z, heading: Math.atan2(w.x - f.x, w.z - f.z) };
  }

  // ---- everybody's robot and cue ----
  const cues = new Map(), friend = (who) => friends?.()?.list.find((w) => w.id === who)?.robot || null;
  /** What somebody does: { m: 'aim' | 'rest' | 'walk', a, ball, back, stand }; who: a friend, or 'me' */
  function doing(who) {
    const s = stroke(), my = who === 'me'; let stand, a, p, m;
    if (my) { stand = me.stand; a = me.a; p = me.p; m = me.walk ? 2 : me.bends ? 0 : 1; } else { const w = crew()?.where(who), h = state.hands.get(who)?.v; if (!w) return null; stand = { x: w.x - at.x, z: w.z - at.z, heading: w.heading }; a = h?.a ?? w.heading; p = h?.p ?? 0; m = w.walk > 0.3 ? 2 : h ? h.m : 1; }
    if (s && s.by === (my ? state.me : who) && m !== 2) return { m: 'aim', a: s.a, ball: s.ball, back: s.ms < 0 ? backOf(s.full) * clamp(-s.ms / STROKE, 0, 1) : -0.10 * (1 - Math.exp(-s.ms / 70)), stand };
    return { m: m === 2 ? 'walk' : m === 0 && game.still ? 'aim' : 'rest', a, ball: cue(), back: backOf(p), stand };
  }
  const spot = { x: 0, y: 0, z: 0 };
  function handsOf(who) { const d = doing(who); if (!d || d.m === 'walk') return null; if (d.m === 'aim') return aimHands(d.a, d.ball, d.stand, d.back); game.at(0, spot); const h = restHands(d.stand, d.stand.heading, restCue(d.stand, d.stand.heading)); h.look = [spot.x || 0, TOP, spot.z || 0]; return h; } // whoever watches looks at the cue ball
  const Z = new T.Vector3(0, 0, 1), P1 = new T.Vector3(), D1 = new T.Vector3(), Q1 = new T.Quaternion();
  function drawCue(who, r, dt) {
    if (!r) return; const d = doing(who); let c = cues.get(who); if (!c) { c = { mesh: table.stick(), k: 1, pos: new T.Vector3(), q: new T.Quaternion(), way: '' }; holder.add(c.mesh); cues.set(who, c); } c.mesh.visible = !!d && !away.has(r); if (!d) return;
    const see = who === 'me' && hidden(); let kind = d.m; if (see) kind = d.m === 'aim' || game.still ? 'aim' : 'away'; else if (!(r.poseK > 0.45)) kind = 'walk'; // through my own eyes the cue is always at the ball, also while my robot is still on its way; after the shot it is drawn back out of the picture
    if (kind === 'walk') { r.bones.handR.getWorldPosition(P1); holder.worldToLocal(P1); const fx = Math.sin(r.heading), fz = Math.cos(r.heading); D1.set(-fx * 0.16, -1, -fz * 0.16).normalize(); P1.x += fx * 0.03; P1.z += fz * 0.03; P1.addScaledVector(D1, -0.86); }
    else { const q = kind === 'aim' ? cueFor(d.a, d.ball, d.back) : kind === 'away' ? c.gone : restCue(d.stand, d.stand.heading); P1.set(...q.tip); D1.set(...q.along); if (kind === 'aim') c.gone = cueFor(d.a, d.ball, 1.3); }
    Q1.setFromUnitVectors(Z, D1.normalize()); if (c.way !== kind) { c.k = c.way && (!see || kind === 'away') ? 0 : 1; c.way = kind; } c.k = Math.min(1, c.k + dt / 0.45); const soft = c.k >= 1 ? 1 : c.k * c.k; c.pos.lerp(P1, soft); c.q.slerp(Q1, soft); c.mesh.position.copy(c.pos); c.mesh.quaternion.copy(c.q); // from one hold to the next without a jump
  }

  /** Friends who stand right where I look from: gone from my picture, with their cue, until they or I move on. */
  const away = new Set(), HEAD = new T.Vector3();
  function clearFriends(cam) {
    const on = !!used && hidden(); for (const { robot: r } of friends?.()?.list || []) { const d = on ? r.bones.head.getWorldPosition(HEAD).distanceTo(cam.position) : 9, gone = d < (away.has(r) ? 1.0 : 0.85); if (gone) { away.add(r); r.object.visible = false; } else if (away.delete(r)) r.object.visible = true; }
  }

  // ---- the view ----
  const camera = { eye: [0, 1.7, 2.6], look: [0, TOP, 0], fov: 50 }; let was = { ...camera }, seen = '', k = 1, there = false; // there: the view has arrived at the table, from now on I look with my robot's eyes and do not see it, but for the look from above
  function viewOf(which) {
    if (which === 'above') { const h = Math.min(beam, ceiling - 0.12) - 0.05; return { eye: [0.16, h, 0], look: [0, TOP, 0], fov: 2 * Math.atan(0.88 / (h - TOP)) * 180 / Math.PI }; }
    const c = cue(), [x, z] = dirOf(me.view); if (which === 'aim') return { eye: [c.x - x * 0.82, TOP + 0.36 + Math.max(0, Math.tan(rise(me.view, c)) * 0.82 - 0.14), c.z - z * 0.82], look: [c.x + x * 0.6, TOP, c.z + z * 0.6], fov: 52 };
    const s = me.stand, q = [s.x - Math.sin(s.heading) * 0.08, s.z - Math.cos(s.heading) * 0.08]; return { eye: [q[0], Math.min(beam - 0.12, 2.12), q[1]], look: [-q[0] * 0.05, TOP - 0.05, -q[1] * 0.05], fov: 60 }; // a little higher than my head: under the lamp one sees as far as the other end
  }
  const hidden = () => there && !(seen === 'above' && k > 0.5);
  function look(dt) {
    const want = me.above ? 'above' : game.still ? 'aim' : 'watch'; if (want !== seen) { if (seen) { was = { ...camera }; k = 0; } seen = want; } k = Math.min(1, k + dt / 0.75); const e = k * k * (3 - 2 * k), v = viewOf(want);
    camera.eye = mixed(was.eye, v.eye, e); camera.look = mixed(was.look, v.look, e); camera.fov = was.fov + (v.fov - was.fov) * e;
  }

  // ---- as main.js wants to see it ----
  const V = (p) => holder.localToWorld(new T.Vector3(...p)), corners = [[0, 0], [-0.4, -0.9], [0.4, -0.9], [-0.4, 0.9], [0.4, 0.9]].map(([x, z]) => V([x, TOP, z])), mySeat = (s) => !!used && (used.s === s || swap?.s === s);
  const face = (s) => ({
    info, name: info.name, tall: 1.2, group: table.top, panel: table.top, controls: [], by: {}, sound: null, camera, repeats: [], running: false,
    get hint() { return `Point: aim. Hold, pull back, let go: shoot. V: ${me.above ? 'behind the cue' : 'from above'}. R: rack again. B: ball sounds (${LEVELS[sound.level][0]}). Esc: leave`; },
    get stand() { if (mySeat(s)) return me.walk && me.goal ? me.goal : me.stand; const who = net?.taken.get(s); if (who) { const d = doing(who); return d && d.m !== 'walk' ? d.stand : null; } const p = place(robot); return besides(p.x, p.z); }, // null: a friend on the way, friends/walker.js follows it then
    get hands() { if (mySeat(s)) return handsOf('me'); const who = net?.taken.get(s); return who ? handsOf(who) : null; }, wall: { get walk() { return swap || (me.walk && used ? used : null); } }, // main.js asks here whether to walk on
    key, press() {}, release() {}, turn() {}, text: () => null, letGo, stop() {}, pointer, words: () => (me.down ? { label: 'Power', value: `${Math.round(me.p * 100)}%`, tip: me.p < LEAST ? 'Pull back' : '' } : null),
    sight: () => ({ see: corners, mouse: null }), clear: () => (seen === 'above' ? 0.72 : 0),
  });
  const places = [0, 1, 2, 3].map((s) => ({ id: s ? id + (s + 1) : id, holder, place: { x: at.x, z: at.z, rot: 0, name: where }, gear: face(s), fixed: true, own: true, ask: 'Play pool', s,
    near: (x, z) => { if (net?.taken.has(s) || !here()) return Infinity; return Math.hypot(Math.max(0, Math.abs(x - at.x) - HX), Math.max(0, Math.abs(z - at.z) - HZ)) / 0.72 + s * 1e-4; } }));

  const right = new T.Vector3(), ears = { x: 0, z: 0, rx: 1, rz: 0 }; game.onHit = (e) => sound.hit(e, (x, z) => { const dx = x - ears.x, dz = z - ears.z; return (dx * ears.rx + dz * ears.rz) / (1 + Math.hypot(dx, dz)) * 1.2; });
  const run = (dt) => { net?.update(dt, used); state.update(dt); game.update(); };
  const ball = {}, list = Array.from({ length: 16 }, () => ({ pos: new T.Vector3(), q: new T.Quaternion(), shown: true }));
  function balls() { if (drawn === game.version) return; drawn = game.version; for (let i = 0; i < 16; i++) { const o = list[i]; game.at(i, ball); o.shown = ball.shown; if (ball.shown) { o.pos.set(ball.x, ball.y, ball.z); o.q.set(ball.qx, ball.qy, ball.qz, ball.qw); } } table.show(list); }

  const station = {
    id, name: info.name, places, table, game, state, sound, holder, me, get net() { return net; }, get seen() { return seen; },
    solids: (S) => S.box(at.x, at.z, HX * 2, HZ * 2, 0, floor, floor + TOP + 0.05, { cam: false }),
    data: () => ({ ...(mine || game.data()), loud: sound.level }), load(d) { sound.level = [0, 1, 2].includes(d?.loud) ? d.loud : 0; game.load(d); },
    enterRoom({ id: who, now, host }) { if (!host && !mine) mine = game.data(); state.enter({ id: who, now, bring: host }); }, // a guest's own table is remembered, not the host's
    leaveRoom() { state.enter({ id: 'me', now: () => performance.now(), bring: true }); state.onSend = null; if (mine) { const d = mine; mine = null; game.load(d); } },
    /** Two came to the same place in the same moment: I take another one. */ move(s) { swap = places[s]; }, listen: (s) => sound.plug(s), stop() {}, quality(l) { level = l; },
    /** Fetch the table now (else when somebody comes to its floor). */ wake: () => table.wake(level === 0),
    update(dt, now, away) {
      last = performance.now(); if (now === swap) swap = null; if (now && !used) { const p = place(robot); Object.assign(me, { stand: besides(p.x, p.z), walk: false, goal: null, up: false, bends: false, seen: undefined, p: 0, down: null }); seen = ''; k = 1; there = false; mouse.in = false; } else if (!now && used) { letGo(); swap = null; there = false; } used = now;
      if (used || (here() && away < SEE + 3)) table.wake(level === 0); run(dt); if (used) { aim(dt); aside(); go(); look(dt); }
      state.hand(used ? { a: wrapAngle(me.a), p: Math.round(me.p * 100) / 100, m: me.walk ? 2 : me.bends ? 0 : 1 } : null); sound.near = used ? 1 : here() ? 1 - smooth(3, SEE, away) : 0;
      for (const [s, who] of net?.taken || []) { const r = friend(who), st = r?.goal && places[s].gear.stand; if (st && Math.hypot(r.goal.x - st.x - at.x, r.goal.z - st.z - at.z) > 0.04) r.goal = { x: st.x + at.x, z: st.z + at.z, heading: st.heading }; }
    },
    draw(renderer, cam, dt) {
      if (!table.ready || !(used || here())) return; balls(); right.setFromMatrixColumn(cam.matrixWorld, 0); ears.rx = right.x; ears.rz = right.z; ears.x = cam.position.x - at.x; ears.z = cam.position.z - at.z;
      if (used && !there) there = cam.position.distanceTo(right.set(...camera.eye).add(holder.position)) < 0.2; clearFriends(cam); if (used) drawCue('me', robot, dt); for (const who of net?.taken.values() || []) drawCue(who, friend(who), dt); for (const [who, c] of cues) if (who === 'me' ? !used : ![...net.taken.values()].includes(who)) { holder.remove(c.mesh); cues.delete(who); }
      const on = line.group.visible = !!used && game.still && (seen === 'above' || (seen === 'aim' && k > 0.6)); if (on) { const [x, z] = dirOf(me.a); line.set(cue(), x, z, sightLine(game.play.balls, x, z), seen === 'above' ? 1.9 : 1); }
      table.lamp.visible = !(used && seen === 'above'); if (used && hidden()) robot.object.visible = false;
    },
  };
  const before = state.onChange; state.onChange = (f, w) => { before?.(f, w); station.changed?.(); }; if (friends) net = new TableNet({ kind: id, friends, me: station, places });
  // the big desk lies over the picture, or another tab is in front: nothing is drawn, but friends play on
  setInterval(() => { const t = performance.now(), dt = (t - last) / 1000; if (dt < 0.25) return; last = t; run(Math.min(dt, 1.1)); }, 90);
  return station;
}
