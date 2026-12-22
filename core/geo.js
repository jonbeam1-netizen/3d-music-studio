// Shapes made in code, and a "batch" that melts many small shapes into one mesh per material.
import * as T from '../lib/three.module.min.js';
import { clamp } from './util.js';
import { leaner } from './detail.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// Box with soft edges. UVs are in metres, u runs along the longest side (wood grain follows it).
export function rbox(w, h, d, r = 0.01, seg = 1, grain) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const n = 2 * seg + 1;
  const g = new T.BoxGeometry(1, 1, 1, n, n, n);
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  const half = [w / 2, h / 2, d / 2];
  const size = [w, h, d];
  const long = grain ?? size.indexOf(Math.max(w, h, d));
  const place = (t, hf) => { // t in -0.5..0.5 on an even grid -> position, dense near the edges
    const i = Math.round((t + 0.5) * n);
    if (i <= seg) return -(hf - r) - r * Math.tan((Math.PI / 4) * (1 - i / seg));
    return (hf - r) + r * Math.tan((Math.PI / 4) * ((i - seg - 1) / seg));
  };
  const p = [0, 0, 0], q = [0, 0, 0];
  for (let i = 0; i < pos.count; i++) {
    for (let k = 0; k < 3; k++) p[k] = place(pos.getComponent(i, k), half[k]);
    let l = 0;
    for (let k = 0; k < 3; k++) { q[k] = p[k] - clamp(p[k], -(half[k] - r), half[k] - r); l += q[k] * q[k]; }
    l = Math.sqrt(l) || 1;
    const face = Math.abs(nor.getX(i)) > 0.5 ? 0 : Math.abs(nor.getY(i)) > 0.5 ? 1 : 2;
    for (let k = 0; k < 3; k++) {
      q[k] /= l;
      p[k] = clamp(p[k], -(half[k] - r), half[k] - r) + q[k] * r;
      pos.setComponent(i, k, p[k]); nor.setComponent(i, k, q[k]);
    }
    let a = long, b;
    if (face === long) { a = (long + 1) % 3; b = (long + 2) % 3; } else b = 3 - face - long;
    uv.setXY(i, p[a], p[b]);
  }
  return g;
}

// A plain board without soft edges (12 triangles), for places nobody sees up close. UVs like rbox.
export function plank(w, h, d) {
  const g = new T.BoxGeometry(w, h, d), n = g.attributes.normal, p = g.attributes.position, uv = g.attributes.uv, size = [w, h, d], long = size.indexOf(Math.max(w, h, d));
  for (let i = 0; i < p.count; i++) { const f = Math.abs(n.getX(i)) > 0.5 ? 0 : Math.abs(n.getY(i)) > 0.5 ? 1 : 2; let a = long, b; if (f === long) { a = (long + 1) % 3; b = (long + 2) % 3; } else b = 3 - f - long; uv.setXY(i, p.getComponent(i, a), p.getComponent(i, b)); }
  return g;
}

export function cyl(rt, rb, h, seg = 16, open = false) {
  const g = new T.CylinderGeometry(rt, rb, h, seg, 1, open);
  return g;
}

// Turned shape from [radius, height] pairs.
export const lathe = (pts, seg = 20) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), seg);

export function tube(points, r = 0.006, seg = 24, radial = 6, closed = false) {
  const c = new T.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : V(...p))), closed, 'centripetal');
  return new T.TubeGeometry(c, seg, r, radial, closed);
}

