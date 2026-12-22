// The robot's body: thin rods, small shells, open joints. Every shape belongs to one bone.
// It faces +z, its left side is +x. All sizes in metres.
import * as T from '../lib/three.module.min.js';
import { Batch, rbox, cyl, lathe, tube, rod, blob, V } from '../core/geo.js';
import { TAU, clamp, lerp } from '../core/util.js';
import { markParts } from './clear.js';
import { makeFar } from './far.js';
import { faceParts } from './face.js';
import { clean } from './look.js';

export const DIM = { thigh: 0.42, shin: 0.42, ankle: 0.075, ball: 0.108, heel: 0.055, upper: 0.27, fore: 0.25, hip: 0.075, hipDrop: 0.02 };
const CHEST = { w: 0.215, h: 0.235, d: 0.128, e: 0.54, t: 0.26 };

// The chest's front skin at (x, y) measured from the middle of the chest, lifted by off.
export function chestPoint(x, y, off = 0) {
  const { w, h, d, e, t } = CHEST, sy = clamp(y / (h / 2), -0.999, 0.999), k = 1 + t * sy, st = Math.pow(1 - Math.pow(Math.abs(sy), 2 / e), 0.5); // st: ring size at this height
  const sx = clamp(Math.abs(x) / (w / 2 * k), 0, 0.999), cx = Math.min(0.999, Math.pow(sx, 1 / e) / Math.max(st, 1e-3)), cz = Math.sqrt(1 - cx * cx);
  return V(x, y, Math.pow(st * cz, e) * d / 2 * k + off);
}

// Bones: [name, parent, x, y, z] relative to the parent joint.
function boneList() {
  const D = DIM, L = [['pelvis', null, 0, 0.93, 0], ['spine', 'pelvis', 0, 0.12, 0], ['chest', 'spine', 0, 0.12, 0], ['neck', 'chest', 0, 0.27, 0.0], ['head', 'neck', 0, 0.09, 0.008], ['face', 'head', 0, 0.118, 0.012],
    ['ant1', 'face', -0.104, 0.045, -0.005], ['ant2', 'ant1', 0, 0.09, 0], ['eyeL', 'face', 0, 0, 0], ['eyeR', 'face', 0, 0, 0]];
  for (let i = 0; i < 5; i++) L.push(['mouth' + i, 'face', 0, 0, 0]);
  for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
    L.push(['clav' + n, 'chest', s * 0.05, 0.215, 0], ['arm' + n, 'clav' + n, s * 0.115, 0, 0], ['fore' + n, 'arm' + n, 0, -D.upper, 0], ['cuff' + n, 'fore' + n, 0, 0, 0], ['hand' + n, 'cuff' + n, 0, -D.fore, 0]); // the cuff slides out of the forearm for far keys
    for (let f = 0; f < 3; f++) L.push(['f' + f + 'a' + n, 'hand' + n, 0, -0.068, (1 - f) * 0.019], ['f' + f + 'b' + n, 'f' + f + 'a' + n, 0, -0.036, 0]);
    L.push(['tha' + n, 'hand' + n, -s * 0.006, -0.026, 0.026], ['thb' + n, 'tha' + n, 0, -0.03, 0.012]);
    L.push(['thigh' + n, 'pelvis', s * D.hip, -D.hipDrop, 0], ['shin' + n, 'thigh' + n, 0, -D.thigh, 0], ['foot' + n, 'shin' + n, 0, -D.shin, 0], ['toe' + n, 'foot' + n, 0, -0.058, D.ball - 0.012]);
  }
  L.push(['ant3', 'face', 0.104, 0.045, -0.005], ['ant4', 'ant3', 0, 0.09, 0]); // the second antenna, at the end: the numbers of the others stay as they are
  return L;
}

