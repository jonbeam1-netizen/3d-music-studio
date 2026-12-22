// Starts the studio, runs the clock, and connects the player to everything.
import * as T from './lib/three.module.min.js';
import { Cutaway } from './core/cutaway.js'; // first: it changes the pieces all surfaces are made of
import { makeEnv } from './core/envmap.js';
import { setAnisotropy } from './core/textures.js';
import { paintAll } from './core/painter.js';
import { clamp, damp, smooth, wrapAngle } from './core/util.js';
import { buildRoom } from './world/room.js';
import { setMood, airOf } from './world/mood.js';
import { bagStation } from './stations/bags.js';
import { Beads } from './world/beads.js';
import { DOOR, DOWN, buildBasement } from './world/basement.js';
import { Robot } from './robot/robot.js';
import { Way } from './robot/clear.js';
import { Show } from './robot/show.js';
import { unpack } from './robot/look.js';
import { FollowCamera } from './camera/follow.js';
import { Spots } from './gear/spots.js';
import { GEAR } from './gear/list.js';
import { DeskClock } from './desk/clock.js';
import { Picture } from './core/picture.js';
import { guess } from './core/quality.js';
import { pick, centre } from './gear/gear.js';
import { UI, FirstScreen } from './ui/ui.js';
import { FriendsPage } from './ui/friends.js';
import { Friends } from './friends/friends.js';
import { Settings, keyName } from './ui/settings.js';
import { signs } from './world/life.js';
import { Stations } from './stations/stations.js';
import { boardStation } from './stations/board.js';
import { scopeStation } from './stations/scopes.js';
import { deskStation } from './stations/desk.js';
import { mixerStation } from './stations/mixer.js';
import { wallStation } from './wall/station.js';
import { diceStation } from './dice/station.js';
import { lightsAt, poolStation } from './pool/station.js';
import { FLOOR as CELLAR, PLACES as DOWNSTAIRS } from './world/basement.js';
import { drumStation } from './drums/station.js';
import { deckStation } from './deck/station.js';
import { floorStation } from './floor/station.js';
import { bowlStation } from './bowls/station.js';
import { tvStation } from './tv/station.js';
import { Meter } from './meter/meter.js';
import { Loudness } from './ui/loudness.js';
import { patient } from './core/patient.js';
import { GearSound } from './sound/GearSound.js';

