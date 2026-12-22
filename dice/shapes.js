// What the table of the dice orchestra is made of: the table with its ring, the felt, cups, dice and the lights of the bar. All drawn in code.
import * as T from '../lib/three.module.min.js';
import { Batch, cyl, extrude, lathe, rbox } from '../core/geo.js';
import { canvas, toTex } from '../core/textures.js';
import { TAU, rng } from '../core/util.js';
import { once, printed } from '../gear/parts.js';
import { plateShape } from '../tables/parts.js';
import { SEATS, turn } from '../tables/station.js';
import { sheet } from './faces.js';
import { BIG_EDGE, COL, CONTROLS, CORNER, CUP, DEN, EDGE, FELT, PLATE, R, RING, ROWS, TOP } from './plan.js';
import { COLORS } from './sets.js';
import { SIDE } from './roll.js';

const OAK = '#7a4a2a', DARK = '#33202a', BRASS = '#c99a4c', PLUM = '#2a1a2c';
export function body(materials) {
  const B = new Batch(), g = new T.Group(), { wall, out, h } = RING;
  B.add('lacquer', lathe([[out - 0.01, TOP - 0.006], [out, TOP], [R - 0.016, TOP], [R - 0.005, TOP - 0.004], [R, TOP - 0.014], [R, TOP - 0.036], [R - 0.010, TOP - 0.047], [R - 0.06, TOP - 0.054], [0.16, TOP - 0.060]].reverse(), 72), { c: OAK });
  B.add('metal', lathe([[R - 0.0135, TOP - 0.002], [R - 0.0135, TOP + 0.0014], [R - 0.0075, TOP + 0.0014], [R - 0.0075, TOP - 0.004]].reverse(), 72), { c: BRASS });
  // the ring: soft and dark, with a brass line inside and outside; the lights of the bar lie on it
  B.add('satin', lathe([[wall, FELT - 0.004], [wall, TOP + h - 0.005], [wall + 0.004, TOP + h], [out - 0.004, TOP + h], [out, TOP + h - 0.005], [out, TOP - 0.004]].reverse(), 72), { c: DARK });
  for (const r of [wall + 0.0022, out - 0.0022]) B.add('metal', lathe([[r - 0.0012, TOP + h - 0.002], [r - 0.0012, TOP + h + 0.0006], [r + 0.0012, TOP + h + 0.0006], [r + 0.0012, TOP + h - 0.002]].reverse(), 72), { c: BRASS });
  const plate = extrude(plateShape(PLATE), 0.007, 0.0022, 4, 2).rotateX(-Math.PI / 2); SEATS.forEach((a, i) => {
    B.add('satin', plate, { p: [0, TOP + 0.0036, 0], r: [0, a, 0], c: PLUM });
    for (const [x, z] of DEN) { const p = turn([x, TOP + 0.0008, z], a); B.add('matte', rbox(EDGE + 0.004, 0.0022, EDGE + 0.004, 0.001, 1), { p, r: [0, a, 0], c: '#1a1118' }); } // where the dice lie
    const c = turn([CORNER, TOP, CORNER], a); B.add('metal', lathe([[CUP.r + 0.010, 0], [CUP.r + 0.010, 0.004], [CUP.r + 0.004, 0.007], [CUP.r + 0.001, 0.004], [CUP.r + 0.001, 0.0005], [0.001, 0.0005]], 40), { p: c, c: BRASS }); void i;
    for (const d of [-0.160, -0.232]) for (const s of [-1, 1]) B.add('metal', cyl(0.0026, 0.0032, 0.020, 8), { p: turn([d, TOP + 0.009, 0.392 + s * 0.0118], a), c: BRASS }); // pegs for the sticks
  });
  // below: a foot like four big dice corners leaning together, on a round plate
  B.add('lacquer', lathe([[0.300, 0], [0.312, 0.010], [0.306, 0.028], [0.215, 0.046], [0.120, 0.066], [0.110, 0.080], [0.034, 0.088], [0.030, 0.300], [0.034, 0.530], [0.090, 0.600], [0.130, 0.636], [0.240, 0.676], [0.250, 0.688]], 44), { c: '#3d2418' });
  const D = 0.120; for (const [y, a, s] of [[0.152, 0.3, 1.2], [0.291, 1.0, 1.1], [0.418, 0.1, 1.0], [0.532, 0.75, 0.9]]) { B.add('satin', rbox(D * s, D * s * 0.98, D * s, 0.016, 2), { p: [0, y, 0], r: [0, a, 0], c: '#efe2c6' }); for (let k = 0; k < 4; k++) for (const [u, v] of [[[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, 1], [-1, 1], [1, -1]]][k].concat()) B.add('matte', new T.CircleGeometry(0.0095 * s, 14), { p: [Math.sin(a + k * TAU / 4) * (D * s / 2 + 0.0004) + Math.cos(a + k * TAU / 4) * u * 0.028, y + v * 0.028, Math.cos(a + k * TAU / 4) * (D * s / 2 + 0.0004) - Math.sin(a + k * TAU / 4) * u * 0.028], r: [0, a + k * TAU / 4, 0], c: COLORS[k] }); }
  B.build(materials, g);
  const felt = new T.Mesh(new T.CircleGeometry(RING.wall + 0.002, 56).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: feltTex(), roughness: 0.95 })); felt.position.y = FELT; felt.receiveShadow = true; g.add(felt); return g;
}
/** Night blue felt; four soft fields in the colours of the cups, a chalk star that points to them, a place for the big die. */
const feltTex = () => once('dice felt', () => toTex(canvas(1024, 1024, (x) => {
  const m = 512, S = 512 / (RING.wall + 0.002), r = rng(4); x.fillStyle = '#1f5058'; x.fillRect(0, 0, 1024, 1024);
  COLORS.forEach((c, i) => { const a = Math.PI / 2 - i * Math.PI / 2, g = x.createRadialGradient(m + Math.cos(a) * 400, m + Math.sin(a) * 400, 20, m + Math.cos(a) * 400, m + Math.sin(a) * 400, 330); g.addColorStop(0, c + '78'); g.addColorStop(1, c + '00'); x.fillStyle = g; x.fillRect(0, 0, 1024, 1024); });
  x.strokeStyle = 'rgba(236,244,236,.46)'; x.lineWidth = 3; for (const q of [0.245, 0.250, 0.100, 0.094]) { x.beginPath(); x.arc(m, m, q * S, 0, TAU); x.stroke(); } x.beginPath(); for (let i = 0; i <= 16; i++) { const a = i * TAU / 16, q = (i % 2 ? 0.118 : i % 4 ? 0.170 : 0.222) * S; x[i ? 'lineTo' : 'moveTo'](m + Math.sin(a) * q, m - Math.cos(a) * q); } x.closePath(); x.stroke();
  for (let i = 0; i < 16; i++) { const a = (i + 0.5) * TAU / 16, q = 0.236 * S; x.fillStyle = 'rgba(236,244,236,.5)'; x.beginPath(); x.arc(m + Math.sin(a) * q, m - Math.cos(a) * q, i % 4 ? 3 : 6, 0, TAU); x.fill(); }
  for (let i = 0; i < 26000; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.07)'; const a = r() * 1024, b = r() * 1024, k = r() * TAU; x.fillRect(a, b, 1 + Math.abs(Math.cos(k)) * 5, 1 + Math.abs(Math.sin(k)) * 5); }
}), { repeat: false }));