/** look: what was chosen for the head (look.js) */
export function buildBody(look) {
  const root = new T.Group(), bones = {}, list = [], rest = {};
  for (const [name, parent, x, y, z] of boneList()) {
    const b = new T.Bone(); b.name = name; b.position.set(x, y, z); b.userData.index = list.length;
    (parent ? bones[parent] : root).add(b); bones[name] = b; list.push(b);
    rest[name] = parent ? rest[parent].clone().add(b.position) : b.position.clone();
  }
  const mats = materials(), skel = new T.Skeleton(list); root.updateMatrixWorld(true); skel.calculateInverses();
  /** All meshes for a look. The body is the same for every robot and made only once. */
  const make = (look) => {
    const B = new Batch({ skin: true }), index = (n) => bones[n].userData.index, kit = (fn) => { const Q = new Batch({ skin: true }); let cur = 0; fn((name, f) => { cur = index(name); Q.push(rest[name]); f(); Q.pop(); }, (mat, geo, o = {}) => Q.add(mat, geo, { ...o, bone: cur }), Q, index); return Q; };
    BODY ??= [kit(trunk), kit(limbs)]; for (const Q of [BODY[0], kit((on, a, Q, index) => faceParts(clean(look), on, a, index)), BODY[1]]) for (const [mat, parts] of Q.parts) { if (!B.parts.has(mat)) B.parts.set(mat, []); B.parts.get(mat).push(...parts); }
    const meshes = B.build(mats, new T.Group()); meshes.visor.castShadow = meshes.glow.castShadow = false; makeFar(B, meshes);
    for (const m of Object.values(meshes)) markParts(m.geometry, list, rest); return meshes;
  };
  const meshes = make(look); for (const m of Object.values(meshes)) { root.add(m); m.bind(skel, new T.Matrix4()); }
  return { root, bones, mats, meshes, skeleton: skel, make };
}
let BODY = null; // [hips to neck, arms and legs]
const IRON = '#3b3a3f', STEEL = '#a9adb3', BRASS = '#d0a052', CREAM = '#e0d0b0', INK = '#1c1a1d', ORANGE = '#e2743a';
const X = [0, 0, Math.PI / 2]; // turn a cylinder to lie along x
const F = [Math.PI / 2, 0, 0]; // turn a cylinder to point at +z