export function rod(a, b, r, seg = 8, r2 = r) {
  a = a.isVector3 ? a : V(...a); b = b.isVector3 ? b : V(...b);
  const d = b.clone().sub(a), l = d.length();
  const g = new T.CylinderGeometry(r2, r, l, seg);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

export function extrude(shape, depth, bevel = 0.004, curve = 16, bevelSeg = 2) {
  const g = new T.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: bevelSeg, curveSegments: curve,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}

// Rounded blob: a sphere pushed towards a box. e = 1 is round, lower is boxier.
export function blob(w, h, d, e = 0.6, ws = 24, hs = 16, taper = 0) {
  const g = new T.SphereGeometry(1, ws, hs);
  const p = g.attributes.position;
  const s = (v) => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (let i = 0; i < p.count; i++) {
    const y = s(p.getY(i));
    const t = 1 + taper * y;
    p.setXYZ(i, s(p.getX(i)) * w / 2 * t, y * h / 2, s(p.getZ(i)) * d / 2 * t);
  }
  fixNormals(g, ws, hs);
  const n = g.attributes.normal, uv = g.attributes.uv; // cloth lies flat on every side, in metres
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i)); ny > nx && ny > nz ? uv.setXY(i, x, z) : nz >= nx ? uv.setXY(i, x, y) : uv.setXY(i, z, y); }
  return g;
}
function fixNormals(g, ws, hs) {
  g.computeVertexNormals();
  const n = g.attributes.normal; // close the seam and the poles
  for (let j = 0; j <= hs; j++) {
    const a = j * (ws + 1), b = a + ws;
    const v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
  }
  for (let i = 0; i <= ws; i++) { n.setXYZ(i, 0, 1, 0); n.setXYZ(hs * (ws + 1) + i, 0, -1, 0); }
}

export function mat4(p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  const sc = typeof s === 'number' ? V(s, s, s) : V(...s);
  return new T.Matrix4().compose(p.isVector3 ? p : V(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), sc);
}