export const print = (K) => once('dice print' + K, () => printed(PLATE.w, PLATE.d, (p) => {
  const z = (v) => v - PLATE.z, ink = '#f6e8cc', soft = '#bfa9b4', field = (x0, x1, a, b, c) => p.field((x0 + x1) / 2, z((a + b) / 2), x1 - x0, b - a, 0.009, c), dark = ['#5a2f28', '#263d63', '#48305f', '#354a24'];
  COL.forEach((x, i) => { field(x - 0.057, x + 0.057, 0.4075, 0.5455, dark[i]); });
  field(-0.361, -0.240, 0.4075, 0.5000, '#3d2a40'); field(0.240, 0.361, 0.4075, 0.5000, '#3d2a40'); field(-0.333, -0.236, 0.5035, 0.5455, '#4a3426'); field(0.236, 0.340, 0.5035, 0.5455, '#2f3850'); field(-0.226, -0.014, 0.5515, 0.5910, '#3d2a40'); field(-0.008, 0.192, 0.5485, 0.5995, '#4a3426');
  for (const c of CONTROLS) { if (c.kind === 'show') p.field(c.x, z(c.z), c.w + 0.003, c.d + 0.0005, 0.005, '#120b10'); if (c.kind === 'knob') { p.ticks(c.x, z(c.z), c.r + 0.0012, 10, soft, { big: 5, len: 0.0018, more: 0.0012, t: 0.0008 }); p.text(c.print, c.x, z(c.z + 0.0238), 0.0082, ink, { sp: 0.1 }); } }
  p.text('BIG DIE', 0.300, z(0.4500), 0.0086, ink, { sp: 1 }); p.text('ONE THROW IS', 0.300, z(0.4922), 0.0086, ink, { sp: 0.6 }); p.text('KEY', -0.313, z(0.5372), 0.0086, ink); p.text('MOOD', -0.265, z(0.5372), 0.0086, ink);
  // which word belongs to which die: a small die in front of it
  COL.forEach((x, i) => ROWS.forEach((r, j) => { p.field(x - 0.0445, z(r), 0.0105, 0.0105, 0.0024, [COLORS[i], '#f1e4c8', '#150e18'][j]); p.frame(x - 0.0445, z(r), 0.0105, 0.0105, 0.0024, j === 2 ? COLORS[i] : 'rgba(0,0,0,.4)', j === 2 ? 0.0012 : 0.0006); }));
}, K));