function trunk(on, a, B) {
  // ---- hips and open spine ----
  on('pelvis', () => {
    a('shell', blob(0.17, 0.098, 0.115, 0.62, 28, 16, 0.12), { p: [0, 0.012, 0], c: '#ffffff' });
    a('metal', cyl(0.05, 0.058, 0.014, 24), { p: [0, 0.062, 0], c: STEEL, s: [1, 1, 0.8] });
    a('matte', new T.TorusGeometry(0.068, 0.0055, 8, 30), { p: [0, 0.028, 0], r: F, s: [1.17, 0.8, 1], c: CREAM });
    a('metal', rbox(0.026, 0.018, 0.006, 0.003), { p: [0, 0.028, 0.0585], c: BRASS });
    for (const s of [-1, 1]) { a('metal', new T.SphereGeometry(0.032, 16, 12), { p: [s * 0.075, -0.02, 0], c: IRON }); a('metal', cyl(0.018, 0.018, 0.012, 16), { p: [s * 0.104, -0.02, 0], r: X, c: BRASS }); }
    a('metal', cyl(0.013, 0.013, 0.09, 10), { p: [0, 0.09, -0.008], c: STEEL });
    for (const y of [0.082, 0.108]) a('metal', cyl(0.027, 0.03, 0.015, 18), { p: [0, y, -0.008], c: IRON });
  });
  on('spine', () => { a('metal', cyl(0.012, 0.012, 0.13, 10), { p: [0, 0.05, -0.008], c: STEEL }); for (const y of [0.014, 0.04, 0.066, 0.092]) a('metal', cyl(0.026, 0.0285, 0.015, 18), { p: [0, y, -0.008], c: y === 0.04 ? BRASS : IRON }); });
  // ---- slim chest ----
  on('chest', () => {
    a('metal', cyl(0.036, 0.028, 0.03, 20), { p: [0, 0.006, -0.004], c: IRON });
    a('shell', blob(CHEST.w, CHEST.h, CHEST.d, CHEST.e, 40, 26, CHEST.t), { p: [0, 0.135, 0], c: '#ffffff' }); B.push([0, 0.135, 0]);
    // cream belly plate, panel seams
    const PL = []; for (let i = 0; i <= 12; i++) for (let j = 0; j <= 8; j++) { const v = i / 12, y = lerp(-0.112, -0.022, v), hw = lerp(0.026, 0.058, Math.pow(v, 0.7)); const p = chestPoint(lerp(-hw, hw, j / 8), y, j % 8 && i % 12 ? 0.0032 : -0.001); PL.push(p.x, p.y, p.z); }
    const PI = []; for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) { const q = i * 9 + j; PI.push(q, q + 1, q + 9, q + 1, q + 10, q + 9); }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(PL, 3)); pg.setIndex(PI); pg.computeVertexNormals(); a('satin', pg, { c: CREAM });
    for (let i = 0; i < 3; i++) { const y = -0.05 - i * 0.017, w = 0.036 - i * 0.006, l = []; for (let k = 0; k <= 8; k++) l.push(chestPoint(lerp(-w, w, k / 8), y, 0.0034)); a('matte', tube(l, 0.0022, 16, 6), { c: INK }); }
    { const l = []; for (let k = 0; k <= 24; k++) l.push(chestPoint(lerp(-0.112, 0.112, k / 24), -0.012, 0.0002)); a('matte', tube(l, 0.0017, 60, 5), { c: INK }); }
    B.pop();
    a('matte', new T.TorusGeometry(0.046, 0.009, 10, 30), { p: [0, 0.248, 0], r: F, c: CREAM }); a('matte', cyl(0.042, 0.042, 0.012, 20), { p: [0, 0.248, 0], c: INK });
    // speaker on the chest
    const sz = chestPoint(-0.04, 0.045, 0).z; B.push([-0.04, 0.18, sz], [-0.10, -0.06, 0]);
    a('metal', new T.TorusGeometry(0.034, 0.0048, 10, 36), { p: [0, 0, 0.002], c: BRASS }); a('matte', cyl(0.0335, 0.0335, 0.012, 32), { p: [0, 0, -0.003], r: F, c: INK });
    a('matte', lathe([[0.031, 0], [0.026, 0.0022], [0.011, -0.001], [0, -0.001]].reverse(), 30), { p: [0, 0, 0.0042], r: F, c: '#5b5049' }); a('satin', new T.SphereGeometry(0.0115, 16, 8, 0, TAU, 0, 1.3), { p: [0, 0, 0.0005], r: F, c: ORANGE }); B.pop();
    for (let i = 0; i < 3; i++) { const q = chestPoint(0.030, 0.066 - i * 0.021, 0.001); a('glow', new T.SphereGeometry(0.0058, 12, 8), { p: [q.x, q.y + 0.135, q.z], s: [1, 1, 0.6] }); }
    for (let i = 0; i < 2; i++) { const q = chestPoint(0.062, 0.056 - i * 0.028, 0.0008); a('metal', new T.TorusGeometry(0.0085, 0.0028, 8, 18), { p: [q.x, q.y + 0.135, q.z], r: [-0.1, 0.35, 0], c: BRASS }); a('matte', cyl(0.008, 0.008, 0.004, 14), { p: [q.x, q.y + 0.135, q.z - 0.001], r: F, c: INK }); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) a('matte', rbox(0.004, 0.009, 0.05, 0.002), { p: [s * (0.0925 + i * 0.0062), 0.07 + i * 0.024, 0], r: [0, 0, -s * 0.22], c: INK });
    // backpack: small amplifier with fins, sockets and a lamp
    a('satin', rbox(0.12, 0.145, 0.042, 0.012, 2), { p: [0, 0.14, -0.076], c: CREAM }); a('metal', rbox(0.1, 0.05, 0.01, 0.003), { p: [0, 0.095, -0.098], c: IRON });
    for (let i = 0; i < 7; i++) a('metal', rbox(0.004, 0.046, 0.016, 0.0015), { p: [-0.039 + i * 0.013, 0.095, -0.106], c: IRON });
    for (let i = 0; i < 4; i++) { a('metal', new T.TorusGeometry(0.0072, 0.0026, 6, 16), { p: [-0.036 + i * 0.024, 0.172, -0.0985], c: BRASS }); a('matte', cyl(0.0068, 0.0068, 0.004, 12), { p: [-0.036 + i * 0.024, 0.172, -0.0975], r: F, c: INK }); }
    a('glow', new T.SphereGeometry(0.006, 10, 8), { p: [0.04, 0.142, -0.098], s: [1, 1, 0.6] }); a('satin', rbox(0.03, 0.01, 0.006, 0.002), { p: [-0.028, 0.142, -0.099], c: ORANGE });
    a('metal', cyl(0.016, 0.016, 0.06, 12), { p: [0, 0.262, 0], c: IRON });
  });
  // ---- neck and head ----
  on('neck', () => { a('metal', cyl(0.0125, 0.0125, 0.1, 10), { p: [0, 0.045, 0.004], c: STEEL }); for (let i = 0; i < 4; i++) a('matte', new T.TorusGeometry(0.019, 0.0055, 8, 20), { p: [0, 0.012 + i * 0.018, 0.002 + i * 0.001], r: F, c: i % 2 ? IRON : INK }); });
  on('head', () => { a('metal', cyl(0.034, 0.026, 0.022, 20), { p: [0, 0.006, 0.004], c: STEEL }); });
}

