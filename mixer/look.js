// A page to look at the mixing desk in the real room, with the real gear and the real live desk behind it.
// It is silent: the sound is worked out in full, so all needles are true, but nothing reaches the speakers
// until somebody presses "Sound". ?strips=3 shows a small desk, ?sit starts at the desk, ?bare hides the buttons.
import * as T from '../lib/three.module.min.js';
import { Picture } from '../core/picture.js';
import { makeEnv } from '../core/envmap.js';
import { setAnisotropy } from '../core/textures.js';
import { buildRoom } from '../world/room.js';
import { FollowCamera } from '../camera/follow.js';
import { sight } from '../core/materials.js';
import { pick } from '../gear/gear.js';
import { Spots } from '../gear/spots.js';
import { Clock } from '../gear/steps.js';
import { Robot } from '../robot/robot.js';
import { GearSound } from '../sound/GearSound.js';
import { Meter } from '../meter/meter.js';
import { PLACE, build } from './console.js';
import { SPOT_COLOURS, nameOf, spotStrip, studioStrips } from './strips.js';

const q = new URLSearchParams(location.search), view = document.getElementById('view'), renderer = new T.WebGLRenderer({ canvas: view, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.info.autoReset = false; setAnisotropy(8);
const scene = new T.Scene(); scene.background = new T.Color('#0c0808'); scene.environment = makeEnv(renderer); scene.environmentIntensity = 0.6;
const camera = new T.PerspectiveCamera(46, 1, 0.06, 40), room = await buildRoom(scene);
const sound = new GearSound({ muted: true, volume: 0.8 }), clock = new Clock(), live = () => !!sound.starting; clock.source = { live, now: () => (sound.ready ? sound.now : null) };
const spots = new Spots({ scene, places: room.spots, materials: room.materials, clock, sound, live, moved() {} }); spots.changed = spots.save = () => {}; // this page never touches what the game remembers

// ---- the strips: six gear spots, and the giant synth and the effects board, which stand in the game but not on this page ----
const count = +(q.get('strips') || 10), meter = new Meter(), sent = [];
const strips = studioStrips(sound.mixer, (id) => sound.levelAt(id), spots.list.map((s, i) => spotStrip(sound.mixer, s.id, { name: () => nameOf(s.gear.info), color: SPOT_COLOURS[i] }))); for (let i = 0; strips.length < Math.min(count, 12); i++) strips.push({ ...strips[7], id: 'try' + i, name: () => ['DJ deck', 'Tube drums', 'More'][i] }); while (strips.length > count) strips.pop();
const desk = build({ mixer: sound.mixer, strips, meter, materials: room.materials, outputOf: (id) => sound.outputOf(id), send: (list) => { sent.push(...list); } });
const holder = new T.Group(); holder.position.set(PLACE.x, room.groundY(PLACE.x, PLACE.z), PLACE.z); holder.rotation.y = PLACE.rot; holder.add(desk.group); scene.add(holder); holder.updateMatrixWorld(true); desk.solids(room.solids);
const robot = new Robot(3); scene.add(robot.object); robot.useEnv(scene.environment); const want = { quality: q.get('quality') || 'high', sharp: 1, corner: true, walkers: true, glow: 1, bright: 1, warm: 1, detail: 1 }, picture = new Picture({ renderer, scene, camera, room, robots: [robot], want }), { shadows, post } = picture, follow = new FollowCamera(camera, room.solids);
let using = null, time = 0, manual = false, last = 0, hold = null, fixed = null, music = true, cost = 0;
if (q.has('bare')) document.head.append(Object.assign(document.createElement('style'), { textContent: '#bar,#num{display:none}' }));

// ---- music: the patterns of the gear, and a few chords on the pieces that only play when somebody touches them ----
const CH = [[45, 57, 60, 64, 67], [41, 57, 60, 65, 69], [48, 55, 60, 64, 67], [43, 55, 59, 62, 69]]; let bar = -1;
function band() {
  if (!sound.ready || !music) return; for (const s of spots.list) if (s.gear.start && !s.gear.running) s.gear.start();
  const beat = (sound.now * clock.bpm / 60) / 4, b = Math.floor(beat); if (b === bar) return; bar = b; const c = CH[b % 4], t = sound.now + 0.05, len = 240 / clock.bpm;
  for (const s of spots.list) if (!s.gear.running || s.gear.info.id === 'homekeys') { const deep = s.i % 2; c.slice(deep, deep + 4).forEach((p, i) => { sound.noteOn(s.id, p, 0.7, t + i * 0.02); sound.noteOff(s.id, p, t + len * 0.9); }); }
}
function hush() { for (const s of spots.list) { s.gear.stop?.(); s.gear.running && s.gear.start?.(); } sound.quiet(); }
const wake = () => sound.start().then(async () => { sound.watchLevels(desk.levels); await meter.listen(sound.sum); }).catch((e) => console.error('No sound: ' + e)); let woken = null; const once = () => (woken ||= wake());
addEventListener('pointerdown', once, true); addEventListener('keydown', once, true); setInterval(() => { if (sound.ready) { clock.pump(0.1); band(); } }, 25);

const at = (p) => holder.localToWorld(new T.Vector3(...p)), turned = (d) => new T.Vector3(...d).transformDirection(holder.matrixWorld);
function go(sit = false) { const p = at([0.35, 0, 1.75]); using = null; robot.pose = robot.goal = null; fixed = null; robot.place(p.x, p.z, PLACE.rot + Math.PI); follow.gear = null; follow.mixT = follow.mix = 0; follow.yaw = PLACE.rot + 0.3; follow.pitch = 0.2; follow.snap(robot, room.groundY(p.x, p.z)); if (sit) use(); }
function use() { using = desk; const p = at([desk.stand.x, 0, desk.stand.z]); robot.goal = { x: p.x, z: p.z, heading: desk.stand.heading + PLACE.rot }; follow.enter(holder, desk.camera, 1.2); }
function leave() { if (!using) return; using.stop(); using = null; robot.goal = robot.pose = null; follow.leave(); }
const bar_ = document.getElementById('bar'), btn = (t, f, on) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { f(); view.focus(); }; b.on = on; bar_.append(b); return b; };
const picks = [btn('Use the desk', use, () => !!using), btn('Walk away', leave), btn('Music', () => { music = !music; if (!music) hush(); }, () => music), btn('Sound', () => sound.setMuted(!sound.muted), () => !sound.muted)].filter((b) => b.on);

const ray = new T.Raycaster(), ndc = new T.Vector2(), under = (x, y) => { ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ndc, camera); return using && pick(using, ray.ray); };
view.addEventListener('pointerdown', (e) => { view.setPointerCapture(e.pointerId); const c = under(e.clientX, e.clientY); hold = { x: e.clientX, y: e.clientY, c }; if (c) using.press(c.id); });
view.addEventListener('pointermove', (e) => { if (!hold) { const c = under(e.clientX, e.clientY); view.style.cursor = using ? (c ? 'pointer' : 'default') : 'grab'; desk.over(c?.id); return; } const dx = e.clientX - hold.x, dy = e.clientY - hold.y; hold.x = e.clientX; hold.y = e.clientY; if (hold.c) { if (['knob', 'slider'].includes(hold.c.kind)) using.turn(hold.c.id, (dx - dy) / 190, dx, dy); } else if (!using) follow.drag(dx, dy); });
view.addEventListener('pointerup', () => { if (hold?.c && using) using.release(hold.c.id); hold = null; }); view.addEventListener('wheel', (e) => { e.preventDefault(); if (!using) follow.zoom(e.deltaY); }, { passive: false });
const keys = new Set(), WALK = { KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', (e) => { if (e.code === 'Escape') return leave(); if (using) { if ((!e.repeat || using.repeats.includes(e.code)) && using.key(e.code, true)) e.preventDefault(); return; } if (WALK[e.code]) { keys.add(e.code); e.preventDefault(); } if (e.code === 'KeyE') { const p = at([0, 0, 0.8]); if (Math.hypot(p.x - robot.x, p.z - robot.z) < 1.35) use(); } }); addEventListener('keyup', (e) => { keys.delete(e.code); using?.key(e.code, false); });

const env = { ground: room.groundY, solids: room.solids, beat: null };
function tick(dt) {
  time += dt; let sx = 0, sy = 0; if (!using) for (const k of keys) { sx += WALK[k][0]; sy += WALK[k][1]; } const len = Math.hypot(sx, sy); if (len) { const fx = -Math.sin(follow.heading), fz = -Math.cos(follow.heading); robot.move.x = (fx * sy - fz * sx) / len; robot.move.z = (fz * sy + fx * sx) / len; robot.move.k = 1; } else robot.move.k = 0;
  if (using && (robot.pose || robot.goal?.done || robot.goal?.near < 0.3 || robot.goal?.t > 3.4)) { const h = using.hands, f = (o) => ({ ...o, p: at(o.p), dir: turned(o.dir), palm: turned(o.palm) }); robot.pose = { L: f(h.L), R: f(h.R), look: at(h.look) }; }
  clock.update(dt); spots.update(dt, null); robot.friend = using ? camera.position : null; robot.update(dt, env); if (!fixed) follow.update(dt, robot, room.groundY(robot.x, robot.z)); room.update(time, dt, 0); room.dust.high.value = post.h; shadows.update(dt, robot); sight.to.value.set(robot.x, 1, robot.z).applyMatrix4(camera.matrixWorldInverse); sight.k.value = fixed ? 0 : 1 - follow.mix;
  const t0 = performance.now(); desk.update(dt, camera.position); cost += (performance.now() - t0 - cost) * 0.05;
}
function draw() { picture.draw(time); document.getElementById('hint').textContent = using ? using.hint : 'Walk: WASD. Look: drag. Use the desk: E, or the button above. This page is silent until you press Sound.'; for (const b of picks) b.setAttribute('aria-pressed', String(b.on())); }
const size = () => picture.size(); addEventListener('resize', size);
let n = 0; function loop(now) { requestAnimationFrame(loop); if (manual || document.hidden) { last = 0; return; } const dt = Math.min(0.1, last ? (now - last) / 1000 : 1 / 60); last = now; tick(dt); draw(); if (!(n++ % 30)) document.getElementById('num').textContent = `${cost.toFixed(2)} ms processor for the desk`; }
go(q.has('sit')); tick(1 / 60); await picture.change(picture.wanted()); picture.apply(); draw(); requestAnimationFrame(loop);
window.look = { T, picture, want, desk, spots, sound, clock, meter, strips, sent, robot, follow, camera, renderer, post, scene, room, holder, tick, draw, go, use, leave, size, wake: once, band, hush, freeze(v = true) { manual = v; last = 0; }, step(sec, fps = 60) { const k = Math.max(1, Math.round(sec * fps)); for (let i = 0; i < k; i++) tick(1 / fps); draw(); },
  eye(p, t, fov = 46) { fixed = true; camera.fov = fov; camera.position.set(...p); camera.lookAt(...t); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }, get using() { return using; }, get cost() { return cost; }, set music(v) { music = v; } };
