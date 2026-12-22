// Saves work on what is far away: rounded edges get fewer triangles, and things smaller than a dot
// on the screen are left out. Batch.build (core/geo.js) prepares both in one list of triangles.
import * as T from '../lib/three.module.min.js';

import { meltList } from './thin.js';

const lean = new WeakMap(), COARSE = 0.009;
/** Fewer triangles over the same corners of a shape, or null if there is nothing to save. */
export function leaner(g) {
  if (lean.has(g)) return lean.get(g);
  const P = g.parameters || {}, out = []; let grid = null;
  if (g.type === 'BoxGeometry' && P.widthSegments === 3) box(g, out);
  else if (g.type === 'SphereGeometry' && P.widthSegments >= 8) grid = [P.widthSegments, P.heightSegments, 2, 2, (c, r) => r * (P.widthSegments + 1) + c];
  else if (g.type === 'TubeGeometry' && P.tubularSegments >= 8) grid = [P.tubularSegments, P.radialSegments, 2, P.radialSegments >= 6 ? 2 : 1, (c, r) => c * (P.radialSegments + 1) + r];
  else if (g.type === 'TorusGeometry' && P.tubularSegments >= 12) grid = [P.tubularSegments, P.radialSegments, 2, P.radialSegments >= 6 ? 2 : 1, (c, r) => r * (P.tubularSegments + 1) + c];
  else if (g.type === 'LatheGeometry' && P.segments >= 12) grid = [P.segments, P.points.length - 1, 2, 1, (c, r) => c * P.points.length + r];
  if (grid) {
    const [nc, nr, sc, sr, at] = grid;
    for (let c = 0; c < nc; c += sc) for (let r = 0; r < nr; r += sr) { const c1 = Math.min(nc, c + sc), r1 = Math.min(nr, r + sr); tri(g, out, at(c, r), at(c1, r), at(c, r1)); tri(g, out, at(c1, r), at(c1, r1), at(c, r1)); }
  }
  const have = g.index ? g.index.count : g.attributes.position.count, got = out.length && out.length < have * 0.8 ? out : null; lean.set(g, got); return got;
}
const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3();
function tri(g, out, i, j, k) { // the right way round, and nothing without a size
  const p = g.attributes.position, q = g.attributes.normal;
  a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, j).sub(a); c.fromBufferAttribute(p, k).sub(a); b.cross(c); if (b.lengthSq() < 1e-18) return;
  n.set(q.getX(i) + q.getX(j) + q.getX(k), q.getY(i) + q.getY(j) + q.getY(k), q.getZ(i) + q.getZ(j) + q.getZ(k)); b.dot(n) >= 0 ? out.push(i, j, k) : out.push(i, k, j);
}
function box(g, out) { // six flat sides, twelve slanted edges, eight corners
  const p = g.attributes.position, q = g.attributes.normal, at = {}; // side + corner -> the inner corner of that side
  for (let f = 0; f < 6; f++) for (const r of [1, 2]) for (const s of [1, 2]) {
    const i = f * 16 + r * 4 + s, N = [q.getX(i), q.getY(i), q.getZ(i)], side = N.map(Math.abs).indexOf(Math.max(...N.map(Math.abs)));
    at[side + ':' + [p.getX(i), p.getY(i), p.getZ(i)].map((v) => (v > 0 ? 1 : 0)).join('')] = i;
  }
  const bit = (k, u, v, x, y) => { const o = [0, 0, 0]; o[u] = x; o[v] = y; return o; };
  for (let k = 0; k < 3; k++) for (const s of [0, 1]) { const u = (k + 1) % 3, v = (k + 2) % 3, w = (x, y) => { const o = bit(k, u, v, x, y); o[k] = s; return at[k + ':' + o.join('')]; }; tri(g, out, w(0, 0), w(1, 0), w(0, 1)); tri(g, out, w(1, 0), w(1, 1), w(0, 1)); }
  for (let k = 0; k < 3; k++) { const u = (k + 1) % 3, v = (k + 2) % 3; for (const x of [0, 1]) for (const y of [0, 1]) { const w = (side, e) => { const o = bit(k, u, v, x, y); o[k] = e; return at[side + ':' + o.join('')]; }; tri(g, out, w(u, 0), w(u, 1), w(v, 0)); tri(g, out, w(u, 1), w(v, 1), w(v, 0)); } }
  for (const x of [0, 1]) for (const y of [0, 1]) for (const z of [0, 1]) { const o = '' + x + y + z; tri(g, out, at['0:' + o], at['1:' + o], at['2:' + o]); }
}

// A big piece of the room reaches from the player's feet to the far wall. So each single thing in it is taken
// fine or simple by its own distance: the list of triangles is put together anew when the camera has moved on.
function mixed(m) { const g = m.geometry, L = m.userData.lod; L.src = g.index.array; L.now = L.src.slice(0, L.near); g.setIndex(new T.BufferAttribute(L.now, 1).setUsage(T.DynamicDrawUsage)); g.setDrawRange(0, L.near); }
/** without eye: everything in full. from: metres after which the simple shape is enough; per: size of a dot one metre away */
function fill(m, eye, from, per, melt = 0) {
  const g = m.geometry, L = m.userData.lod, { src, now, sizes, nearEnd, farEnd, mid } = L; let n = 0;
  if (!eye) { now.set(src.subarray(0, L.near)); n = L.near; L.from = null; }
  else for (let i = 0; i < sizes.length; i++) {
    const d = Math.max(0.3, Math.hypot(mid[i * 4] - eye.x, mid[i * 4 + 1] - eye.y, mid[i * 4 + 2] - eye.z) - mid[i * 4 + 3]); if (sizes[i] < d * per) continue;
    if (d * melt > COARSE && i < (L.done || 0)) { for (let k = i ? L.endC[i - 1] : 0, e = L.endC[i]; k < e; k++) now[n++] = L.coarse[k]; continue; }
    const far = d > from, ends = far ? farEnd : nearEnd; for (let k = i ? ends[i - 1] : far ? L.near : 0, e = ends[i]; k < e; k++) now[n++] = src[k];
  }
  g.index.clearUpdateRanges(); g.index.addUpdateRange(0, n); g.index.needsUpdate = true; g.setDrawRange(0, n);
}