// Collects shapes and builds one mesh per material. Colours are kept per corner, so one
// material can carry many colours. With skin = true every shape belongs to one bone.
export class Batch {
  constructor({ skin = false } = {}) { this.parts = new Map(); this.skin = skin; this.stack = [new T.Matrix4()]; }
  get top() { return this.stack[this.stack.length - 1]; }
  push(p, r, s) { this.stack.push(this.top.clone().multiply(mat4(p, r, s))); return this; }
  pop() { this.stack.pop(); return this; }
  within(p, r, s, fn) { this.push(p, r, s); fn(); this.pop(); return this; }
  // o: { p, r, s, c (hex colour), uv: [su, sv, ou, ov], bone, bones(x,y,z)->[[bone, how much], ...], tint(x,y,z)->multiplier }
  add(mat, geo, o = {}) {
    const m = this.top.clone().multiply(mat4(o.p, o.r, o.s));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push({ geo, m, o });
    return this;
  }
  build(materials, parent, opt = {}) {
    opt = { lod: this.skin, ...opt };
    const out = {}, groups = new Map();
    for (const [name, list] of this.parts) { // several surfaces may share one material (core/materials.js)
      const m = materials[name]; if (!m) throw new Error('No material called ' + name);
      const into = m.into || name; if (!groups.has(into)) groups.set(into, []);
      for (const part of list) groups.get(into).push(m.into ? { ...part, rm: m.rm } : part);
    }
    for (const [name, list] of groups) {
      const mat = materials[name];
      let nv = 0, ni = 0, nf = 0;
      if (opt.lod) { for (const q of list) { if (!q.geo.boundingBox) q.geo.computeBoundingBox(); const b = q.geo.boundingBox, e = q.m.elements; q.size = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) * Math.hypot(e[0], e[1], e[2]); q.lean = leaner(q.geo); } list.sort((a, b) => b.size - a.size); }
      for (const q of list) { const { geo } = q; nv += geo.attributes.position.count; const c = geo.index ? geo.index.count : geo.attributes.position.count; ni += c; if (opt.lod) nf += q.lean ? q.lean.length : c; }
      const near = ni, lod = opt.lod ? { near, far: false, sizes: new Float32Array(list.length), nearEnd: new Uint32Array(list.length), farEnd: new Uint32Array(list.length), mid: new Float32Array(list.length * 4) } : null; ni += nf; let fo = near, pn = 0;
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = new Float32Array(nv * 3);
      const I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
      const SI = this.skin ? new Uint16Array(nv * 4) : null, SW = this.skin ? new Float32Array(nv * 4) : null;
      let vo = 0, io = 0;
      const v = V(), nm = new T.Matrix3(), col = new T.Color();
      for (const { geo, m, o, rm, lean, size } of list) {
        const p = geo.attributes.position, n = geo.attributes.normal, u = geo.attributes.uv, gc = geo.attributes.color;
        nm.getNormalMatrix(m);
        const flip = m.determinant() < 0;
        col.set(o.c ?? 0xffffff);
        const uv = o.uv || [1, 1, 0, 0];
        for (let i = 0; i < p.count; i++) {
          const k = vo + i;
          v.fromBufferAttribute(p, i);
          let t = o.tint ? o.tint(v.x, v.y, v.z) : 1;
          v.applyMatrix4(m);
          P[k * 3] = v.x; P[k * 3 + 1] = v.y; P[k * 3 + 2] = v.z;
          v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
          N[k * 3] = v.x; N[k * 3 + 1] = v.y; N[k * 3 + 2] = v.z;
          if (rm) { U[k * 2] = rm[0]; U[k * 2 + 1] = rm[1]; }
          else if (u) { U[k * 2] = u.getX(i) * uv[0] + (uv[2] || 0); U[k * 2 + 1] = u.getY(i) * uv[1] + (uv[3] || 0); }
          C[k * 3] = col.r * t * (gc ? gc.getX(i) : 1); C[k * 3 + 1] = col.g * t * (gc ? gc.getY(i) : 1); C[k * 3 + 2] = col.b * t * (gc ? gc.getZ(i) : 1);
          if (SI && o.bones) { const w = o.bones(p.getX(i), p.getY(i), p.getZ(i)); for (let j = 0; j < w.length; j++) { SI[k * 4 + j] = w[j][0]; SW[k * 4 + j] = w[j][1]; } } else if (SI) { SI[k * 4] = o.bone || 0; SW[k * 4] = 1; } // bones: a soft shape that several of them pull at
        }
        const cnt = geo.index ? geo.index.count : p.count;
        for (let i = 0; i < cnt; i += 3) {
          const a = geo.index ? geo.index.getX(i) : i, b = geo.index ? geo.index.getX(i + 1) : i + 1, c = geo.index ? geo.index.getX(i + 2) : i + 2;
          I[io++] = vo + a; I[io++] = vo + (flip ? c : b); I[io++] = vo + (flip ? b : c);
        }
        if (lod) {
          if (lean) for (let i = 0; i < lean.length; i += 3) { I[fo++] = vo + lean[i]; I[fo++] = vo + lean[i + (flip ? 2 : 1)]; I[fo++] = vo + lean[i + (flip ? 1 : 2)]; } else for (let i = io - cnt; i < io; i++) I[fo++] = I[i];
          v.addVectors(geo.boundingBox.min, geo.boundingBox.max).multiplyScalar(0.5).applyMatrix4(m); lod.mid.set([v.x, v.y, v.z, size / 2], pn * 4); lod.sizes[pn] = size; lod.nearEnd[pn] = io; lod.farEnd[pn] = fo; pn++;
        }
        vo += p.count;
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(P, 3));
      g.setAttribute('normal', new T.BufferAttribute(N, 3));
      g.setAttribute('uv', new T.BufferAttribute(U, 2));
      g.setAttribute('color', new T.BufferAttribute(C, 3));
      g.setIndex(new T.BufferAttribute(I, 1));
      let mesh;
      if (this.skin) {
        g.setAttribute('skinIndex', new T.BufferAttribute(SI, 4));
        g.setAttribute('skinWeight', new T.BufferAttribute(SW, 4));
        mesh = new T.SkinnedMesh(g, mat);
        mesh.frustumCulled = false;
      } else mesh = new T.Mesh(g, mat);
      mesh.name = name; if (lod) { mesh.userData.lod = lod; g.setDrawRange(0, near); }
      const flat = mat.isMeshBasicMaterial || mat.transparent;
      mesh.castShadow = opt.cast !== false && !flat;
      mesh.receiveShadow = opt.receive !== false && !flat;
      if (opt.noCast?.includes(name)) mesh.castShadow = false;
      parent.add(mesh);
      out[name] = mesh;
    }
    return out;
  }
}
export { V };
