// Simple solid shapes: turned boxes and round posts. Used by the robot's feet and by the camera.
/** Ceilings and steps: nobody walks into them, and they are not thin like the piece of wall over a door. */
const lying = (b) => !b.walk && b.r === undefined && b.hx > 0.24 && b.hz > 0.24;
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
  /** Every wall and tall shelf that a line from o along unit direction d goes into before max, nearest first: [{ id, t, x, z, nx, nz }], the face it goes in by. Thin posts do not count. */
  through(o, d, max, rad = 0.12) {
    const out = [];
    for (let i = 0; i < this.list.length; i++) {
      const b = this.list[i]; if (!b.cam || b.r !== undefined || (!b.over && (lying(b) || b.y1 - b.y0 < 1.7))) continue; const dx = o.x - b.x, dz = o.z - b.z, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, vx = d.x * b.c - d.z * b.s, vz = d.x * b.s + d.z * b.c;
      if (b.hx < 0.12 && b.hz < 0.12) continue; const near = Math.abs(lx) < b.hx + rad && Math.abs(lz) < b.hz + rad, r = near ? 0 : rad; if (near && Math.abs(lx) < b.hx && Math.abs(lz) < b.hz) continue;
      let t0 = 0, t1 = max, side = 0; const slab = (p, v, h, s) => { if (Math.abs(v) < 1e-7) return Math.abs(p) <= h; let a = (-h - p) / v, c = (h - p) / v; if (a > c) [a, c] = [c, a]; if (a > t0) { t0 = a; side = s; } if (c < t1) t1 = c; return t0 <= t1; };
      if (!slab(lx, vx, b.hx + r, 1) || !slab(lz, vz, b.hz + r, 2) || !slab(o.y - (b.y0 + b.y1) / 2, d.y, (b.y1 - b.y0) / 2 + r, 3) || !side || side === 3) continue;
      const s = side === 1 ? -Math.sign(vx) : -Math.sign(vz), nx = side === 1 ? s * b.c : s * b.s, nz = side === 1 ? -s * b.s : s * b.c, h = side === 1 ? b.hx : b.hz; // from the box's own axes back to the room
      out.push({ id: i * 8 + side * 2 + (s > 0), t: t0, x: b.x + nx * h, z: b.z + nz * h, nx, nz, wall: b.y1 - b.y0 > 2.3 && Math.max(b.hx, b.hz) > 0.4 });
    }
    return out.sort((a, b) => a.t - b.t);
  }
  // How far a ball of size rad can travel from o along unit direction d. flat: only ceilings and steps stop it.
  cast(o, d, max, wide, flat = false) {
    let best = max; if (flat && this.counted !== this.list.length) { this.counted = this.list.length; this.flats = this.list.filter(lying); }
    for (const b of flat ? this.flats : this.list) {
      if (!b.cam) continue; const rad = b.over ? Math.min(wide, 0.1) : wide; // slimmer than through() is, so the edge of such a ceiling is always looked through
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