const bootStart = performance.now(), asked = new URLSearchParams(location.search), first = new FirstScreen(), settings = new Settings(), P = settings.v;
const view = document.getElementById('view');
const renderer = new T.WebGLRenderer({ canvas: view, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.info.autoReset = false;
setAnisotropy(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
const scene = new T.Scene(); scene.background = new T.Color('#0c0808'); scene.environment = makeEnv(renderer); scene.environmentIntensity = 0.6;
const camera = new T.PerspectiveCamera(46, 1, 0.06, 40);
const weak = P.quality === 'low' || (P.quality === 'auto' && (settings.kept?.level ?? guess(renderer).level) === 0);
await paintAll({ fine: !weak, step: (n, all) => first.at(0.05 + 0.35 * n / all, 'Painting wood, brick and rugs') });
let built = 0; const room = await buildRoom(scene, { small: weak, pace: (what) => { first.at(0.40 + 0.02 * ++built, what); return new Promise((r) => setTimeout(r)); } });
first.at(0.68, 'Putting the gear on the tables'); await new Promise((r) => setTimeout(r));

// ---- sound: wakes on the first click or key; ?mute=1 keeps a test run silent ----
const forceMute = asked.get('mute') === '1', sound = new GearSound({ muted: forceMute || P.muted, volume: P.volume });
let soundFailed = false, manual = false, covered = false; // manual: a test moves the time; covered: the big desk lies over the picture, so the 3D rests while everything plays on
let late = null; // the sound gets 12 seconds; after that, or when it fails, the next click tries afresh
const noSound = (e) => { clearTimeout(late); late = null; sound.starting = null; if (!soundFailed) { console.error('No sound:', e); ui?.say('The sound did not start. Click anywhere to try again'); } soundFailed = true; };
const wake = () => { if (!sound.node) late ??= setTimeout(() => { if (!sound.node) noSound('it took too long'); }, 12000); return sound.start().then(() => { clearTimeout(late); late = null; soundFailed = false; listen(); }).catch(noSound); };
// how loud the gear is right now: for the needles on the amps and the bar in the settings
let ear = null, wave = null, level = 0; const listen = () => {
  if (ear || !sound.node) return; // sound.sum: where machines and song meet, before the volume
  stations.listen(sound); patient(() => meter.listen(sound.sum), { what: 'The loudness meter' }).catch((e) => console.warn(e.message)); ear = sound.context.createAnalyser(); ear.fftSize = 512; wave = new Float32Array(512); sound.sum.connect(ear);
};
function loudness(dt) { let e = 0; if (ear) { ear.getFloatTimeDomainData(wave); for (let i = 0; i < 512; i++) e += wave[i] * wave[i]; e = Math.sqrt(e / 512); } const to = e > 1e-4 ? clamp(1 + 20 * Math.log10(e) / 42, 0, 1) : 0; level = damp(level, to, to > level ? 30 : 7, dt); return level; }
addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
const live = () => !manual && !soundFailed && !!sound.starting;

// ---- one beat for all, and the gear on its spots ----
const clock = new DeskClock(); clock.source = { live, now: () => (sound.ready ? sound.now : null) };
const spots = new Spots({ scene, places: room.spots, materials: room.materials, clock, sound, live, moved: (i) => shadows.touch(room.spots[i]) });
const newTempo = clock.onTempo, tempo = () => sound.setTempo(clock.bpm); clock.onTempo = () => { newTempo(); tempo(); }; tempo();
// Browsers slow a hidden page's timers to about one a second, so plan further ahead there.
const plan = () => { if (live()) clock.pump(document.hidden ? 1.6 : 0.1); };
setInterval(plan, 25);

const robot = new Robot(3, unpack(P.look)); scene.add(robot.object); robot.useEnv(scene.environment); robot.setColor(P.color); robot.place(-0.55, 0.9, 0.75);
const robots = [robot], friends = [], way = new Way(); // robots: all of them, mine first; friends: those of the others
setMood(room, scene, P); const notes = signs(spots.list, scene);
// everything else that can be walked up to and used: stations/stations.js
const stations = new Stations(); stations.add({ id: 'spots', places: spots.list }, room.solids);
const fxBoard = stations.add(boardStation({ scene: room.group, room, clock, sound, spots, moved: (p) => shadows.touch(p) }), room.solids);
stations.add(scopeStation({ scene: room.group, room }), room.solids);
scene.add(room.below.group); let crew = null; // the friends, below
const cableWall = stations.add(wallStation({ scene, room, clock, color: () => crew?.color ?? P.color, moved: (p) => shadows.touch(p), friends: () => crew }), room.solids); // the giant cable synth, four places, all at once
stations.add(bowlStation({ scene, room, friends: () => crew }), room.solids); // the singing bowls, four seats, all at once
const lightFloor = stations.add(floorStation({ scene, room, clock, robot, color: () => crew?.color ?? P.color, friends: () => crew }), room.solids); // the floor of lights: walk onto it and it plays
stations.add(diceStation({ scene, room, clock, friends: () => crew }), room.solids); // the dice orchestra, four seats, all at once
stations.add(poolStation({ parent: room.below.group, room, robot, friends: () => crew, at: DOWNSTAIRS.pool, y: CELLAR }), room.solids); room.below.lights.push(...lightsAt(DOWNSTAIRS.pool, CELLAR)); // the pool table in the basement
stations.add(drumStation({ scene, room, clock, robot, friends: () => crew }), room.solids); // the drum set in the amp den, one player at a time
stations.add(tvStation({ parent: room.below.group, room, lights: room.below.lights, at: { x: -9.05, y: room.groundY(-9.05, -11.7), z: -11.7, rot: Math.PI / 2 }, name: () => crew?.name || P.name, color: () => crew?.color ?? P.color, friends: () => crew }), room.solids); // the old TV with LOOSE SPARK, two bean bags
stations.add(bagStation({ below: room.below, robots: () => robots, friends: () => crew, say: (t) => ui.say(t), mouse: () => ({ speed: follow.mouse, flip: follow.flip }) }), room.solids); // bean bags and dimmer in the basement
const beads = new Beads({ x0: DOOR.x0, x1: DOOR.x1, y: DOOR.h - 0.04, z: DOOR.z - 0.15, robots: () => robots, ground: room.groundY }); room.group.add(beads.mesh);
const meter = new Meter();
function loudnessPanel(on = !loud.open) { if (on) { wake(); ui.open(false); } loud.show(on); }
const bigDesk = stations.add(deskStation({ scene: room.group, camera, sound, clock, meter, mute: forceMute, wake, time: () => time,
  ready: (inside) => crew?.ready(inside), test: asked.get('line') === 'test' ? { Peer: parent.__Peer } : undefined, // a stand-in for the internet, for tests with four pages in one
  covered: (v) => { covered = v; last = 0; if (v) { letGo(); loud.show(false); ui.open(false); } }, left: () => { if (spot?.id === 'desk') leave(); view.focus({ preventScroll: true }); } }), room.solids);
stations.add(deckStation({ scene, room, sound, clock, robot, camera, view, desk: () => bigDesk.desk, friends: () => crew }), room.solids); // the DJ deck beside the big desk, one player at a time
const mixing = stations.add(mixerStation({ scene: room.group, room, camera, sound, spots, meter, fx: fxBoard }), room.solids);
{ const on = () => stations.places.filter((p) => p.id !== 'desk' && p.gear.running); bigDesk.desk.machines = { list: () => on().map((p) => p.gear.plays || p.gear.name), stop: () => { for (const p of on()) if (p.fixed) p.gear.stop(); else stopSpot(p); } }; } // the strip above the desk
const openDesk = () => { if (using) leave(); bigDesk.open(); };
const picture = new Picture({ renderer, scene, camera, room, robots, door: DOOR, lower: { ...DOWN, y1: 2.4, z1: DOOR.z - 0.05 }, want: P, kept: settings.kept && Date.now() - (settings.kept.when || 0) > 864e5 ? { ...settings.kept, top: 2 } : settings.kept, learned: (k) => { settings.kept = { ...k, when: Date.now() }; settings.save(); } }), { shadows, post } = picture, want = P;
for (const p of stations.places) if (p.fixed && p.holder && !p.own) picture.detail.machine(p.holder, p.place); // fewer triangles for what is far away
picture.machines(stations.places);
const follow = new FollowCamera(camera, room.solids); follow.yaw = 0.38; follow.pitch = 0.2; follow.ground = room.slopeY; follow.top = (x, z) => room.below.top(x, z); follow.rooms = [{ ...room.bounds, y0: -0.2, y1: 4 }, { ...DOWN, y0: -9, y1: -0.2 }];

// ---- walking or at a machine ----
let into = null, spot = null, using = null, near = null, came = false; // the spot in use, its gear, the spot within reach
const world = (s, p) => s.holder.localToWorld(new T.Vector3(...p)), turned = (s, d) => new T.Vector3(...d).transformDirection(s.holder.matrixWorld);
function use(s) {
  if (using || !s) return; if (s.enter) { s.enter(); return; } if (!s.fixed) spots.finish(s); spot = s; using = s.gear; came = false; keys.clear();
  const g = using, at = world(s, [g.stand.x, 0, g.stand.z]), heading = g.stand.heading + s.place.rot;
  robot.goal = { x: at.x, z: at.z, heading };
  follow.enter(s.holder, g.camera); ui.open(false); ui.atGear(true, !!g.ownScreen); song(s); loud.atGear(true, !!g.ownScreen);
}
// How long the robot still needs until its hands are on the gear, so the view and the robot arrive together.
function untilThere() { const g = robot.goal; if (!g) return 0; const d = Math.hypot(g.x - robot.x, g.z - robot.z), turn = Math.abs(wrapAngle(g.heading - robot.heading)); return robot.pose || (g.done && !using.hands) ? 0.40 : 0.62 + Math.max(0, d - 0.4) / 1.35 + Math.min(d, 0.4) * 1.5 + 0.22 * turn; }
function pose(at = spot) { const h = at.gear.hands; if (!h) return null; const hand = (q) => ({ ...q, p: world(at, q.p), dir: turned(at, q.dir), palm: turned(at, q.palm) }); return { L: h.L && hand(h.L), R: h.R && hand(h.R), look: world(at, h.look), bow: h.bow, seat: h.seat }; } // seat: robot/seat.js
/** What must stay visible at a machine: its middle and four corners. Worked out once for each piece. */
function free(s) {
  if (s.seenFor === s.gear) return s.seen; s.seenFor = s.gear; if (s.gear.see) return s.seen = s.gear.see; const b = new T.Box3().setFromObject(s.gear.group), c = b.getCenter(new T.Vector3());
  return s.seen = [c, ...[[0, 0], [0, 1], [1, 0], [1, 1]].map(([x, z]) => new T.Vector3(x ? b.max.x : b.min.x, c.y, z ? b.max.z : b.min.z).lerp(c, 0.15))];
}
const pointed = new T.Vector3(), looks = { eye: camera.position, me: robot, others: friends, see: null, mouse: null, busy: false, close: 0 };
/** Robots turn see-through when they are in the way: my arms under the mouse, friends between me and the gear, and I myself when the view is pushed against me. */
/** Walls and tall shelves between the camera and the robot melt away (core/cutaway.js); whatever is lower simply covers it. What hangs on a wall goes with it, as far as the robot leaves room. */
const cutaway = new Cutaway(); picture.post.cut = cutaway;
function seePast(dt) {
  const c = camera.position, f = follow.focus, z = DOOR.z - 0.15, at = robot;
  cutaway.update(follow.hits.map((h) => { const off = h.wall === false ? 0 : clamp((at.x - h.x) * h.nx + (at.z - h.z) * h.nz - 0.36, 0, 0.30); return { ...h, x: h.x + h.nx * off, z: h.z + h.nz * off }; }), room.groundY(f.x, f.z), dt);
  let side = null; if (c.z < z !== f.z < z) { const t = (z - f.z) / (c.z - f.z), x = f.x + (c.x - f.x) * t, y = f.y + (c.y - f.y) * t; if (x < DOOR.x0 || x > DOOR.x1 || y > DOOR.h || y < -0.1) side = f.z < z; } picture.floors.side = side; // past the wall between the two floors, not through its door
}
function clearTheWay(dt) {
  seePast(dt);
  const c = using && follow.mix > 0.6 ? hold?.control || mouse.over : null; looks.see = using ? free(spot) : null; looks.mouse = c ? centre(using, c, pointed) : null; if (using?.sight) { const q = using.sight(); looks.see = q.see; looks.mouse = follow.mix > 0.6 ? q.mouse : null; } looks.busy = !!using?.running; looks.close = using ? using.clear?.(camera.position, robot) ?? 0 : clamp((follow.squeeze - 0.45) / 0.4, 0, 1); way.update(dt, looks);
}
function leave() { if (!using) return; letGo(); ui.tip(null); spot = using = null; robot.goal = null; robot.pose = null; follow.leave(); ui.atGear(false); into?.at(null); loud.atGear(false); }
function flip(dir) { if (!near || near.fixed || using) return; const who = crew.at(near); if (who) { ui.say(`${who} is playing here, so the gear stays`); return; } const g = spots.flip(near, dir); ui.say(g.info.short); }

// ---- stop the machines ----
function stopSpot(s) { s.gear.stop(); s.gear.letGo(); s.awake = Math.max(s.awake, 1); sound.unqueue(s.id); }
function stopAll() { release(); for (const s of spots.list) stopSpot(s); stations.stop(); sound.quiet(); ui.say('All quiet'); }

// ---- settings: what each one does ----
const DO = {
  volume: () => sound.mixer.setWhole('volume', P.volume), // the STUDIO fader of the mixing desk and this slider are one
   muted: () => sound.setMuted(forceMute || P.muted || resting), color: () => robot.setColor(crew?.color ?? P.color), look: () => robot.setLook(unpack(P.look)), dust: () => { room.dust.visible = P.dust; }, fps: () => { ui.fps.hidden = !P.fps; }, keys: () => ui.keysChanged(),
  mouse: () => { follow.mouse = P.mouse; }, flip: () => { follow.flip = P.flip; }, wheel: () => { follow.wheel = P.wheel; }, fov: () => { follow.fov = P.fov; }, pace: () => { follow.pace = P.pace; }, swing: () => { follow.swing = P.swing; }, other: () => sound.otherFloor(P.other),
};
for (const k of ['quality', 'sharp', 'corner', 'walkers', 'glow', 'bright', 'warm']) DO[k] = () => { if (k === 'quality') { if (P.quality === 'auto') { settings.kept = null; picture.auto.top = 2; picture.auto.rest(1.5); } tellLevel(); } picture.apply(); };
for (const k of ['mood', 'lamps', 'strings', 'neon']) DO[k] = () => { if (setMood(room, scene, P)) { picture.stale = true; picture.relight(); } };
let resting = false; // another tab is in front and the player wants quiet there
DO.sound = () => { const light = P.sound === 'light' || (P.sound === 'auto' && picture.level === 0); sound.setQuality(light ? 'light' : 'full'); ui.set.tell(P.sound === 'auto' ? `Now ${light ? 'Light' : 'Full'}. Goes with the quality of the picture` : light ? 'Fewer finishing touches, for slow computers' : 'Every finishing touch', 'sound'); };
const tellLevel = () => { const n = ['Low', 'Medium', 'High'][picture.level] || ''; ui.set.tell(P.quality === 'auto' ? `Now ${n}. Changes by itself to stay smooth` : { low: 'For slow computers', medium: 'Good for most laptops', high: 'For strong graphics cards' }[P.quality]); };
let page = null; // the friends' page while it is open in the settings
const show = new Show({ robot, follow }); // the robot shows itself while its page in the settings is open
const ui = new UI(document.getElementById('ui'), settings, { show, use: () => use(near), flip, stopAll, loudness: () => loudnessPanel(), stop: (id) => { const p = stations.places.find((q) => q.id === id); if (p.fixed) p.gear.stop(); else stopSpot(p); }, level: () => level, opened: () => letGo(), tab: (id) => { show.set(id === 'robot' && !using); if (id && id !== 'friends') page = null; else page?.refresh(); }, friends: (box) => { const root = document.createElement('div'); box.append(root); page = new FriendsPage(root, crew, settings); } });
const loud = new Loudness(ui.root, meter, (on) => ui.loud.setAttribute('aria-pressed', String(on)));
sound.mixer.watch((who, id, v) => { if (who === 'whole' && id === 'volume') settings.set('volume', Math.round(v * 100) / 100); });
settings.on = (id) => { if (id === 'name' || id === 'color' || id === 'look') crew.look(); DO[id]?.(); if (id === 'hear') { if (!P.hear) crew.live.silence(); crew.onChange(); } ui.set.refresh(id); };
picture.onLevel = () => { tellLevel(); DO.sound(); stations.quality(picture.level); }; DO.sound(); for (const k of ['dust', 'fps', 'mouse', 'flip', 'wheel', 'fov', 'pace', 'swing', 'other']) DO[k]();

// ---- into the song ----
/** The giant synth is no notes, only sound. */
const song = (s) => { const wall = s.id.startsWith('wall'), table = /^(bowls|dice|drumSet|deck)\d$/.test(s.id) ? s.id.slice(0, -1) : ''; if (!s.fixed || wall || table || s.id === 'floor') into?.at({ id: table || s.id, name: s.gear.info.name, notes: !s.fixed, pattern: !s.fixed }); };
/** The panel beside the machines. It comes after the first picture; without it everything else works on. */
async function songPanel() {
  const [{ Recorder }, { SoundTake }, { RecordPanel }] = await patient(() => Promise.all([import('./desk/record.js'), import('./desk/take.js'), import('./desk/recordPanel.js')]), { what: 'The panel for the song' }), inside = () => bigDesk.desk.inside;
  const recorder = new Recorder({ desk: inside, clock, sound, gear: (id) => spots.list.find((s) => s.id === id)?.gear, materials: room.materials }), soundTake = new SoundTake({ desk: inside, clock, context: () => sound.context });
  into = new RecordPanel({ recorder, soundTake, openDesk, big: bigDesk.desk, parent: ui.root, sources: (p, only) => [[sound.node, only && (p.notes !== false || ['floor', 'bowls', 'dice', 'drumSet', 'deck'].includes(p.id)) ? sound.outputOf(p.id) : 0]], onOpen: (on) => { if (on) bigDesk.desk.prepare().then(() => bigDesk.settle()); } }); if (using) song(spot);
}

// ---- friends ----
crew = new Friends({
  desk: bigDesk.desk, settle: bigDesk.settle, spots, stations, sound, clock, settings, robot, scene, follow, camera, using: () => spot, leave, paper: ui.root, say: (t) => ui.say(t), poseAt: pose,
  join(r) { scene.add(r.object); robots.push(r); friends.push(r); picture.detail.seek(r.object, r); }, part(r) { scene.remove(r.object); for (const l of [robots, friends]) l.splice(l.indexOf(r), 1); picture.detail.list = picture.detail.list.filter((m) => m.userData.at !== r); },
});
crew.onChange = () => { page?.refresh(); first.page?.refresh(); };

// ---- keyboard ----
let began = null; // the key that opened the gear plays nothing on it while it is still held
const keys = new Set(), WAYS = { forward: [0, 1], back: [0, -1], left: [-1, 0], right: [1, 0] }, ARROWS = { ArrowUp: 'forward', ArrowDown: 'back', ArrowLeft: 'left', ArrowRight: 'right' };
const jobOf = (code) => ARROWS[code] || Object.keys(settings.keys).find((k) => settings.keys[k] === code);
/** An emote (robot/emotes.js), or stop it. Next to a friend who is at it already, mine falls in step with theirs. */
const dance = (id) => { const { x, z } = robot; if (robot.emote.on) robot.emote.stop(); else if ([[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].some(([a, b]) => env.tread(x + a, z + b))) ui.say('Not on the stairs'); else if (!show.on) robot.emote.start(id, clock.beat, clock.bpm, friends.map((r) => r.emote).find((e) => e.id === id)); };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'F9') { e.preventDefault(); if (!e.repeat && first.gone) openDesk(); return; }
  if (ui.set.open && ui.set.key(e.code)) { e.preventDefault(); e.stopPropagation(); return; } // choosing a new key
  if (e.code === 'Escape') { if (ui.set.open) ui.open(false); else if (using) leave(); else loud.show(false); return; }
  if (e.target.tagName === 'INPUT') return; const job = jobOf(e.code);
  if (using) { if (ui.set.open) return; if (e.repeat && (e.code === began || !using.repeats?.includes(e.code))) { e.preventDefault(); return; } const id = using.key(e.code, true); if (id) { e.preventDefault(); tap(id); } else if (job === 'stop') { e.preventDefault(); stopAll(); } else if (job === 'meter') loudnessPanel(); return; }
  if (e.target.tagName === 'BUTTON' && (e.code === 'Enter' || e.code === 'Space')) return;
  if (lightFloor.key(e.code, true)) { e.preventDefault(); return; }
  if (WAYS[job]) { keys.add(e.code); e.preventDefault(); return; } if (e.repeat || !job) return; e.preventDefault();
  if (job === 'settings') ui.open(!ui.set.open); else if (job === 'dance') dance(1); else if (job === 'stop') stopAll(); else if (job === 'meter') loudnessPanel(); else if (!near) return; else if (job === 'use') { began = e.code; use(near); } else flip(job === 'before' ? -1 : 1);
});
addEventListener('keyup', (e) => { if (e.code === began) began = null; keys.delete(e.code); lightFloor.key(e.code, false); if (using) using.key(e.code, false); });
function letGo() { keys.clear(); lightFloor.letGo(); release(); using?.letGo(); }
addEventListener('blur', letGo); document.addEventListener('visibilitychange', () => { letGo(); last = 0; plan(); resting = document.hidden && !P.away; DO.muted(); if (document.hidden) { spots.save(); stations.save(); settings.now(); } });

// ---- mouse ----
const ray = new T.Raycaster(), ndc = new T.Vector2();
const under = (g, x, y) => { ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ndc, camera); return pick(g, ray.ray); };
const onGear = (s, x, y) => { ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ndc, camera); return !!ray.ray.intersectBox(s.box || new T.Box3().setFromObject(s.gear.group), new T.Vector3()); };
let hold = null; // { id, control?, x, y, moved }
/** The cable wall reads the mouse itself: cables are dragged through the air, and its view moves under the mouse. */
const hand = (type, dx = 0, dy = 0, delta = 0, fine = false) => { ndc.set(mouse.x / innerWidth * 2 - 1, 1 - mouse.y / innerHeight * 2); ray.setFromCamera(ndc, camera); return using.pointer(type, ray.ray, { x: ndc.x, y: ndc.y, dx, dy, delta, fine }); };
const TURNED = ['knob', 'wheel', 'slider'], tap = (id) => { const c = using.by[id]; if (c && using.hands && !using.kb && !TURNED.includes(c.kind)) robot.tapKey[1] = 1; };
const mouse = { x: 0, y: 0, in: false, over: null, since: 0 }; view.addEventListener('pointerleave', () => { mouse.in = false; mouse.over = null; if (using?.pointer && !hold) hand('out'); });
/** Double click on a knob, wheel or slider: back to its starting place (45). The giant synth, the mixing desk, the bowls and the dice see it by themselves. */
let first_ = null; // the first click of two
const twice = (c, e) => { const f = first_, now = performance.now(); first_ = { c, t: now, x: e.clientX, y: e.clientY }; const yes = !!f && f.c === c && now - f.t < 380 && Math.hypot(e.clientX - f.x, e.clientY - f.y) < 6; if (yes) first_ = null; return yes; };
function release() { if (hold && using?.pointer) hand('cancel'); if (hold?.control && using) using.release(hold.control.id); hold = null; }
view.addEventListener('pointerdown', (e) => {
  const look = e.button === 2 && !using; // the right button looks around too, and never uses anything
  if (e.button !== 0 && !look) return; if (using && ui.set.open) ui.open(false); view.focus({ preventScroll: true }); try { view.setPointerCapture(e.pointerId); } catch { /* fine */ }
  hold = { x: e.clientX, y: e.clientY, moved: 0, control: null, look };
  if (using?.pointer) { mouse.x = e.clientX; mouse.y = e.clientY; mouse.in = true; hand('down', 0, 0, 0, e.shiftKey); return; }
  if (using) { const c = under(using, e.clientX, e.clientY); if (c && using.toStart && TURNED.includes(c.kind) && twice(c, e) && using.toStart(c.id)) return; if (!c || !TURNED.includes(c.kind)) first_ = null; hold.control = c; if (c) { using.press(c.id); tap(c.id); } }
});
view.addEventListener('pointermove', (e) => {
  if (using?.pointer) { const dx = e.clientX - (hold?.x ?? mouse.x), dy = e.clientY - (hold?.y ?? mouse.y); if (hold) { hold.x = e.clientX; hold.y = e.clientY; } mouse.x = e.clientX; mouse.y = e.clientY; mouse.in = true; hand(hold ? 'move' : 'hover', dx, dy, 0, e.shiftKey); const id = using.words()?.label; if (id !== mouse.over) { mouse.over = id; mouse.since = time; } view.style.cursor = hold ? 'grabbing' : id ? 'pointer' : 'grab'; return; }
  mouse.x = e.clientX; mouse.y = e.clientY; mouse.in = true;
  if (!hold) { const c = using && under(using, e.clientX, e.clientY); if (c !== mouse.over) { mouse.over = c; mouse.since = time; } view.style.cursor = using ? (c ? 'pointer' : 'default') : 'grab'; return; }
  const dx = e.clientX - hold.x, dy = e.clientY - hold.y; hold.x = e.clientX; hold.y = e.clientY; hold.moved += Math.abs(dx) + Math.abs(dy); if (hold.moved > 6) first_ = null;
  if (using) {
    const c = hold.control; if (!c) return;
    if (TURNED.includes(c.kind)) { using.turn(c.id, (dx - dy) / 190, dx, dy); view.style.cursor = 'ns-resize'; }
    else if (c.kind === 'piano') { const n = under(using, e.clientX, e.clientY); if (n?.kind === 'piano' && n !== c) { using.release(c.id); using.press(n.id); hold.control = n; } } // slide over the keys
  } else { follow.drag(dx, dy); view.style.cursor = 'grabbing'; }
});
view.addEventListener('pointerup', (e) => { if (using?.pointer) { if (hold) hand('up'); hold = null; view.style.cursor = 'default'; return; } if (!using && hold && !hold.look && hold.moved < 5) { const hit = stations.inReach(robot.x, robot.z).find((s) => onGear(s, e.clientX, e.clientY)); if (hit) { hold = null; use(hit); return; } ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, camera); stations.click(ray); } release(); view.style.cursor = using ? 'default' : 'grab'; });
view.addEventListener('pointercancel', release);
view.addEventListener('wheel', (e) => { e.preventDefault(); if (!using) follow.zoom(clamp(e.deltaY, -240, 240)); else if (using.pointer) hand('wheel', 0, 0, e.deltaY); }, { passive: false });
view.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- one step of time ----
let time = 0;
const env = { ground: room.groundY, ramp: (x, z) => (z < -5 ? room.slopeY(x, z) - room.groundY(x, z) : 0), tread: (x, z) => (z < -5 ? room.below.tread(x, z) : null), solids: room.solids, beat: null }, tmp = new T.Vector3();
function tick(dt) {
  time += dt;
  let sx = 0, sy = 0; if (!using) for (const k of keys) { const w = WAYS[jobOf(k)]; if (w) { sx += w[0]; sy += w[1]; } }
  const len = Math.hypot(sx, sy); // two keys at once: same speed, slanted
  if (len > 0) { const fx = -Math.sin(follow.heading), fz = -Math.cos(follow.heading), rx = -fz, rz = fx; robot.move.x = (fx * sy + rx * sx) / len; robot.move.z = (fz * sy + rz * sx) / len; robot.move.k = lightFloor.pace(); } else if (!auto) robot.move.k = 0;
  clock.update(dt); spots.update(dt, spot); stations.update(dt, spot, robot); crew.update(dt, spot ? stations.places.indexOf(spot) : -1);
  if (using && (robot.pose || robot.goal?.done || robot.goal?.near < 0.3 || robot.goal?.t > 3.4)) robot.pose = pose();
  if (using?.pointer && mouse.in && follow.mix > 0.9) hand(hold ? 'move' : 'hover');
  const walk = using?.wall?.walk; if (walk) { spot = walk; using = walk.gear; const g = using, at = world(walk, [g.stand.x, 0, g.stand.z]); robot.pose = null; robot.goal = { x: at.x, z: at.z, heading: g.stand.heading + spot.place.rot }; }
  if (using?.arrived && !came && follow.mix > 0.985) { came = true; using.arrived(); }
  env.beat = clock.beat; env.bpm = clock.bpm;
  near = using ? null : stations.nearest(robot.x, robot.z);
  robot.friend = using ? camera.position : null; robot.lookAt = near ? world(near, [0, 0.1, 0]) : null;
  show.update(dt, len > 0 || !!using, camera.position); robot.update(dt, env); follow.update(dt, robot, room.slopeY(robot.x, robot.z), using ? untilThere() : 0); room.update(time, dt, loudness(dt)); notes.update(time, dt, P.signs ? spot : 'all', clock.beat); room.dust.high.value = post.h; shadows.update(dt, robot, room.slopeY(robot.x, robot.z)); if (room.lower) { room.lower.update(time, dt); beads.update(dt, camera); airOf(room, scene, smooth(0.1, -1.4, camera.position.y)); sound.floor?.(room.below.depth(robot.x, robot.z)); }
  const hide = !using && follow.squeeze > 0.985 && follow.mix < 0.05; robot.object.visible = !hide; clearTheWay(dt);
}
const playing = [];
// The name of the control under the mouse, what it does, and its value while it is turned.
function hoverTip() {
  if (using?.words) { const w = mouse.in && !ui.set.open && follow.mix > 0.9 && (hold || time - mouse.since > 0.3) ? using.words() : null; ui.tip(w && { label: w.label, value: w.value, tip: w.tip }, mouse.x, mouse.y - 14, mouse.y + 26); return; }
  const c = using && !ui.set.open && follow.mix > 0.9 ? (hold ? hold.control : mouse.in && time - mouse.since > 0.3 ? mouse.over : null) : null, words = c && c.kind !== 'piano' && using.text?.(c.id), said = hold ? using?.telling ?? (words ? { label: c.label, text: words } : null) : null;
  if (!c || c.kind === 'piano' || (hold ? !said || !TURNED.includes(c.kind) : !(c.tip || c.label))) { ui.tip(null); return; }
  let top = Infinity, foot = -Infinity; const on = c.on || using.panel; // where the control is on the screen, so the words never cover it
  for (let i = 0; i < 8; i++) { tmp.set(c.x + (i & 1 ? 0.5 : -0.5) * c.w, i & 2 ? c.h : c.low ?? 0, c.z + (i & 4 ? 0.5 : -0.5) * c.d); on.localToWorld(tmp).project(camera); const y = (1 - tmp.y) / 2 * innerHeight; top = Math.min(top, y); foot = Math.max(foot, y); }
  if (hold) ui.tip({ label: said.label, value: said.text, unit: said.unit }, mouse.x, top, foot); else ui.tip({ label: c.label, tip: c.tip, value: words || undefined }, mouse.x, top, foot);
}
let shownAt = 0, count = 0, busy = 0; function rate(now, ms) { count++; busy += ms; if (now - shownAt < 500) return; if (P.fps) ui.fps.textContent = `${Math.round(count * 1000 / (now - shownAt))} pictures a second, ${['Low', 'Medium', 'High'][picture.level]}, ${(busy / count).toFixed(1)} ms work`; shownAt = now; count = busy = 0; }
function overlay() {
  let shown = null, x = 0, y = 0;
  if (near && !using) { const p = world(near, [0, near.gear.tall ?? 0.36, 0]).project(camera), q = tmp.set(robot.x, room.groundY(robot.x, robot.z) + 1.86, robot.z).project(camera); if (Math.abs(q.x - p.x) < 0.25 && q.y > p.y) p.y = q.y; if (p.z < 1) { const i = GEAR.findIndex((g) => g.info === near.gear.info), who = !near.fixed && crew.at(near); shown = { play: near.ask || 'Play the ' + near.gear.name, which: near.fixed ? '' : who ? `${who} is playing here` : `Change gear (${i + 1} of ${GEAR.length})`, taken: !!who }; x = (p.x + 1) / 2 * innerWidth; y = (1 - p.y) / 2 * innerHeight; } }
  ui.showPrompt(shown, x, y);
  const k = settings.keys; ui.hint(using ? using.hint : `Walk: ${['forward', 'left', 'back', 'right'].map((n) => keyName(k[n])).join('')} or arrows. Look: drag the mouse. Zoom: wheel` + lightFloor.hint + `. ${robot.emote.on ? 'Stop dancing' : 'Dance'}: ${keyName(k.dance)}` + (near ? `. ${near.fixed ? 'Use' : 'Play'}: ${keyName(k.use)}` : '') + (near && !near.fixed && !crew.at(near) ? `. Change gear: ${keyName(k.before)} and ${keyName(k.next)}` : ''));
  playing.length = 0; for (const s of stations.places) if (s.gear.running) playing.push({ i: s.id, place: s.place.name, gear: s.gear.plays || s.gear.name }); ui.showPlaying(playing); ui.set.update(); hoverTip();
}

