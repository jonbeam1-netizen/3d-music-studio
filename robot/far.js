// The robot from far away: the same corners, fewer triangles. Every shape keeps only as many sides
// as it needs to stay within a millimetre of its real outline, so nobody sees it change.
// core/detail.js picks near or far; the shadow of a robot always uses far.
const TOL = 0.0009;
const sides = (r, least) => Math.max(least, Math.ceil(Math.PI / Math.acos(Math.max(0, 1 - TOL / Math.max(r, TOL)))));
/** `want` places spread over 0..n */
const some = (n, want) => { const k = Math.min(n, Math.max(1, want)), out = []; for (let i = 0; i <= k; i++) out.push(Math.round(i * n / k)); return out; };

/** size: how much bigger the shape is drawn than it was made */
function lighter(g, size) {
  const P = g.parameters || {}, out = [], p = g.attributes.position, q = g.attributes.normal; if (!g.boundingSphere) g.computeBoundingSphere();
  const tri = (i, j, k) => { // the right way round, and nothing without a size
    const ax = p.getX(i), ay = p.getY(i), az = p.getZ(i), bx = p.getX(j) - ax, by = p.getY(j) - ay, bz = p.getZ(j) - az, cx = p.getX(k) - ax, cy = p.getY(k) - ay, cz = p.getZ(k) - az, x = by * cz - bz * cy, y = bz * cx - bx * cz, z = bx * cy - by * cx;
    if (x * x + y * y + z * z < 1e-18) return; x * (q.getX(i) + q.getX(j) + q.getX(k)) + y * (q.getY(i) + q.getY(j) + q.getY(k)) + z * (q.getZ(i) + q.getZ(j) + q.getZ(k)) >= 0 ? out.push(i, j, k) : out.push(i, k, j);
  };
  const grid = (cols, rows, at) => { for (let a = 1; a < cols.length; a++) for (let b = 1; b < rows.length; b++) { const c = cols[a - 1], d = cols[a], e = rows[b - 1], f = rows[b]; tri(at(c, e), at(d, e), at(c, f)); tri(at(d, e), at(d, f), at(c, f)); } };
  const biggest = () => { let r = 0; for (const v of P.points) r = Math.max(r, v.x); return r * size; };
  if (g.type === 'CylinderGeometry' && P.heightSegments === 1) {
    const n = P.radialSegments, r = Math.max(P.radiusTop, P.radiusBottom) * size, c = some(n, sides(r, 5)); grid(c, [0, 1], (x, y) => y * (n + 1) + x);
    let at = 2 * (n + 1); if (!P.openEnded) for (const [k, rad] of [[0, P.radiusTop], [1, P.radiusBottom]]) if (rad > 0) { if (r > 0.0105 || P.height * size < 0.02) for (let i = 2; i < c.length - 1; i++) tri(at + n + c[0], at + n + c[i - 1], at + n + c[i]); at += 2 * n + 1; } // thin rods end inside something else
  } else if (g.type === 'SphereGeometry') {
    const r = g.boundingSphere.radius * size, c = Math.ceil(sides(r, 6) * (r > 0.05 ? 1.4 : 1)); grid(some(P.widthSegments, c), some(P.heightSegments, Math.max(4, Math.ceil(c * (P.thetaLength ?? Math.PI) / Math.PI / 1.4))), (x, y) => y * (P.widthSegments + 1) + x);
  } else if (g.type === 'TorusGeometry') grid(some(P.tubularSegments, sides(P.radius * size, 8)), some(P.radialSegments, sides(P.tube * size, 4)), (x, y) => y * (P.tubularSegments + 1) + x);
  else if (g.type === 'TubeGeometry') grid(some(P.tubularSegments, P.tubularSegments > 100 ? P.tubularSegments : Math.ceil(P.tubularSegments / 2)), some(P.radialSegments, sides(P.radius * size, 4)), (x, y) => x * (P.radialSegments + 1) + y);
  else if (g.type === 'LatheGeometry') grid(some(P.segments, sides(biggest(), 6)), P.points.map((_, i) => i), (x, y) => x * P.points.length + y);
  else if (P.grid) grid(some(P.grid[0], P.far[0]), some(P.grid[1], P.far[1]), P.at);
  const have = g.index ? g.index.count : p.count; return out.length && out.length < have ? out : null; // null: as it is
}

// Big rounded shapes carry others on their skin (the frame of the face, the belt): those keep more, or the others would sink in.
/** meshes: made by batch.build; every one gets a new, shorter list for far away. */
export function makeFar(batch, meshes) {
  for (const [name, mesh] of Object.entries(meshes)) {
    const parts = [...batch.parts.get(name)].sort((a, b) => b.size - a.size), g = mesh.geometry, L = mesh.userData.lod, near = Array.from(g.index.array.subarray(0, L.near)), far = []; let vo = 0;
    parts.forEach((q, i) => {
      const e = q.m.elements, list = lighter(q.geo, Math.hypot(e[0], e[1], e[2])), big = q.size > 0.15 && name !== 'cloth' && /Sphere|Tube/.test(q.geo.type), lean = big || !q.lean ? list : !list || q.lean.length < list.length ? q.lean : list, start = i ? L.nearEnd[i - 1] : 0;
      if (lean) for (const v of lean) far.push(vo + v); else for (let k = start; k < L.nearEnd[i]; k++) far.push(near[k]);
      L.farEnd[i] = L.near + far.length; vo += q.geo.attributes.position.count;
    });
    const I = new (g.index.array.constructor)(near.length + far.length); I.set(near); I.set(far, near.length); g.index.array = I; g.index.count = I.length;
    shadowFar(mesh);
  }
}
/** A shadow is soft anyway: it is always drawn with the short list. */
export function shadowFar(mesh) {
  const g = mesh.geometry, L = mesh.userData.lod, end = L.farEnd[L.farEnd.length - 1] - L.near; let a = 0, b = 0;
  mesh.onBeforeShadow = () => { a = g.drawRange.start; b = g.drawRange.count; g.setDrawRange(L.near, end); }; mesh.onAfterShadow = () => g.setDrawRange(a, b);
}
