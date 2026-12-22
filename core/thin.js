// Machines far away are drawn from a coarser copy: corners closer together than about one dot on the
// screen are melted into one, and what is smaller than that disappears by itself. Nothing in the machines
// has to know about it: only the shape of a mesh is exchanged, close up it is always the full one.
// The copies are made while the game runs, a little in each picture, and only for what is seen from afar.
import * as T from '../lib/three.module.min.js';

const CELLS = [0.004, 0.0075, 0.013]; // metres: how coarse the three copies are
const OWN = new Set(['position', 'normal', 'uv', 'color']);
const M = new T.Matrix4(), V = new T.Vector3(), S = new T.Vector3(), SEE = new T.Frustum(), AWAY = new T.Sphere(new T.Vector3(0, -1e4, 0), 0.1);

/** A copy of g with corners melted together on a grid of cx, cy, cz; or null when that saves too little. */
export function melt(g, cx, cy, cz, enough = 0.7) {
  const p = g.attributes.position, q = g.attributes.normal, uv = g.attributes.uv, col = g.attributes.color, ix = g.index, n = p.count, m = ix ? ix.count : n;
  if (!g.boundingBox) g.computeBoundingBox(); const lo = g.boundingBox.min, cells = new Map(), corners = new Map(), cellOf = new Int32Array(n), cornerOf = new Int32Array(n), sum = [], out = [];
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = (Math.round((x - lo.x) / cx) * 8192 + Math.round((y - lo.y) / cy)) * 8192 + Math.round((z - lo.z) / cz);
    let c = cells.get(key); if (c === undefined) { cells.set(key, c = sum.length); sum.push([0, 0, 0, 0]); } const s = sum[c]; s[0] += x; s[1] += y; s[2] += z; s[3]++; cellOf[i] = c;
    const known = len(q, i) > 0, nx = known ? q.getX(i) : 0, ny = known ? q.getY(i) : 1, nz = known ? q.getZ(i) : 0, ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), side = ax >= ay && ax >= az ? (nx > 0 ? 0 : 1) : ay >= az ? (ny > 0 ? 2 : 3) : nz > 0 ? 4 : 5;
    const paint = col ? Math.round(col.getX(i) * 7) * 64 + Math.round(col.getY(i) * 7) * 8 + Math.round(col.getZ(i) * 7) : 0, k = (c * 6 + side) * 512 + paint;
    let v = corners.get(k); if (v === undefined) { corners.set(k, v = out.length); out.push([c, 0, 0, 0, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0, 0, 0, 0, 0]); } const o = out[v]; o[1] += nx; o[2] += ny; o[3] += nz; if (col) { o[6] += col.getX(i); o[7] += col.getY(i); o[8] += col.getZ(i); } o[9]++; cornerOf[i] = v;
  }
  if (out.length > 65535) return null;
  const list = [], had = new Set();
  for (let i = 0; i < m; i += 3) {
    const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2, A = cellOf[a], C = cellOf[c], D = cellOf[b]; if (A === D || D === C || A === C) continue;
    let u = cornerOf[a], v = cornerOf[b], w = cornerOf[c]; while (u > v || u > w) { const t = u; u = v; v = w; w = t; } const key = (u * 65536 + v) * 65536 + w; if (had.has(key)) continue; had.add(key); list.push(u, v, w);
  }
  if (list.length > m * enough) return null;
  const P = new Float32Array(out.length * 3), N = new Float32Array(out.length * 3), U = uv && new Float32Array(out.length * 2), K = col && new Float32Array(out.length * 3);
  out.forEach((o, i) => { const s = sum[o[0]], l = Math.hypot(o[1], o[2], o[3]) || 1; P.set([s[0] / s[3], s[1] / s[3], s[2] / s[3]], i * 3); N.set([o[1] / l, o[2] / l, o[3] / l], i * 3); if (U) U.set([o[4], o[5]], i * 2); if (K) K.set([o[6] / o[9], o[7] / o[9], o[8] / o[9]], i * 3); });
  const h = new T.BufferGeometry(); h.setIndex(new T.BufferAttribute(new Uint16Array(list), 1)); h.setAttribute('position', new T.BufferAttribute(P, 3)); h.setAttribute('normal', new T.BufferAttribute(N, 3)); if (U) h.setAttribute('uv', new T.BufferAttribute(U, 2)); if (K) h.setAttribute('color', new T.BufferAttribute(K, 3));
  for (const k in g.attributes) if (g.attributes[k].isInstancedBufferAttribute) h.setAttribute(k, g.attributes[k]); // each copy's own glow and label: the same list
  h.boundingBox = g.boundingBox.clone(); if (!g.boundingSphere) g.computeBoundingSphere(); h.boundingSphere = g.boundingSphere.clone(); return h;
}