// ---- size and picture quality ----
addEventListener('resize', () => picture.size());
const draw = (dt = 0) => { stations.draw(renderer, camera, dt, spot); picture.draw(time); overlay(); };

let last = 0, auto = false;
function loop(now) {
  requestAnimationFrame(loop); if (manual || covered || document.hidden) { last = 0; return; }
  if (P.limit && last) { const step = 1000 / P.limit; if (now - due < -1.5) return; due = Math.max(due + step, now - step); } else due = now; // a steady pace, not just "every second picture"
  const raw = last ? (now - last) / 1000 : 1 / 60; last = now;
  const a = performance.now(); const dt = Math.min(raw, 0.1); tick(dt); draw(dt); const ms = performance.now() - a; if (picture.isAuto) picture.auto.frame(raw, ms, P.limit); rate(now, ms);
}
let due = 0;
follow.snap(robot, 0); tick(1 / 60);
// Let the graphics card prepare all materials side by side; one after another takes far longer on a first visit.
first.at(0.74, 'Switching the lamps on'); const watch = setInterval(() => { const l = renderer.info.programs, n = l.filter((p) => p.isReady?.() ?? true).length; first.at(0.74 + 0.24 * n / Math.max(l.length, 1)); }, 60);
if (asked.get('desk') !== '0') bigDesk.desk.prepare(); // Wavehouse gets ready meanwhile: this page only waits for the graphics card here
await picture.change(picture.wanted()); clearInterval(watch); picture.apply();
draw(); first.at(1); window.__door?.open(); if (forceMute && !asked.has('title')) first.leave(); else { follow.title = true; ui.root.classList.add('waiting'); first.ready(settings, () => { wake(); follow.title = false; ui.root.classList.remove('waiting'); view.focus({ preventScroll: true }); }, crew); } requestAnimationFrame(loop);
crew.game.env = env; setInterval(() => { if (covered || document.hidden || performance.now() - last > 400) crew.idle(); }, 90); // no pictures, for whatever reason: machines still travel
// ---- the basement: built when the first picture stands, a piece at a time ----
async function basement() {
  const b = await buildBasement({ below: room.below, materials: room.materials, rugMaterials: room.rugs.mats, pace: () => new Promise((r) => setTimeout(r, 30)) });
  room.lower = b; room.moodKey = null; setMood(room, scene, P); await picture.prepare(b.group); picture.below(b); room.below.unlock();
}
basement().catch((e) => console.error('The basement stays shut:', e));
songPanel().catch((e) => console.warn(e.message));

