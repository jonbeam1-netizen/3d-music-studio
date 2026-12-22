// Simple solid shapes: turned boxes and round posts. Used by the robot's feet and by the camera.
export class Solids {
  constructor() { this.list = []; this.green = []; }
  /** The leaves of a big plant: nothing bumps into them, but the camera would rather not sit in them. */
  leaf(x, z, r, y0, y1) { this.green.push({ x, z, r, y0, y1 }); }
  /** 0..1: how much a view of length len from o along d is covered by leaves. Leaves close to the camera count most. */
  leaves(o, d, len) {
    let most = 0; for (const g of this.green) {
      const flat = d.x * d.x + d.z * d.z || 1e-6, dx = g.x - o.x, dz = g.z - o.z, t = Math.max(0, Math.min(len, (dx * d.x + dz * d.z) / flat)); if (t < 0.55) continue;
      const y = o.y + d.y * t; if (y < g.y0 - 0.2 || y > g.y1 + 0.2) continue;
      const away = Math.hypot(d.x * t - dx, d.z * t - dz), k = (1 - (away - g.r) / 0.35) * (0.45 + 0.55 * t / len); if (k > most) most = Math.min(1, k);
    } return most;
  }
  box(x, z, w, d, rot = 0, y0 = 0, y1 = 1, o = {}) { this.list.push({ x, z, hx: w / 2, hz: d / 2, c: Math.cos(rot), s: Math.sin(rot), y0, y1, walk: true, cam: true, ...o }); }
  post(x, z, r, y0 = 0, y1 = 2, o = {}) { this.list.push({ x, z, r, y0, y1, walk: true, cam: true, ...o }); }
  // Push a circle out of everything solid. Returns true if something was touched.
  push(p, rad) {
    let hit = false;
    for (let pass = 0; pass < 3; pass++) for (const b of this.list) {
      if (!b.walk || b.y0 > 1.7) continue;
      const dx = p.x - b.x, dz = p.z - b.z;
      if (b.r !== undefined) {
        const d = Math.hypot(dx, dz), m = b.r + rad;
        if (d < m) { const k = d > 1e-5 ? m / d : 0; p.x = b.x + (k ? dx * k : m); p.z = b.z + dz * k; hit = true; }
        continue;
      }
      const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c; // into the box's own axes
      const qx = Math.max(-b.hx, Math.min(b.hx, lx)), qz = Math.max(-b.hz, Math.min(b.hz, lz));
      let ex = lx - qx, ez = lz - qz; const d = Math.hypot(ex, ez);
      if (d >= rad) continue;
      hit = true;
      let nx = lx, nz = lz;
      if (d > 1e-5) { nx = qx + ex / d * rad; nz = qz + ez / d * rad; }
      else if (b.hx - Math.abs(lx) < b.hz - Math.abs(lz)) nx = Math.sign(lx || 1) * (b.hx + rad); else nz = Math.sign(lz || 1) * (b.hz + rad);
      p.x = b.x + nx * b.c + nz * b.s; p.z = b.z - nx * b.s + nz * b.c;
    }
    return hit;
  }
  // How far a ball of size rad can travel from o along unit direction d.
  cast(o, d, max, rad) {
    let best = max;
    for (const b of this.list) {
      if (!b.cam) continue;
      let t0 = 0, t1 = best;
      const slab = (p, v, h) => {
        if (Math.abs(v) < 1e-7) return Math.abs(p) <= h;
        let a = (-h - p) / v, c = (h - p) / v; if (a > c) [a, c] = [c, a];
        if (a > t0) t0 = a; if (c < t1) t1 = c; return t0 <= t1;
      };
      const ym = (b.y0 + b.y1) / 2, yh = (b.y1 - b.y0) / 2 + rad, dx = o.x - b.x, dz = o.z - b.z;
      if (!slab(o.y - ym, d.y, yh)) continue;
      if (b.r !== undefined) {
        const A = d.x * d.x + d.z * d.z, B = dx * d.x + dz * d.z, C = dx * dx + dz * dz - (b.r + rad) ** 2;
        if (C <= 0 || A < 1e-9) continue; // starting inside: ignore it
        const q = B * B - A * C; if (q < 0) continue;
        const e = (-B - Math.sqrt(q)) / A; if (e >= t0 && e <= t1) best = e;
        continue;
      }
      const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, vx = d.x * b.c - d.z * b.s, vz = d.x * b.s + d.z * b.c;
      if (Math.abs(lx) < b.hx + rad && Math.abs(lz) < b.hz + rad && Math.abs(o.y - ym) < yh) continue;
      if (!slab(lx, vx, b.hx + rad) || !slab(lz, vz, b.hz + rad)) continue;
      best = Math.min(best, t0);
    }
    return best;
  }
}