/** All dice are one shape, drawn once for each of them: a rounded cube with six pictures out of the sheet. */
export function dice(parent, n) {
  const E = 1, box = new T.BoxGeometry(E, E, E, 5, 5, 5), q = box.attributes.position, m = box.attributes.normal, u = box.attributes.uv, v = new T.Vector3(), c = new T.Vector3(), r = 0.15, a = new Float32Array(q.count);
  for (let i = 0; i < q.count; i++) { a[i] = SIDE[Math.floor(i / 36)]; v.fromBufferAttribute(q, i); c.set(...['x', 'y', 'z'].map((k) => Math.max(-E / 2 + r, Math.min(E / 2 - r, v[k])))); v.sub(c); const l = v.length() || 1; v.multiplyScalar(1 / l); m.setXYZ(i, v.x, v.y, v.z); c.addScaledVector(v, r); q.setXYZ(i, c.x, c.y, c.z); u.setXY(i, 0.5 + (u.getX(i) - 0.5) * 1.0, u.getY(i)); }
  box.setAttribute('aFace', new T.BufferAttribute(a, 1)); const row = new Float32Array(n), ink = new Float32Array(n * 3), glow = new Float32Array(n), C = new T.Color(); for (let i = 0; i < n; i++) row[i] = i;
  box.setAttribute('aRow', new T.InstancedBufferAttribute(row, 1)); const inks = new T.InstancedBufferAttribute(ink, 3), glows = new T.InstancedBufferAttribute(glow, 1).setUsage(T.DynamicDrawUsage); box.setAttribute('aInk', inks); box.setAttribute('aGlow', glows);
  const mat = new T.MeshStandardMaterial({ roughness: 0.30, envMapIntensity: 1.2 }); mat.onBeforeCompile = (s) => {
    s.uniforms.tFaces = { value: sheet() };
    s.vertexShader = 'attribute float aFace, aRow, aGlow; attribute vec3 aInk; varying vec2 vF; varying float vL; varying vec3 vI; varying vec2 vU;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = vec2(aFace, aRow); vU = uv; vL = aGlow; vI = aInk;');
    s.fragmentShader = 'varying vec2 vF; varying float vL; varying vec3 vI; varying vec2 vU; uniform sampler2D tFaces; float ink = 0.0;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n{ vec2 f = floor(vF + 0.5), k = clamp(vU, 0.01, 0.99); ink = smoothstep(0.15, 0.6, texture2D(tFaces, vec2((f.x + k.x) / 6.0, 1.0 - (f.y + 1.0 - k.y) / 13.0)).a); diffuseColor.rgb = mix(diffuseColor.rgb, vI, ink); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += mix(vColor.rgb * (0.07 + 0.55 * vL), vI * (0.30 + 1.1 * vL), ink);');
  }; mat.customProgramCacheKey = () => 'dice';
  const mesh = new T.InstancedMesh(box, mat, n); mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; parent.add(mesh);
  for (let i = 0; i < n; i++) { const k = i === n - 1 ? 3 : i % 3, col = COLORS[Math.floor(i / 3)] || '#e9c46a', b = [col, '#f3e8d0', '#2b2030', '#efd9a6'][k]; mesh.setColorAt(i, C.set(b)); C.set('#fff6e6'); if (k === 1) C.set(col).multiplyScalar(0.42); if (k === 2) C.set(col).lerp(new T.Color('#ffffff'), 0.25); if (k === 3) C.set('#5a2333'); ink.set([C.r, C.g, C.b], i * 3); }
  return { mesh, glows, edge: (i) => (i === n - 1 ? BIG_EDGE : EDGE) };
}
/** A leather cup, its bottom at 0: the leather outside, and what has the colour of the cup: the band and the lining. */
export const cupParts = () => { const { r, h } = CUP, B = new Batch(), g = new T.Group(); B.add('a', lathe([[r * 0.925, h * 0.27], [r * 0.955, h * 0.275], [r * 0.985, h * 0.60], [r * 0.955, h * 0.605]], 36)); B.add('a', lathe([[0.001, 0.0065], [r * 0.78, 0.0065], [r * 0.895, h - 0.006]].reverse(), 36), { tint: (x, y) => 0.45 + 0.65 * y / h }); B.build({ a: new T.MeshStandardMaterial() }, g, {});
  return { leather: lathe([[r * 0.895, h - 0.007], [r * 0.90, h - 0.002], [r * 0.94, h + 0.001], [r * 0.985, h - 0.001], [r * 0.97, h * 0.80], [r * 0.955, h * 0.60], [r * 0.925, h * 0.26], [r * 0.90, 0.006], [r * 0.87, 0], [0.001, 0]].reverse(), 36), band: g.children[0].geometry }; };
/** One light of the bar: a short flat dash. */
export const dash = () => rbox(0.058, 0.0022, 0.0060, 0.001, 1);
/** The frame around a die that is held. */
export const frame = () => { const B = new Batch(), w = EDGE + 0.011, t = 0.0034; for (let i = 0; i < 4; i++) B.add('a', rbox(w + t, 0.0036, t, 0.0014, 1), { p: [Math.sin(i * TAU / 4) * w / 2, 0, Math.cos(i * TAU / 4) * w / 2], r: [0, i * TAU / 4, 0] }); const g = new T.Group(); B.build({ a: new T.MeshStandardMaterial() }, g, {}); return g.children[0].geometry; };
/** The head of the stick here: a small round magnet that cups and dice hang on. */
export const magnet = () => lathe([[0, -0.020], [0.0052, -0.018], [0.0060, -0.004], [0.0125, 0.000], [0.0140, 0.008], [0.0125, 0.014], [0, 0.015]], 18);