// ---- hook for pictures and automatic checks ----
const placeOf = (i) => (typeof i === 'string' ? stations.places.find((p) => p.id === i) : spots.list[i]);
window.__studio = {
  stations, meter, loud, bigDesk, openDesk, mixing, crew, get into() { return into; }, get covered() { return covered; }, get spot() { return spot; },  T, scene, camera, room, picture, want, shadows, post, renderer, robot, robots, friends, follow, settings, stopAll, first, spots, clock, GEAR, ui, sound, keys, tick, draw, plan, bootMs: Math.round(performance.now() - bootStart),
  get gears() { return spots.list.map((s) => s.gear); }, get using() { return using; }, get near() { return near; },
  freeze(v = true) { manual = v; last = 0; },
  step(seconds, fps = 60) { const n = Math.max(1, Math.round(seconds * fps)); for (let i = 0; i < n; i++) tick(1 / fps); draw(1 / fps); return this.state(); },
  setRobot(x, z, heading) { robot.place(x, z, heading); follow.snap(robot, room.slopeY(x, z)); },
  /** Stand in front of spot i (from 0), looking at it. */
  goTo(i, back, side) { const s = placeOf(i), f = s.front || [0, 0, 0.95], p = world(s, [side ?? f[0], 0, back ?? f[2]]); this.setRobot(p.x, p.z, s.place.rot + Math.PI); follow.yaw = s.place.rot; follow.snap(robot, 0); },
  walk(x, z, k = 1) { auto = k > 0; const l = Math.hypot(x, z) || 1; robot.move.x = x / l; robot.move.z = z / l; robot.move.k = k; },
  view(yaw, pitch, dist) { follow.yaw = yaw; follow.pitch = pitch; follow.want = follow.dist = dist; follow.rest = 0; follow.snap(robot, room.slopeY(robot.x, robot.z)); draw(); },
  look(p, t, fov = 46) { camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(...p); camera.lookAt(...t); camera.updateMatrixWorld(); draw(); const i = renderer.info.render; return { calls: i.calls, tris: i.triangles }; },
  /** Walk up to spot i (or a station's place by its id) and use it. */
  sit(i = 0, instant = true) { if (using) leave(); this.goTo(i); use(placeOf(i)); if (instant) this.step(3.5); }, leave, flip,
  screen(id) { const p = centre(using, using.by[id]).project(camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; },
  under: (x, y) => under(using, x, y)?.id ?? null, setQuality(q) { want.quality = ['low', 'medium', 'high'][q]; return picture.change(q); },
  state() { const i = renderer.info.render; return { x: robot.x, z: robot.z, heading: robot.heading, speed: robot.speed, using: using?.name ?? null, near: near?.id ?? null, quality: picture.level, calls: i.calls, tris: i.triangles, feet: robot.gait.feet.map((f) => ({ x: f.x, z: f.z, air: f.air, pitch: f.pitch, lift: f.lift })) }; },
};
