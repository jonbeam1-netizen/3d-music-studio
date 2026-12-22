// The floor of lights as a station of the studio (the shape is told in stations/stations.js). Nobody presses anything to
// use it: whoever walks onto it plays: light always, sound only when it is switched on at the stand. Only the stand with the knobs is a place to use.
import * as T from '../lib/three.module.min.js';
import { leapOf } from './jump.js';
import { shine, uniforms } from './glow.js';
import { Lights } from './lights.js';
import { FloorNet, Shared } from './net.js';
import { HX, HZ, PLACE, STAND, TOP, rise, tileAt } from './place.js';
import { LAND, Play, RUN, WALK } from './play.js';
import { LIGHT_IDS, build } from './stand.js';
import { plugFloor } from './sound.js';
import { Tiles } from './tiles.js';

const RUNS = 1.45, cent = (v) => Math.round(v * 100);
/** robot: mine; color(): its colour; friends(): the game's Friends, then all play here together */
export function floorStation({ scene, room, clock, robot, color = () => '#27b1c9', friends = null }) {
  const under = room.groundY, holder = new T.Group(), beside = new T.Group(); holder.position.set(PLACE.x, under(PLACE.x, PLACE.z), PLACE.z); holder.rotation.y = PLACE.rot; scene.add(holder); beside.position.set(STAND.x, 0, STAND.z); beside.rotation.y = STAND.rot; holder.add(beside);
  room.groundY = (x, z) => under(x, z) + rise(x - PLACE.x, z - PLACE.z); // one step up onto the glass
  const tiles = new Tiles({ materials: room.materials, holder }), floor = { light: tiles.light, playing: false, robots: 0, stop: () => { net?.stop(); hush(); } }, leaps = [], hush = () => { play.quiet(); lights.quiet(); for (const l of leaps) l.hush(); }, stand = build({ materials: room.materials, floor }), values = stand.values, play = new Play({ clock, values }), lights = new Lights(tiles); beside.add(stand.group); holder.updateMatrixWorld(true);
  let sound = null, port = null, mine = null, shift = false, level = 1, last = 0, glowing = 0, net = null; const hues = new Map(), held = new Map(), feet = [], here = new Set(), inside = (r) => Math.abs(r.x - PLACE.x) < HX + 0.06 && Math.abs(r.z - PLACE.z) < HZ + 0.06;
  const hue = (hex) => { let c = hues.get(hex); if (!c) { const q = new T.Color(hex), top = Math.max(q.r, q.g, q.b, 0.02), low = Math.min(q.r, q.g, q.b) * 0.55; c = [q.r, q.g, q.b].map((v) => Math.max(0.02, Math.pow((v - low) / (top - low + 1e-4), 1.25))); hues.set(hex, c); } return c; }; // the robot's colour as light: fuller and as bright as any other
  const crew = () => (net?.in ? net.crew : null), who = (id) => (id === 'me' || id === crew()?.id ? 'me' : id), tint = (id) => hue(who(id) === 'me' ? color() : crew()?.players.get(id)?.color || '#ffffff');
  /** 1 to 4, the same on every PC */ const number = (id) => { const c = crew(); if (!c) return 1; return 1 + [...c.players.keys(), c.id].sort().indexOf(id === 'me' ? c.id : id) % 4; };
  const friend = (id) => friends?.()?.list.find((w) => w.id === id)?.robot || null;

  // ---- settings: turned here, or by a friend ----
  /** The switch of the sound. who: the friend who turned it, whole: it was on already when we came */
  function switched(v, who = null, whole = false) {
    play.sounds = !!v; if (v) port?.on(values.all()); else { play.mute(); port?.off(); }
    const game = friends?.()?.game, name = who && crew()?.players.get(who)?.name; if (name && game?.say) setTimeout(() => { if (!!values.v.on === !!v) game.say(v ? `${name} has the sound of the floor of lights on` : `${name} switched the sound of the floor of lights off`); }, whole ? 1600 : 0); // after "... is here"
  }
  const shared = new Shared(values, (id, v, who, whole) => { if (id === 'on') switched(v, who, whole); else if (!LIGHT_IDS.has(id)) port?.param(id, v); });
  stand.plug({ param(id, v) { net?.set(shared.mine(id)); if (id === 'on') switched(v); else if (!LIGHT_IDS.has(id)) port?.param(id, v); }, changed() { me.changed?.(); }, noteOn() {}, noteOff() {}, unqueue() {} });

  // ---- steps ----
  function stepped(id, steps, tilesHeld) { // steps: [[tile, strength, kind, x, z, turn, side], ...] in hundredths
    const c = tint(id), wait = play.steps(who(id), steps, tilesHeld, number(id)); for (const [t, vel, kind, x, z, yaw, side] of steps) if (t >= 0 && t < 48) lights.step(t, Math.min(1, Math.max(0, vel)), kind, c, Number.isFinite(side) ? { x: x / 100, z: z / 100, yaw: yaw / 100, side } : null, values.v.trail, wait);
  }
  const print = (f, tile, vel, kind) => [tile, Math.round(vel * 100) / 100, kind, cent(f.x - PLACE.x), cent(f.z - PLACE.z), cent(f.yaw), f.side], ball = (f) => tileAt(f.x + Math.sin(f.yaw) * 0.045 - PLACE.x, f.z + Math.cos(f.yaw) * 0.045 - PLACE.z);
  /** Feel the feet of this robot: every step on a tile plays. tell(steps, held): for the others. Only my own robot needs this; friends feel their own feet and say so. */
  function feel(r, id, tell) {
    const leap = leapOf(r), news = []; let was = '';
    // After a stop only a new step sounds: not the foot that was in the air, not the landing of that jump, not the last steps of a robot that is coming to rest.
    let waits = false, fall = false; const late = new Set(); leap.hush = () => { news.length = 0; waits = true; fall = leap.busy; late.clear(); for (const f of r.gait.feet) if (f.air) late.add(f); }; leaps.push(leap);
    leap.onStep = (_, f) => { const old = late.delete(f), means = r.move.k > 0 || r.emote.on; /* walks or dances: it means this step */ if (old || (waits && !means)) return; waits = false; const t = ball(f); if (t < 0) return; const v = r.speed, runs = v > 1.85; const q = play.held.get(who(id))?.get(t); if (v < 0.25 && q && ((q.on && !r.emote.on) || !means)) return; news.push(print(f, t, runs ? 0.62 + 0.10 * Math.min(1, v - 1.6) : v < 0.25 ? 0.32 : 0.36 + 0.07 * v, runs ? RUN : WALK)); };
    leap.onLand = (_, power) => { late.clear(); if (fall) { fall = false; return; } waits = false; const at = new Set(); r.gait.feet.forEach((f) => { const t = ball(f); if (t < 0 || at.has(t)) return; news.push(print(f, t, at.size ? 0.7 : Math.min(1, 0.95 * power), at.size ? WALK : LAND)); at.add(t); }); };
    leap.after = () => {
      const now = []; if (!leap.up && (inside(r) || was)) for (const f of r.gait.feet) if (!f.air) { const t = ball(f); if (t >= 0 && !now.includes(t)) now.push(t); }
      const key = now.join(); if (!news.length && key === was) return; was = key; const list = news.splice(0); stepped(id, list, now); tell?.(list, now);
    }; return leap;
  }
  const leap = feel(robot, 'me', (list, now) => net?.steps(list, now));

  const me = {
    id: 'floor', name: 'the floor of lights', feel, tiles, play, lights, stand, shared, holder,
    places: [{ id: 'floor', holder: beside, place: { x: PLACE.x + STAND.x, z: PLACE.z + STAND.z, rot: STAND.rot, name: PLACE.name }, gear: stand, fixed: true, own: true, get ask() { return `Set up the floor of lights (sound is ${values.v.on ? 'on' : 'off'})`; }, front: [0, 0, 0.62], reach: 0.70 }],
    solids: (S) => S.box(PLACE.x + STAND.x, PLACE.z + STAND.z, 0.60, 0.34, STAND.rot, 0, 1.06),
    /** Is my robot on the tiles? */ get on() { return inside(robot); }, get hint() { return me.on ? '. On the tiles: Space jumps, hold Shift to run' : ''; },
    /** Keys while walking. true if the floor took it. */
    key(code, down) { if (code === 'ShiftLeft' || code === 'ShiftRight') { shift = down; return me.on; } if (code !== 'Space' || !down || !me.on) return false; me.jump(); return true; },
    letGo() { shift = false; }, /** How fast my robot goes: 1 = walking */ pace: () => (shift && inside(robot) ? RUNS : 1),
    jump(power = 1) { if (leap.start(power)) { net?.up(power); return true; } return false; },
    /** The switch is not remembered: off again at every visit. */ data: () => { const { on, ...params } = mine || values.all(); return { params }; }, load(d) { stand.load(d); },
    async listen(s) { sound = s; port = plugFloor(sound); play.plug(port); if (values.v.on) port.on(values.all()); },
    quality(n) { level = n; tiles.quality(n); }, stop() { floor.stop(); },
    update(dt, used, away) { last = performance.now(); run(dt, used, away); },
    draw(renderer, camera) { if (Math.hypot(camera.position.x - PLACE.x, camera.position.z - PLACE.z) < 13) tiles.draw(renderer, camera, [robot, ...(friends?.()?.list.map((w) => w.robot) || [])], feet); },
  };
  let rest = 0;
  function run(dt, used, away) {
    net?.update(); const c = crew(), list = friends?.()?.list || []; here.clear(); if (inside(robot) && !used) here.add('me'); feet.length = 0;
    for (const r of [robot, ...(c ? list.map((w) => w.robot) : [])]) if (inside(r)) for (const f of r.gait.feet) feet.push({ x: f.x - PLACE.x, z: f.z - PLACE.z, k: Math.max(0, 1 - (f.lift + (f.y - under(f.x, f.z) - TOP)) * 14) });
    if (c) for (const w of list) if (inside(w.robot)) here.add(w.id); play.update(dt, { robots: here.size, players: 1 + (c?.players.size || 0), host: net?.host ?? true }); floor.playing = play.playing && play.level > 0; floor.robots = here.size;
    held.clear(); for (const [id, h] of play.held) { const q = tint(id); for (const [t, s] of h) { const k = play.shine(s), o = held.get(t); if (k > 0) held.set(t, q.map((v, i) => Math.max(v * k, o ? o[i] : 0))); } }
    rest += dt; if (away > 9 && !here.size && !lights.later.length && rest < 0.08) return; // nobody near: twelve pictures a second are plenty
    lights.update(rest, values.v, held, clock.beat, play.energy); tiles.update(rest); shine(tiles.light); rest = 0; glowing = 1; uniforms.floorAt.value.set(PLACE.x, holder.position.y + TOP, PLACE.z, glowing * [0.55, 0.65, 0.7][level]); stand.update(dt);
  }
  if (friends) net = me.net = new FloorNet({ friends, me: {
    shared, band: (b) => play.take(b), stop: () => hush(), steps: (id, steps, h) => stepped(id, steps, h), up: (id, power) => { const r = friend(id); if (r) leapOf(r).start(power); }, left: (id) => play.leave(id),
    enter(id, host) { shared.fresh(id); if (!host) mine = values.all(); }, out() { play.take(null); shared.fresh('me'); if (mine) { const m = mine; mine = null; for (const k in m) values.set(k, m[k]); } },
  } });
  play.onBand = (b) => net?.send({ band: b }, true);
  // the big desk lies over the picture, or another tab is in front: friends dance on
  setInterval(() => { const t = performance.now(), dt = (t - last) / 1000; if (dt < 0.25) return; last = t; net?.update(); play.update(dt, { robots: here.size, players: 1 + (crew()?.players.size || 0), host: net?.host ?? true }); }, 90);
  return me;
}