function limbs(on, a, B) {
  // ---- thin arms and hands ----
  for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
    on('clav' + n, () => { a('metal', rod([0, 0, -0.004], [s * 0.105, 0, 0], 0.0115, 10), { c: STEEL }); });
    on('arm' + n, () => {
      a('metal', new T.SphereGeometry(0.0265, 18, 14), { c: IRON }); a('shell', new T.SphereGeometry(0.038, 22, 12, 0, TAU, 0, 1.45), { p: [s * 0.003, -0.002, 0], r: [0, 0, -s * 0.45], c: '#ffffff' });
      a('metal', rod([0, -0.02, 0], [0, -0.262, 0], 0.0088, 10), { c: STEEL }); a('shell', lathe([[0.012, 0], [0.0205, 0.004], [0.0235, 0.03], [0.0225, 0.1], [0.018, 0.128], [0.011, 0.131]], 20), { p: [0, -0.205, 0], c: '#ffffff' });
      a('matte', new T.TorusGeometry(0.0225, 0.003, 6, 22), { p: [0, -0.115, 0], r: F, c: CREAM });
    });
    on('fore' + n, () => {
      a('metal', cyl(0.021, 0.021, 0.036, 20), { r: X, c: IRON }); for (const q of [-1, 1]) a('metal', cyl(0.013, 0.013, 0.006, 16), { p: [q * 0.02, 0, 0], r: X, c: BRASS });
      for (const q of [-1, 1]) a('metal', rod([0, -0.012, q * 0.0105], [0, -0.24, q * 0.0085], 0.0052, 8), { c: q > 0 ? STEEL : IRON });
      a('matte', cyl(0.0125, 0.0125, 0.03, 12), { p: [0, -0.085, 0], c: INK });
    });
    on('cuff' + n, () => { // slides out like an aerial
      a('shell', lathe([[0.012, 0], [0.0255, 0.004], [0.0265, 0.02], [0.0215, 0.092], [0.011, 0.096]], 20), { p: [0, -0.222, 0], c: '#ffffff' }); a('matte', new T.TorusGeometry(0.0255, 0.0032, 6, 22), { p: [0, -0.205, 0], r: F, c: CREAM });
      a('metal', rod([0, 0.004, 0], [0, -0.24, 0], 0.0046, 8), { c: BRASS });
    });
    on('hand' + n, () => { a('metal', new T.SphereGeometry(0.0145, 12, 10), { c: STEEL }); a('satin', rbox(0.02, 0.056, 0.052, 0.008, 2), { p: [0, -0.042, 0.001], c: '#46444b' }); a('shell', rbox(0.006, 0.036, 0.038, 0.0028, 2), { p: [s * 0.0115, -0.044, 0.001], c: '#ffffff' }); });
    for (let f = 0; f < 3; f++) {
      on('f' + f + 'a' + n, () => { a('metal', new T.SphereGeometry(0.0085, 10, 8), { c: STEEL }); a('satin', rod([0, 0, 0], [0, -0.036, 0], 0.0068, 10), { c: '#46444b' }); });
      on('f' + f + 'b' + n, () => { a('metal', new T.SphereGeometry(0.0076, 10, 8), { c: STEEL }); a('satin', rod([0, 0, 0], [0, -0.026, 0], 0.006, 10), { c: '#46444b' }); a('matte', new T.SphereGeometry(0.0078, 12, 10), { p: [0, -0.029, 0], s: [1, 1.35, 1], c: CREAM }); });
    }
    on('tha' + n, () => { a('metal', new T.SphereGeometry(0.0085, 10, 8), { c: STEEL }); a('satin', rod([0, 0, 0], [0, -0.03, 0.012], 0.0068, 10), { c: '#46444b' }); });
    on('thb' + n, () => { a('satin', rod([0, 0, 0], [0, -0.022, 0.004], 0.0062, 10), { c: '#46444b' }); a('matte', new T.SphereGeometry(0.0078, 12, 10), { p: [0, -0.024, 0.0045], s: [1, 1.3, 1], c: CREAM }); });
    // ---- thin legs ----
    on('thigh' + n, () => {
      a('metal', rod([0, -0.02, 0], [0, -0.41, 0], 0.0105, 10), { c: STEEL }); a('metal', rod([0, -0.03, -0.021], [0, -0.38, -0.018], 0.005, 8), { c: IRON });
      a('shell', lathe([[0.013, 0], [0.0225, 0.005], [0.0275, 0.05], [0.0315, 0.17], [0.0285, 0.228], [0.014, 0.234]], 22), { p: [0, -0.305, 0.002], c: '#ffffff' }); a('matte', new T.TorusGeometry(0.0312, 0.0032, 6, 24), { p: [0, -0.128, 0.002], r: F, c: CREAM });
    });
    on('shin' + n, () => {
      a('metal', cyl(0.0265, 0.0265, 0.042, 24), { r: X, c: IRON }); for (const q of [-1, 1]) a('satin', cyl(0.0165, 0.0165, 0.006, 20), { p: [q * 0.0235, 0, 0], r: X, c: ORANGE });
      a('shell', blob(0.042, 0.052, 0.024, 0.8, 18, 12), { p: [0, 0.002, 0.024], c: '#ffffff' });
      for (const q of [-1, 1]) a('metal', rod([q * 0.0115, -0.016, 0], [q * 0.0095, -0.4, 0], 0.0062, 8), { c: STEEL }); a('metal', rod([0, -0.03, -0.019], [0, -0.25, -0.014], 0.0075, 10), { c: IRON }); a('metal', rod([0, -0.24, -0.0145], [0, -0.37, -0.008], 0.004, 8), { c: BRASS });
      a('shell', lathe([[0.012, 0], [0.018, 0.004], [0.0205, 0.04], [0.0275, 0.145], [0.0255, 0.185], [0.013, 0.19]], 22), { p: [0, -0.255, 0.001], c: '#ffffff' });
    });
    // ---- high-top shoes ----
    on('foot' + n, () => {
      a('metal', new T.SphereGeometry(0.0205, 14, 12), { c: IRON });
      a('cloth', lathe([[0.034, 0], [0.034, 0.03], [0.0325, 0.06], [0.031, 0.066], [0.0275, 0.066], [0.0275, 0.02]], 24), { p: [0, -0.034, -0.006], s: [0.92, 1, 1.12], c: '#ffffff' });
      a('cloth', blob(0.074, 0.062, 0.17, 0.62, 28, 16), { p: [0, -0.036, 0.034], c: '#ffffff' });
      a('matte', soleGeo(-0.06, 0.098, 0.043, 0.0215), { p: [0, -0.075, 0], c: CREAM }); a('matte', rbox(0.026, 0.042, 0.006, 0.0025), { p: [0, -0.008, -0.047], c: ORANGE });
      for (let i = 0; i < 5; i++) { const t = i / 4; a('matte', rod([-0.017, lerp(0.018, -0.012, t), lerp(0.029, 0.088, t)], [0.017, lerp(0.014, -0.016, t), lerp(0.033, 0.094, t)], 0.0028, 6), { c: CREAM }); }
      a('matte', new T.TorusGeometry(0.0305, 0.004, 6, 24), { p: [0, 0.031, -0.006], r: F, s: [0.92, 1.12, 1], c: CREAM });
    });
    on('toe' + n, () => {
      a('cloth', blob(0.072, 0.046, 0.105, 0.7, 26, 14), { p: [0, 0.012, 0.012], c: '#ffffff' }); a('matte', blob(0.071, 0.034, 0.06, 0.7, 24, 12), { p: [0, 0.006, 0.042], c: CREAM });
      a('matte', soleGeo(-0.006, 0.078, 0.0425, 0.0215, true), { p: [0, -0.017, 0], c: CREAM });
    });
  }
}

