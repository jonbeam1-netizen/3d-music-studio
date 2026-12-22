// Only for tests: up to three extra robots in the room, and the see-through rules at work without
// touching main.js. In the page: const t = await (await import('./robot/test-friends.js')).friends(__studio, 3)
import * as T from '../lib/three.module.min.js';
import { Robot } from './robot.js';
import { Way } from './clear.js';
import { centre } from '../gear/gear.js';

export function friends(studio, n = 3, colors = ['#d9694a', '#e0b13c', '#7a62b5']) {
  const { scene, follow, camera, robot, room } = studio, way = new Way(), list = [], env = { ground: room.groundY, solids: null, beat: null }, t = { list, way, mouse: null, on: true };
  for (let i = 0; i < Math.min(3, n); i++) { const r = new Robot(11 + i); scene.add(r.object); r.useEnv(scene.environment); r.setColor(colors[i]); r.place(-1 + i, 1.5, 0); list.push(r); }
  const step = follow.update.bind(follow);
  follow.update = (dt, ...a) => {
    step(dt, ...a); for (const r of list) r.update(dt, env); if (!t.on) return;
    const g = studio.using; let see = null, mouse = null;
    if (g) { const b = new T.Box3().setFromObject(g.group), c = b.getCenter(new T.Vector3()); see = [c, ...[[0, 0], [0, 1], [1, 0], [1, 1]].map(([x, z]) => new T.Vector3(x ? b.max.x : b.min.x, c.y, z ? b.max.z : b.min.z).lerp(c, 0.15))]; const m = t.mouse && g.by[t.mouse]; if (m) mouse = centre(g, m); }
    way.update(dt, { eye: camera.position, me: robot, others: list, see, mouse, busy: !!g?.running, close: g ? 0 : Math.max(0, Math.min(1, (follow.squeeze - 0.45) / 0.4)) });
  };
  return t;
}