const len = (q, i) => Math.hypot(q.getX(i), q.getY(i), q.getZ(i));
// Robots bend, so their corners stay as they are: only a shorter list of triangles over the same corners is made
// (of the list that is for far away anyway), and never across two bones or two colours.
export function meltList(g, start, end, cell, ix = g.index.array) {
  const { position: p, normal: q, skinIndex: b, color: col } = g.attributes, cells = new Map(), of = new Map(), out = [], had = new Set();
  for (let k = start; k < end; k++) {
    const i = ix[k]; if (of.has(i)) continue; const x = p.getX(i), y = p.getY(i), z = p.getZ(i), paint = col ? Math.round(col.getX(i) * 7) * 64 + Math.round(col.getY(i) * 7) * 8 + Math.round(col.getZ(i) * 7) : 0;
    const key = (((Math.round(x / cell) + 2048) * 4096 + Math.round(y / cell) + 2048) * 4096 + Math.round(z / cell) + 512) * 65536 + (b ? b.getX(i) : 0) * 512 + paint; let c = cells.get(key); if (!c) cells.set(key, c = { x: 0, y: 0, z: 0, all: [], pick: -1 }); c.x += x; c.y += y; c.z += z; c.all.push(i); of.set(i, c);
  }
  for (const c of cells.values()) { let best = Infinity; const n = c.all.length; for (const i of c.all) { const d = Math.hypot(p.getX(i) - c.x / n, p.getY(i) - c.y / n, p.getZ(i) - c.z / n); if (d < best && len(q, i) > 0.5) { best = d; c.pick = i; } } if (c.pick < 0) c.pick = c.all[0]; } // the tip of a leaf has corners without a direction: never those
  for (let k = start; k < end; k += 3) {
    let u = of.get(ix[k]).pick, v = of.get(ix[k + 1]).pick, w = of.get(ix[k + 2]).pick; if (u === v || v === w || u === w) continue;
    while (u > v || u > w) { const t = u; u = v; v = w; w = t; } const key = (u * 65536 + v) * 65536 + w; if (had.has(key)) continue; had.add(key); out.push(u, v, w);
  }
  return out;
}

const known = new WeakMap(), seen = new WeakSet(); // mesh -> what is known about it; rows that are left out when out of sight
function look(o) {
  const g = o.geometry, p = g.attributes.position, n = (g.index ? g.index.count : p.count) / 3 * (o.isInstancedMesh ? o.count : 1);
  let bad = n < 500 || p.usage !== T.StaticDrawUsage || p.version > 1 || Array.isArray(o.material) || o.isSkinnedMesh || o.userData.lod || g.isInstancedBufferGeometry || g.groups.length > 0 || !g.attributes.normal || g.drawRange.start > 0 || g.drawRange.count !== Infinity || Object.keys(g.morphAttributes).length > 0;
  for (const k in g.attributes) if (!OWN.has(k) && !g.attributes[k].isInstancedBufferAttribute) bad = true;
  if (bad) return { skip: true, full: g, made: [], at: 0 };
  // how large it really is: the size of the group, times the largest of its copies, for each direction
  o.updateWorldMatrix(true, false); S.setFromMatrixScale(o.matrixWorld); const k = [0, 0, 0], box = new T.Box3();
  if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); V.setFromMatrixScale(M); k[0] = Math.max(k[0], V.x); k[1] = Math.max(k[1], V.y); k[2] = Math.max(k[2], V.z); } o.computeBoundingBox(); box.copy(o.boundingBox); } else { k.fill(1); if (!g.boundingBox) g.computeBoundingBox(); box.copy(g.boundingBox); }
  return { full: g, version: p.version, scale: [k[0] * S.x || 1, k[1] * S.y || 1, k[2] * S.z || 1], box: box.applyMatrix4(o.matrixWorld), made: [], at: 0 };
}