function materials() {
  const cloth = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  const mats = {
    shell: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.0 }), cloth,
    metal: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 1 }), satin: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 }), matte: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }),
    visor: new T.MeshStandardMaterial({ color: '#0d0b12', roughness: 0.07, metalness: 0.2, envMapIntensity: 1.6 }), glow: new T.MeshBasicMaterial({ vertexColors: true }),
  };
  // a soft edge light so the thin shapes stand out from the dim room
  for (const m of [mats.shell, mats.cloth, mats.satin, mats.matte]) m.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0); totalEmissiveRadiance += (diffuseColor.rgb * 0.8 + 0.08) * vec3(1.0, 0.82, 0.62) * rim * 0.55; }'); };
  return mats;
}

function soleGeo(z0, z1, hw, h, toe) {
  const s = new T.Shape(), z = (v) => -v; // drawn flat, then laid down
  if (toe) { s.moveTo(-hw * 0.95, z(z0)); s.lineTo(-hw, z(z1 * 0.45)); s.bezierCurveTo(-hw, z(z1 * 0.92), -hw * 0.5, z(z1), 0, z(z1)); s.bezierCurveTo(hw * 0.5, z(z1), hw, z(z1 * 0.92), hw, z(z1 * 0.45)); s.lineTo(hw * 0.95, z(z0)); }
  else { s.moveTo(-hw * 0.95, z(z1)); s.bezierCurveTo(-hw * 0.95, z(0.03), -hw * 0.72, z(0.01), -hw * 0.76, z(-0.03)); s.bezierCurveTo(-hw * 0.76, z(z0 - 0.004), hw * 0.76, z(z0 - 0.004), hw * 0.76, z(-0.03)); s.bezierCurveTo(hw * 0.72, z(0.01), hw * 0.95, z(0.03), hw * 0.95, z(z1)); }
  const g = new T.ExtrudeGeometry(s, { depth: h - 0.006, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 14 });
  g.rotateX(-Math.PI / 2); g.translate(0, 0.003, 0);
  return g;
}
