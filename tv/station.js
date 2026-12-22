// The old TV with LOOSE SPARK as a station of the studio (the shape is told in stations/stations.js): two bean bags in front
// of it, a controller for each. Whoever sits down first runs the game on his PC and tells the others how it stands, about
// twelve times a second and at every bounce (300 bytes); everybody else's TV goes on by itself between two of these words.
// The second one at the pads only says where his plank is. Nobody plays: the TV shows its own little show, and is silent.
import * as T from '../lib/three.module.min.js';
import { clamp, damp } from '../core/util.js';
import { TableNet } from '../tables/net.js';
import { DEEP, GLASS, KNOB, WIDE, build } from './body.js';
import { Game, SelfPlayer, SIDE, W } from './game.js';
import { glass, shine } from './glass.js';
import { Painter } from './paint.js';
import { Blips } from './sound.js';

const FACE = Math.PI, HIPS = 0.26, LEAN = -0.46, LAP = [0, 0.525, -0.27], EVERY = 1 / 12, LONGEST = 60, KEYS = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }, GO = ['Space', 'Enter', 'ArrowUp', 'KeyW'], TELL = ['pad', 'pop', 'crack', 'steel', 'go', 'lost', 'over', 'clear', 'board', 'take', 'saved', 'wave'];
const css = '#view.tv-play { cursor: none !important; }';

/**
 * at: { x, y, z, rot } the middle of the crate on the floor; the screen looks to its +z
 * seats: two bean bags { x, z } in the room (basement: room.below.seats), or null = at the usual places in front of the TV
 * lights: the list of lamps of the room (room.below.lights): one small one without a shadow for the bean bags, in every quality
 * parent: the group it is drawn in; name(), color(): mine; friends(): the game's Friends; room: { materials }; floor: whose sound it is
 */