export class Thin {
  /** places: the places of all stations; whatever stands in their holders is looked after, gear that comes later too */
  constructor(places) { this.places = places; this.sets = new Map(); this.rows = []; this.turn = 0; }
  /** list: the meshes core/detail.js looks after; the ones of robots get two more lists of triangles, one mesh in each picture */
  robots(list) {
    for (const m of list) {
      const L = m.userData.lod; if (!m.isSkinnedMesh || L.minis || !L.farEnd || m.geometry.attributes.position.count > 65535) continue;
      const g = m.geometry, end = L.farEnd[L.farEnd.length - 1], lists = CELLS.slice(0, 2).map((c) => meltList(g, L.near, end, c * 1.2)), old = g.index.array, I = new old.constructor(old.length + lists[0].length + lists[1].length); let at = old.length; I.set(old);
      if (m.userData.at) { m.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 1.7); m.frustumCulled = true; } // out of sight with outstretched arms
      L.minis = lists.map((l, i) => { I.set(l, at); at += l.length; return { cell: CELLS[i] * 1.2, start: at - l.length, count: l.length }; }); g.setIndex(new T.BufferAttribute(I, 1)); return;
    }
  }
  scan(holder) {
    const list = [], all = [];
    holder.traverse((o) => {
      if (o.isInstancedMesh && !o.frustumCulled && !seen.has(o)) all.push(o);
      if (!o.isMesh || !o.geometry?.attributes.position) return; let s = known.get(o);
      if (s && !s.skip && s.full.attributes.position.version > Math.max(1, s.version)) { o.geometry = s.full; s = null; } // its shape changes while it runs: hands off
      if (!s || (o.geometry !== s.full && !s.made.includes(o.geometry))) known.set(o, s = look(o));
      if (!s.skip) list.push(o, s);
    });
    this.sets.set(holder, list); if (!all.length) return;
    // Rows of knobs and keys were always drawn, also behind the player's back. Now they count as being as large
    // as the whole machine and half a metre more, so that nothing that slides or hops is lost at the edge.
    const box = new T.Box3(), b = new T.Box3(), ball = new T.Sphere(); for (const s of [...list]) if (s.box) box.union(s.box);
    for (const o of all) { o.updateWorldMatrix(true, false); if (!o.boundingBox) o.computeBoundingBox(); box.union(b.copy(o.boundingBox).applyMatrix4(o.matrixWorld)); }
    if (box.isEmpty()) return; box.getBoundingSphere(ball); ball.radius += 0.5;
    const room = box.clone().expandByScalar(0.4);
    for (const o of all) { seen.add(o); o.boundingSphere = ball.clone().applyMatrix4(M.copy(o.matrixWorld).invert()); o.frustumCulled = true; 
      b.copy(o.boundingBox).applyMatrix4(o.matrixWorld); const own = holder.userData.moves || b.min.y < -1 ? room : b.clone().expandByScalar(0.25); // copies parked under the floor may turn up anywhere on the machine
      this.rows.push({ o, ball: o.boundingSphere, room: own });
    }
  }
  /** Before the still shadows are drawn: nothing may be missing. */
  all() { for (const r of this.rows) r.o.boundingSphere = r.ball; }
  /** dot: how large one dot on the screen is, one metre away; k: how many dots may melt into one */
  update(camera, dot, k, still) {
    // Where the lamps' shadows are kept (still), only the eye looks: the box fits a long wall better than a ball.
    if (still) { camera.updateMatrixWorld(); SEE.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); let last = null, inside = true; for (const r of this.rows) { if (r.room !== last) inside = SEE.intersectsBox(last = r.room); r.o.boundingSphere = inside ? r.ball : AWAY; } } else if (this.still) this.all();
    this.still = still;
    const P = this.places, h = P[++this.turn % P.length]?.holder; if (h && (!this.sets.has(h) || this.turn % 4 === 0)) this.scan(h);
    const till = performance.now() + 1.5; let time = true;
    for (const list of this.sets.values()) for (let i = 0; i < list.length; i += 2) {
      const o = list[i], s = list[i + 1], cell = Math.max(0.3, s.box.distanceToPoint(camera.position)) * dot * k; let want = 0; while (want < 3 && cell > CELLS[want] * (s.at > want ? 0.92 : 1)) want++;
      if (want === s.at) continue;
      if (want && s.made[want - 1] === undefined) { if (!time) continue; const c = CELLS[want - 1]; s.made[want - 1] = melt(s.full, c / s.scale[0], c / s.scale[1], c / s.scale[2]); time = performance.now() < till; }
      let g = s.full; for (let w = want; w > 0; w--) if (s.made[w - 1]) { g = s.made[w - 1]; break; } o.geometry = g; s.at = want;
    }
  }
}
