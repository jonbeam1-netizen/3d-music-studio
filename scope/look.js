// A page to look at the scopes in the real room, with the real camera and robot. The music is worked out
// here in numbers only: this page has no sound output at all.
import * as T from '../lib/three.module.min.js';
import { Picture } from '../core/picture.js';
import { makeEnv } from '../core/envmap.js';
import { setAnisotropy } from '../core/textures.js';
import { buildRoom } from '../world/room.js';
import { FollowCamera } from '../camera/follow.js';
import { sight } from '../core/materials.js';
import { pick } from '../gear/gear.js';
import { Robot } from '../robot/robot.js';
import { Scopes } from './scopes.js';
import { Band } from './band.js';

const q = new URLSearchParams(location.search), view = document.getElementById('view'), renderer = new T.WebGLRenderer({ canvas: view, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.info.autoReset = false; setAnisotropy(8);
const scene = new T.Scene(); scene.background = new T.Color('#0c0808'); scene.environment = makeEnv(renderer); scene.environmentIntensity = 0.6;
const camera = new T.PerspectiveCamera(46, 1, 0.06, 40), room = await buildRoom(scene), scopes = new Scopes({ scene, materials: room.materials, ground: room.groundY, remember: false }); scopes.solids(room.solids);
const robot = new Robot(3); scene.add(robot.object); robot.useEnv(scene.environment); const want = { quality: 'high', sharp: 1, corner: true, walkers: true, glow: 1, bright: 1, warm: 1, detail: 1 }, picture = new Picture({ renderer, scene, camera, room, robots: [robot], want }), { shadows, post } = picture, follow = new FollowCamera(camera, room.solids);
const band = new Band(scopes.feed); let using = null, time = 0, manual = false, last = 0, hold = null, fixed = null, music = true;
if (q.has('bare')) document.head.append(Object.assign(document.createElement('style'), { textContent: '#bar,#num{display:none}' }));
if (q.get('quality')) scopes.setQuality(q.get('quality'));

const world = (s, p) => s.holder.localToWorld(new T.Vector3(...p)), turned = (s, d) => new T.Vector3(...d).transformDirection(s.holder.matrixWorld);
function go(i, sit = false) { const s = scopes.list[i], p = world(s, [0.25, 0, 1.15]); using = null; robot.pose = null; robot.goal = null; fixed = null; robot.place(p.x, p.z, s.place.rot + Math.PI); follow.gear = null; follow.mixT = follow.mix = 0; follow.yaw = s.place.rot + 0.25; follow.pitch = 0.16; follow.snap(robot, room.groundY(p.x, p.z)); if (sit) use(s); }
function use(s) { using = s; const g = s.gear, at = world(s, [g.stand.x, 0, g.stand.z]); robot.goal = { x: at.x, z: at.z, heading: g.stand.heading + s.place.rot }; follow.enter(s.holder, g.camera, 1.2); }
function leave() { if (!using) return; using.gear.letGo(); using = null; robot.goal = robot.pose = null; follow.leave(); }
const bar = document.getElementById('bar'), btn = (t, f, on) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { f(); view.focus(); }; b.on = on; bar.append(b); return b; };
const picks = scopes.list.map((s, i) => btn(s.gear.info.short, () => go(i, true), () => using === s)); btn('Walk away', leave); picks.push(btn('Music', () => { music = !music; }, () => music)); for (const l of ['low', 'medium', 'high']) picks.push(btn(l, () => scopes.setQuality(l), () => scopes.level === l));

const ray = new T.Raycaster(), ndc = new T.Vector2(), under = (x, y) => { ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ndc, camera); return using && pick(using.gear, ray.ray); };
view.addEventListener('pointerdown', (e) => { view.setPointerCapture(e.pointerId); const c = under(e.clientX, e.clientY); hold = { x: e.clientX, y: e.clientY, c }; if (c) using.gear.press(c.id); });
view.addEventListener('pointermove', (e) => { if (!hold) { view.style.cursor = using ? (under(e.clientX, e.clientY) ? 'pointer' : 'default') : 'grab'; return; } const dx = e.clientX - hold.x, dy = e.clientY - hold.y; hold.x = e.clientX; hold.y = e.clientY; if (hold.c) { if (hold.c.kind === 'knob') using.gear.turn(hold.c.id, (dx - dy) / 190, dx, dy); } else if (!using) follow.drag(dx, dy); });
view.addEventListener('pointerup', () => { if (hold?.c && using) using.gear.release(hold.c.id); hold = null; }); view.addEventListener('wheel', (e) => { e.preventDefault(); if (!using) follow.zoom(e.deltaY); }, { passive: false });
const keys = new Set(), WALK = { KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', (e) => { if (e.code === 'Escape') return leave(); if (using) { if (!e.repeat && using.gear.key(e.code, true)) e.preventDefault(); return; } if (WALK[e.code]) { keys.add(e.code); e.preventDefault(); } if (e.code === 'KeyE') { const s = scopes.near(robot.x, robot.z); if (s) use(s); } }); addEventListener('keyup', (e) => { keys.delete(e.code); using?.gear.key(e.code, false); });

const env = { ground: room.groundY, solids: room.solids, beat: null };
function tick(dt) {
  time += dt; let sx = 0, sy = 0; if (!using) for (const k of keys) { sx += WALK[k][0]; sy += WALK[k][1]; } const len = Math.hypot(sx, sy); if (len) { const fx = -Math.sin(follow.heading), fz = -Math.cos(follow.heading); robot.move.x = (fx * sy - fz * sx) / len; robot.move.z = (fz * sy + fx * sx) / len; robot.move.k = 1; } else robot.move.k = 0;
  if (using && (robot.pose || robot.goal?.done || robot.goal?.near < 0.3 || robot.goal?.t > 3.4)) { const h = using.gear.hands, f = (o) => ({ ...o, p: world(using, o.p), dir: turned(using, o.dir), palm: turned(using, o.palm) }); robot.pose = { L: f(h.L), R: f(h.R), look: world(using, h.look) }; }
  robot.friend = using ? camera.position : null; robot.update(dt, env); if (!fixed) follow.update(dt, robot, room.groundY(robot.x, robot.z)); room.update(time, dt, 0); room.dust.high.value = post.h; shadows.update(dt, robot); sight.to.value.set(robot.x, 1, robot.z).applyMatrix4(camera.matrixWorldInverse); sight.k.value = fixed ? 0 : 1 - follow.mix;
  if (music) band.play(dt);
}
function draw(dt) { scopes.draw(renderer, camera, dt, using); picture.draw(time); document.getElementById('hint').textContent = using ? using.gear.hint : 'Walk: WASD. Look: drag. Use a scope: E, or the buttons above. This page is silent.'; for (const b of picks) b.setAttribute('aria-pressed', String(b.on())); }
const size = () => picture.size(); addEventListener('resize', size);
let n = 0; function loop(now) { requestAnimationFrame(loop); if (manual || document.hidden) { last = 0; return; } const dt = Math.min(0.1, last ? (now - last) / 1000 : 1 / 60); last = now; tick(dt); draw(dt); if (!(n++ % 30)) document.getElementById('num').textContent = `${scopes.drawn} scopes drawn, ${scopes.cost.toFixed(2)} ms processor`; }
go(+(q.get('at') || 0), q.has('sit')); tick(1 / 60); await picture.change(picture.wanted()); picture.apply(); draw(1 / 60); requestAnimationFrame(loop);
window.look = { T, scopes, robot, follow, camera, renderer, post, scene, room, band, tick, draw, go, use, leave, size, freeze(v = true) { manual = v; last = 0; }, step(sec, fps = 60) { const n = Math.max(1, Math.round(sec * fps)); for (let i = 0; i < n; i++) { tick(1 / fps); draw(1 / fps); } },
  eye(p, t, fov = 46) { fixed = true; camera.fov = fov; camera.position.set(...p); camera.lookAt(...t); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }, get using() { return using; }, set music(v) { music = v; } };