export function tvStation({ parent, room, at, seats = null, name = () => '', color = () => '#3fc9b4', friends = null, lights = null, floor = 'basement', where = 'Basement' }) {
  const holder = new T.Group(); holder.position.set(at.x, at.y, at.z); holder.rotation.y = at.rot; parent.add(holder); holder.updateWorldMatrix(true, false); if (typeof document !== 'undefined') { const s = document.createElement('style'); s.textContent = css; document.head.append(s); }
  const V = new T.Vector3(), inv = holder.matrixWorld.clone().invert(), bags = [0, 1].map((i) => { const s = seats?.[i]; if (!s) return [i ? 0.5 : -0.5, 1.75]; V.set(s.x, at.y, s.z).applyMatrix4(inv); return [V.x, V.z]; }).sort((a, b) => a[0] - b[0]);
  const lap = bags.map(([x, z]) => [x + LAP[0], LAP[1], z + LAP[2]]), tv = build(room.materials, lap), painter = new Painter(), screen = glass(painter.canvas, GLASS.w, GLASS.h), light = shine([GLASS.x, GLASS.y, 0]), blips = new Blips(); holder.add(tv.group, light.mesh); screen.mesh.position.set(GLASS.x, GLASS.y, GLASS.z); holder.add(screen.mesh); light.mesh.position.z = GLASS.z + 0.03; holder.updateMatrixWorld(true);
  if (lights) { const p = (q) => holder.localToWorld(new T.Vector3(...q)).toArray(); lights.push([p([GLASS.x, GLASS.y + 0.06, GLASS.z + 0.05]), p([0, 0.25, 1.75]), '#9aa4ff', 1.5, 0.85, 0.95, 3.4, 0, 1.4]); }
  const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)'); const quiet = (on) => { painter.calm = !!on; screen.uniforms.calm.value = on ? 1 : 0; }; quiet(calm?.matches); calm?.addEventListener?.('change', () => quiet(calm.matches));
  const seed = () => 1 + Math.floor(Math.random() * 2147483000), show = new Game(seed()), player = new SelfPlayer(0.8), game = new Game(seed()); show.fresh(0);

  // ---- who does what ----
  /** 'run' = my PC decides, 'second' = I hold the other plank, 'watch' = nothing */ let role = 'watch';
  let used = null, net = null, live = false, paused = false, rest = 0, runner = null, heard = -1e9, lastN = 0, n = 0, wait = 0, soon = false, padWait = 0, went = 0, theirGo = null, place = 0, vol = 0.5, volShown = 0, best = [], sat = 0, away = 99;
  const mouse = { x: null, last: null, down: false, knob: false, turn: false, at: 0 }, held = new Set(), holding = [0, 0], goal = [null, null]; let speed = 0;
  const seat = () => used?.s ?? -1, friendAt = (s) => net?.taken.get(s) || null, nameOf = (id) => net?.crew?.players.get(id)?.name || 'Friend', colorOf = (id) => net?.colorOf(id) || '#ffc861', now = () => (net?.in ? net.now() : performance.now());
  const clear = () => { game.events.length = 0; };
  /** From now on my PC decides. A game that is under way goes on, else a new one begins. */
  function run() {
    role = 'run'; runner = state.me; game.follow = false; const s = seat(), o = friendAt(1 - s); game.pads[s].on = true; game.pads[1 - s].on = !!o; theirGo = null; if (!live || game.mode === 'over') { game.seed = seed(); game.fresh(); live = true; paused = false; place = 0; }
    for (const b of game.balls) if (b.on >= 0 && !game.pads[b.on].on) b.on = s; soon = true;
  }
  function pause(on) { if (!live || paused === on) return; paused = on; rest = 0; soon = true; }
  function go() { if (role === 'second') { went++; soon = true; return; } if (role !== 'run') return; if (paused) { pause(false); return; } if (game.mode === 'over') place = 0; game.go(); }
  function ended() { // my own list, also for the one at the second plank
    const s = seat(), o = friendAt(1 - s); if (s < 0 || game.score <= 0) return; const me = (name() || 'Player').slice(0, 20), who = o ? `${me} + ${nameOf(o)}` : me, row = [who.slice(0, 41), game.score, game.level + 1]; best.push(row); best.sort((a, b) => b[1] - a[1]); best.length = Math.min(best.length, 6); place = best.indexOf(row) + 1; station.changed?.();
  }
  /** What the rules told: picture, sound, line. */
  function told(events) { if (!events.length) return; painter.hear(events, game); blips.hear(events); for (const e of events) { if (TELL.includes(e[0])) soon = true; if (e[0] === 'over') ended(); } events.length = 0; }

  // ---- the line (tables/net.js brings and takes these) ----
  const state = {
    me: 'me', onSend: null, leave(id) { if (runner === id) heard = -1e9; }, sendAll() { state.onSend?.({ w: state.me, state: 1 }, true); soon = true; },
    take(d) {
      if (d.g && Number.isInteger(d.n)) word(d); if (Number.isFinite(d.x) && role === 'run') { const s = seat(), o = 1 - s; if (friendAt(o) === d.w) { const lag = clamp((now() - (d.t || 0)) / 1000, 0, 0.12); goal[o] = clamp(d.x + clamp(d.v || 0, -900, 900) * lag, 0, W); if (Number.isInteger(d.go)) { if (theirGo !== null && d.go > theirGo) go(); theirGo = d.go; } } }
    },
  };
  /** How the game stands on the PC of whoever runs it. */
  function word(d) {
    if (role === 'run') { if (d.w < state.me && friendAt(1 - seat()) === d.w) role = 'second'; else return; } // both sat down in the same moment: one of the two runs it
    if (runner !== d.w) { runner = d.w; lastN = -1; } if (d.n <= lastN) return; const was = { cells: game.cells, balls: game.balls.map((b) => [b.x + (b.ox || 0), b.y + (b.oy || 0)]), pads: game.pads.map((p) => p.show ?? p.x), mode: game.mode, fuses: game.fuses, level: game.level, mine: game.pads[Math.max(0, seat())].x, fx: { ...game.fx }, live };
    if (!game.load(d.g)) return; lastN = d.n; heard = performance.now(); live = d.q !== 1; paused = !!d.p; rest = 0; game.follow = true; clear(); if (!live) return;
    if (!paused) { let late = clamp((now() - (d.t || 0)) / 1000, 0, 0.25); for (; late > 0; late -= 1 / 60) game.step(Math.min(late, 1 / 60)); clear(); }
    if (role === 'second') game.pads[seat()].x = was.mine; if (!was.live) return;
    if (game.balls.length === was.balls.length) game.balls.forEach((b, i) => { const x = was.balls[i][0] - b.x, y = was.balls[i][1] - b.y; if (Math.hypot(x, y) < 48) { b.ox = x; b.oy = y; } }); game.pads.forEach((p, i) => { p.show = was.pads[i]; });
    if (game.level !== was.level) { painter.hear([['board']], game); return; } const e = []; for (let i = 0; i < was.cells.length; i++) if (was.cells[i] !== game.cells[i] && was.cells[i]) e.push(game.cells[i] ? ['crack', i] : ['pop', i, was.cells[i], 10 * Math.min(10, game.combo), game.combo]); // what broke meanwhile
    if (game.fuses < was.fuses) e.push(['lost']); if (game.mode !== was.mode && (game.mode === 'over' || game.mode === 'clear')) e.push([game.mode]); for (const k of ['long', 'slow', 'cable', 'bass']) if (game.fx[k] > (was.fx[k] || 0) + 0.5) e.push(['take', k, 0]); if (was.fx.bass && !game.fx.bass && game.mode === 'play') e.push(['wave']); if (game.mode === 'ready' && was.mode === 'over') place = 0; told(e);
  }
  function talk(dt) {
    if (!state.onSend) { soon = false; return; } wait -= dt; padWait -= dt;
    if (role === 'run' && (wait <= 0 && (!paused || rest === 0 || rest > 0.5) || (soon && wait < EVERY - 0.028))) { wait = paused ? 0.5 : EVERY; soon = false; state.onSend({ w: state.me, hand: 1, n: ++n, t: Math.round(now()), p: paused ? 1 : 0, g: game.data() }, false); }
    if (role === 'second' && (padWait <= 0 || (soon && padWait < 0.03))) { const p = game.pads[seat()]; padWait = Math.abs(p.x - (talk.x ?? -1)) > 0.3 ? 0.045 : 0.3; talk.x = p.x; soon = false; state.onSend({ w: state.me, hand: 1, x: Math.round(p.x * 10) / 10, v: Math.round(p.v), t: Math.round(now()), go: went }, false); }
  }

  // ---- time goes on ----
  function plank(dt) { // mine: the mouse says where, the keys say which way
    const p = game.pads[seat()]; if (!p) return; const old = p.x; let k = 0; for (const c of held) k += KEYS[c]; k = Math.sign(k); speed = damp(speed, k * 345, k ? 16 : 26, dt); if (k || Math.abs(speed) > 8) { p.x += speed * dt; mouse.x = null; } else if (mouse.x !== null) p.x += clamp(mouse.x - p.x, -2600 * dt, 2600 * dt); p.x = clamp(p.x, SIDE + p.w / 2, W - SIDE - p.w / 2); p.v = damp(p.v || 0, dt ? (p.x - old) / dt : 0, 30, dt); p.show = p.x;
  }
  function play(dt) {
    const s = seat(), o = 1 - s; if (role === 'run') {
      const f = !!friendAt(o); if (game.pads[o].on !== f) { game.pads[o].on = f; goal[o] = null; for (const b of game.balls) if (b.on >= 0 && !game.pads[b.on].on) b.on = s; soon = true; } if (goal[o] !== null) { const p = game.pads[o], x = p.x; p.x = damp(p.x, goal[o], 38, dt); p.v = dt ? (p.x - x) / dt : 0; p.show = p.x; }
    } if (s >= 0 && !paused) plank(dt); if (!paused && live) { game.step(dt); if (role !== 'run') for (const [i, p] of game.pads.entries()) if (i !== s) p.show = damp(p.show ?? p.x, p.x, 26, dt); for (const b of game.balls) if (b.ox || b.oy) { b.ox = damp(b.ox, 0, 14, dt); b.oy = damp(b.oy, 0, 14, dt); } } told(game.events);
  }

  // ---- hands: both at the controller, thumbs at dial and button ----
  const world = (p) => { V.set(...p); holder.localToWorld(V); return [V.x, V.y, V.z]; };
  function hands(s) {
    const [x, y, z] = lap[s], p = game.pads[s], roll = clamp((live && p.on ? p.v || 0 : 0) / 420, -1, 1) * 0.16, h = (side) => ({ p: [x + side * 0.098, y - 0.006 + side * roll * 0.09, z + 0.018], dir: [-side * 0.34, -0.12, -0.93], palm: [-side * 0.93, -0.16, 0.33], curl: 0.62, spread: 0.10, press: [0, 0, 0], own: true });
    tv.pads[s].pad.rotation.z = damp(tv.pads[s].pad.rotation.z, roll, 12, 1 / 60); const [bx, bz] = bags[s], foot = (side) => ({ p: world([bx + side * 0.13, 0.075, bz - 0.54 - (side > 0 ? 0.05 : 0)]), pitch: 0, yaw: FACE + at.rot - side * 0.18 });
    return { L: h(-1), R: h(1), look: [GLASS.x, GLASS.y, GLASS.z], seat: { p: world([bx, HIPS, bz + 0.06]), lean: LEAN, turn: 0, L: foot(-1), R: foot(1) } };
  }

  // ---- the places ----
  const camera = { eye: [0.0, 0.775, 1.13], look: [-0.018, 0.622, 0.20], fov: 31.5 }, box = new T.Box3().setFromObject(tv.group), info = { id: 'tv', name: 'LOOSE SPARK', short: 'OLD TV' }, local = new T.Ray(), hit = (ray, z) => { local.copy(ray).applyMatrix4(inv); const t = (z - local.origin.z) / local.direction.z; return t > 0 && Number.isFinite(t) ? [local.origin.x + local.direction.x * t, local.origin.y + local.direction.y * t] : null; };
  const loud = (v) => { v = clamp(Math.round(v * 100) / 100, 0, 1); if (v !== vol) { vol = v; station.changed?.(); } volShown = 1.6; blips.set(blips.near, vol); };
  function pointer(type, ray, e) {
    if (type === 'out' || type === 'cancel') { mouse.turn = mouse.knob = false; return; } if (type === 'up') { mouse.turn = false; return; } if (type === 'wheel') { loud(vol - Math.sign(e.delta) * 0.06); return; } if (!ray) return;
    if (mouse.turn) { if (e.dx || e.dy) loud(vol + (e.dx - e.dy) / 170); return; } const k = hit(ray, KNOB.z + 0.015), q = hit(ray, GLASS.z + 0.01); mouse.knob = !!k && Math.hypot(k[0] - KNOB.x, k[1] - KNOB.y) < KNOB.r * 1.35;
    if (q && !mouse.knob) { const x = ((q[0] - GLASS.x) / GLASS.w * 1.06 + 0.5) * W; if (mouse.last === null || Math.abs(x - mouse.last) > 0.15) { mouse.last = x; mouse.x = x; } } if (type === 'down') { if (mouse.knob) { const t = performance.now(); if (t - mouse.at < 380) { mouse.at = 0; loud(0.5); return; } mouse.at = t; mouse.turn = true; } else go(); }
  }
  const hint = () => (role === 'second' ? 'You hold the second plank. ' : '') + 'Mouse, or A and D: move. Click or Space: let the spark go. P: break. - and =: sound of the TV. Esc: get up';
  const gear = (s) => ({
    info, name: 'the old TV', tall: 1.0, group: tv.group, panel: tv.group, controls: [], by: {}, sound: null, camera, stand: { x: bags[s][0], z: bags[s][1] - 0.18, heading: FACE }, repeats: ['Minus', 'Equal'], running: false, get hint() { return hint(); }, get hands() { return hands(s); }, wall: { get walk() { return walk; } },
    key(code, down) { if (KEYS[code]) { if (down) held.add(code); else held.delete(code); return 'tv'; } if (!down) return null; if (GO.includes(code)) { go(); return 'tv'; } if (code === 'KeyP') { if (role === 'run' && game.mode !== 'over') pause(!paused); return 'tv'; } if (code === 'Minus' || code === 'Equal') { loud(vol + (code === 'Equal' ? 0.08 : -0.08)); return 'tv'; } return null; },
    press() {}, release() {}, turn() {}, text: () => null, letGo() { held.clear(); mouse.turn = false; if (role === 'run' && used && game.mode === 'play') pause(true); }, stop() {}, pointer: (type, ray, e) => pointer(type, ray, e || {}), words: () => (mouse.knob || mouse.turn ? { label: 'SOUND OF THE TV', value: vol > 0.001 ? Math.round(vol * 100) + ' %' : 'off', tip: 'Drag it, or turn the wheel. All the way down is off' } : null),
    sight: () => ({ see: corners, mouse: null }), clear: () => 0,
  }), corners = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([x, y]) => new T.Vector3(GLASS.x + x * GLASS.w * 0.45, GLASS.y + y * GLASS.h * 0.45, GLASS.z).applyMatrix4(holder.matrixWorld)); let walk = null;
  const places = [0, 1].map((s) => { const [x, , z] = world([bags[s][0], 0, bags[s][1]]); return { id: 'tv' + (s + 1), holder, place: { x, z, rot: at.rot, name: where }, gear: gear(s), fixed: true, own: true, s, box, get ask() { return live && friendAt(1 - s) ? `Play with ${nameOf(friendAt(1 - s))}` : live && paused ? 'Go on playing LOOSE SPARK' : 'Play LOOSE SPARK'; },
    /** From around its bag, and from in front of the TV too. A friend sits there: not free. */ near: (px, pz) => { if (friendAt(s)) return Infinity; V.set(px, at.y, pz).applyMatrix4(inv); const mid = (bags[0][0] + bags[1][0]) / 2, front = Math.hypot(Math.max(0, Math.abs(V.x) - 0.35), V.z - 0.85) / 0.75 + (Math.sign(V.x - mid) === (s ? 1 : -1) ? 0 : 0.05); return Math.min(Math.hypot(px - x, pz - z) / 0.95, front); } }; });

  // ---- the picture ----
  const frustum = new T.Frustum(), M = new T.Matrix4(), ball = new T.Sphere(new T.Vector3(GLASS.x, GLASS.y, GLASS.z).applyMatrix4(holder.matrixWorld), 0.6), glow = new T.Color(0.2, 0.2, 0.3), want = new T.Color(); let since = 1, shown = 0;
  const seen = (cam) => { for (let o = holder; o; o = o.parent) if (!o.visible) return false; if (ball.center.distanceTo(cam.position) > 11) return false; frustum.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); return frustum.intersectsSphere(ball); };
  function draw(renderer, cam, dt) {
    since += dt; const far = ball.center.distanceTo(cam.position), every = used ? 0 : far < 4 ? 1 / 32 : 1 / 13; if (since < every - 0.002 || !seen(cam)) { since = Math.min(since, 1); return; } const d = Math.min(since, 0.1); since = 0; shown += d;
    if (!live) { player.step(show, d); show.step(d); painter.hear(show.events, show); show.events.length = 0; if (show.mode === 'over' || show.time > 45) { show.fresh(Math.floor(Math.random() * 8)); show.time = 0; } }
    const g = live ? game : show, turn = shown % 24, see = { show: live ? null : best.length && turn > 16 ? 'scores' : turn < 9 || !best.length && turn > 16 ? 'title' : 'game', paused: live && paused, wait: role !== 'run' && role !== 'second', best, place, volume: volShown > 0 ? vol : null }; volShown -= d;
    if (net?.in) painter.robots(...[0, 1].map((s) => (friendAt(s) ? colorOf(friendAt(s)) : s === seat() ? color() : null))); else painter.robots(...[0, 1].map((s) => (live && used?.s === s ? color() : null))); painter.paint(g, d, see); screen.map.needsUpdate = true; tv.knob.rotation.z = 2.3 - 4.6 * vol; painter.light(g, want, see); glow.lerp(want, 1 - Math.exp(-3.5 * d)); light.color.copy(glow);
  }

  const station = {
    id: 'tv', name: 'the old TV', places, holder, tv, game, painter, blips, state, screen, /** the colour of its light, softly following the picture */ glow, light, get role() { return role; }, get live() { return live; }, get paused() { return paused; }, get best() { return best; }, get net() { return net; }, set calm(on) { quiet(on); }, pause, go,
    solids(S) { const p = world([0, 0, 0]); S.box(p[0], p[2], WIDE, DEEP, at.rot, at.y, at.y + 0.88); },
    data: () => ({ best, volume: vol }), load(d) { if (!d) return; if (Number.isFinite(d.volume)) vol = clamp(d.volume, 0, 1); if (Array.isArray(d.best)) best = d.best.filter((r) => Array.isArray(r) && typeof r[0] === 'string' && Number.isFinite(r[1])).map((r) => [r[0].slice(0, 41), Math.floor(r[1]), Math.max(1, Math.floor(r[2]) || 1)]).sort((a, b) => b[1] - a[1]).slice(0, 6); blips.set(0, vol); },
    listen(sound) { blips.plug(sound.context, sound.from?.(floor) || sound.sum); }, stop() {},
    enterRoom({ id }) { if (runner === state.me) runner = id; state.me = id; }, leaveRoom() { const mine = runner === state.me; state.me = 'me'; state.onSend = null; if (mine || role === 'run') runner = 'me'; else if (role === 'second') run(); else { live = false; runner = null; } },
    move(s) { if (places[s]) walk = places[s]; else friends?.()?.game.leave(); },
    update(dt, place_, far) {
      last = performance.now(); asleep = 0; away = far; net?.update(dt, place_); if (walk && place_ === walk) walk = null;
      if (place_ !== used) { const was = used; used = place_; document.getElementById('view')?.classList.toggle('tv-play', !!used); if (!used) { walk = null; held.clear(); mouse.knob = mouse.turn = false; mouse.x = null; if (role === 'run') { if (live && game.mode !== 'over') { paused = true; rest = 0; } else live = false; wait = 0; if (live || net?.in) state.onSend?.({ w: state.me, n: ++n, t: Math.round(now()), p: 1, q: live ? 0 : 1, g: game.data() }, true); } role = 'watch'; } else { sat = 0; mouse.last = null; mouse.x = null; if (role !== 'watch' && was) role = 'watch'; } }
      if (used) { sat += dt; const o = friendAt(1 - used.s); if (role === 'watch') { if (o && runner === o && performance.now() - heard < 1500) { role = 'second'; went = 0; game.pads[used.s].on = true; } else if (!o || sat > 0.8) run(); } else if (role === 'second' && (!o || performance.now() - heard > 2600)) run(); }
      if (role === 'watch' && live && !paused && performance.now() - heard > 1600) { paused = true; rest = 0; } if (live && paused) { rest += dt; if (rest > LONGEST && role === 'watch') live = false; }
      document.getElementById('view')?.classList.toggle('tv-play', !!used && !mouse.knob && !mouse.turn && !paused); if (live) play(Math.min(dt, 0.1)); talk(dt);
      for (const s of [0, 1]) { const on = used?.s === s || !!friendAt(s); holding[s] = on ? holding[s] + dt : 0; const h = holding[s] > 0.9; if (h !== !!tv.pads[s].held) { tv.pads[s].held = h; tv.pads[s].hold(h); } }
      const near = !live || paused ? 0 : used ? 1 : clamp(1 - (away - 1.2) / 5.5, 0, 1) * 0.55; blips.set(blips.near + (near - blips.near) * Math.min(1, dt * 5), vol);
    }, draw,
  };
  /* since when nothing was drawn */ let last = 0, asleep = 0; if (friends) net = new TableNet({ kind: 'tv', friends, me: station, places }); setInterval(() => { const t = performance.now(), dt = (t - last) / 1000; if (dt < 0.25) return; last = t; asleep = Math.min(asleep + dt, 9); net?.update(dt, used); if (role === 'run' && live && !paused && asleep > 1) pause(true); talk(dt); }, 90); // nothing is drawn for a while (another tab is in front): the game takes a break
  return station;
}