/** The third shape of each thing, for the other end of the studio: made one after the other, until the time is up. */
function coarser(m, till) {
  const g = m.geometry, L = m.userData.lod, n = L.sizes.length; if (!L.coarse) { L.done = 0; L.coarse = new L.src.constructor(L.farEnd[n - 1] - L.near); L.endC = new Uint32Array(n); }
  while (L.done < n) { const i = L.done, a = i ? L.farEnd[i - 1] : L.near, at = i ? L.endC[i - 1] : 0, list = L.farEnd[i] - a > 36 ? meltList(g, a, L.farEnd[i], COARSE, L.src) : L.src.subarray(a, L.farEnd[i]); L.coarse.set(list, at); L.endC[i] = at + list.length; L.done++; if (performance.now() > till) return; }
  L.from = null; // all there: put the list together with them
}

export class Detail {
  constructor(group) { this.list = []; this.small = []; this.seek(group); this.k = 1; this.dot = 1; this.melt = 1; }
  /** at: for things that move, an object with x and z */
  seek(group, at = null) { group.traverse((o) => { if (o.isMesh && o.userData.lod) { o.geometry.computeBoundingBox(); o.userData.at = at; if (!at && !o.isSkinnedMesh && o.userData.lod.mid && o.userData.lod.near > 9000) mixed(o); this.list.push(o); } }); }
  /** A machine that stands still: rows of knobs, keys and lamps are left out once each is only a few dots big. */
  machine(group, at) { this.seek(group, at); group.traverse((o) => { if (!o.isInstancedMesh || o.count < 2) return; o.geometry.computeBoundingSphere(); this.small.push({ o, at, size: 2 * o.geometry.boundingSphere.radius }); }); }
  /** Everything in full, for drawing the still shadows. */
  all() { for (const s of this.small) s.o.visible = true; for (const m of this.list) m.userData.lod.now ? fill(m) : m.geometry.setDrawRange(0, m.userData.lod.near); }
  /** k: how far things stay fine; dot: size in screen dots below which a thing is left out */
  update(camera, high) { // what core/floors.js leaves out of this picture costs nothing here either
    const per = 2 * Math.tan(camera.fov * Math.PI / 360) / high * this.dot;
    for (const s of this.small) s.o.visible = s.size > Math.hypot(s.at.x - camera.position.x, s.at.z - camera.position.z) * per * (s.o.visible ? 3.6 : 4);
    if (this.melt > 0.7) { const m = this.list.find((q) => q.userData.lod.now && !(q.userData.lod.done >= q.userData.lod.sizes.length)); if (m) coarser(m, performance.now() + 1.5); }
    let turn = 2; // big pieces of the room: at most two in one picture
    for (const m of this.list) {
      if (!m.visible || m.parent?.visible === false) continue;
      if (m.userData.lod.now) {
        const L = m.userData.lod, f = L.from, c = camera.position, far = m.geometry.boundingBox.distanceToPoint(c); if (!m.userData.shell) m.renderOrder = 1 + Math.min(30, Math.max(0.3, far));
        if (turn && (!f || f.k !== this.k || Math.abs(f.per / per - 1) > 0.05 || Math.hypot(f.x - c.x, f.y - c.y, f.z - c.z) > 0.4 + 0.12 * far)) { turn--; fill(m, c, 4.6 * this.k, per, per / this.dot * this.melt); L.from = { x: c.x, y: c.y, z: c.z, k: this.k, per }; }
        continue;
      }
      const L = m.userData.lod, at = m.userData.at; if (at?.bones && m.boundingSphere) m.boundingSphere.center.y = at.bones.pelvis.position.y + 0.1; // robots go downstairs
      const d = Math.max(0.3, at ? Math.hypot(at.x - camera.position.x, at.z - camera.position.z) - 0.3 : m.geometry.boundingBox.distanceToPoint(camera.position)), least = d * per;
      if (!m.userData.shell && !at) m.renderOrder = 1 + Math.min(30, d); // near things first, so what they cover is never worked out
      if (L.minis && at) { const w = d * per / this.dot * this.melt, k = w > L.minis[1].cell ? 1 : w > L.minis[0].cell ? 0 : -1; if (k >= 0) { m.geometry.setDrawRange(L.minis[k].start, L.minis[k].count); continue; } } // core/thin.js
      L.far = d > (L.far ? 4.2 : 4.6) * this.k * (at ? 0.6 : 1); // machines and robots have more in them than the furniture
      let lo = 0, hi = L.sizes.length; while (lo < hi) { const q = (lo + hi) >> 1; L.sizes[q] >= least ? lo = q + 1 : hi = q; } // sizes go from large to small
      const ends = L.far ? L.farEnd : L.nearEnd, start = L.far ? L.near : 0; m.geometry.setDrawRange(start, lo ? ends[lo - 1] - start : 0);
    }
  }
}
