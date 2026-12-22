// Fetches the table, balls and cue of Jon's own pool game, as tools/pool_bake.py wrote them (pool/README.md). Only when somebody comes near.
import * as T from '../lib/three.module.min.js';
import { patch } from '../core/materials.js';

const HERE = new URL('./table/', import.meta.url);
const get = async (name) => { const r = await fetch(new URL(name, HERE)); if (!r.ok) throw new Error('pool table: ' + name + ' ' + r.status); return r; };
/** A picture, unpacked beside the page's own work. half: only half as wide and high (Low) */
async function picture(name, { half = false, srgb = true } = {}) {
  const blob = await (await get(name + '.webp')).blob(); let im = await createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  if (half) { const small = await createImageBitmap(im, { resizeWidth: im.width / 2, resizeHeight: im.height / 2, resizeQuality: 'high' }); im.close(); im = small; }
  const t = new T.Texture(im); t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = half ? 2 : 8; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.needsUpdate = true; return t;
}
/** The shapes: { felt, cloth, ... } */
function shapes(buf) {
  const size = new DataView(buf).getUint32(0, true), { list } = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size))), from = Math.ceil((size + 4) / 4) * 4, out = {}, half = T.DataUtils.fromHalfFloat;
  for (const { name, n, tris, most, at, wide } of list) {
    const g = new T.BufferGeometry(), put = (k, a, step) => g.setAttribute(k, new T.BufferAttribute(a, step));
    put('position', Float32Array.from(new Int16Array(buf, from + at[0], n * 3), (v) => v / 20000), 3); put('normal', Float32Array.from(new Int8Array(buf, from + at[1], n * 3), (v) => v / 127), 3);
    put('uv', Float32Array.from(new Uint16Array(buf, from + at[2], n * 2), half), 2); put('color', Float32Array.from(new Uint8Array(buf, from + at[3], n * 3), (v) => v / 255 * most), 3);
    g.setIndex(new T.BufferAttribute(new (wide ? Uint32Array : Uint16Array)(buf, from + at[4], tris * 3), 1)); out[name] = g;
  }
  return out;
}
// What each surface is like under our lamps. The pictures are his; `tint` leans them towards blue, so that under our warm lamp they come out as in his own game.
const LOOKS = {
  felt: { map: 'felt', tint: [0.8, 1.05, 1.6], roughness: 0.97 }, cloth: { tint: [0.005, 0.0985, 0.061], roughness: 0.97 }, leather: { map: 'leather', roughness: 0.5, side: T.DoubleSide }, net: { map: 'net', roughness: 0.95, side: T.DoubleSide },
  rail: { map: 'rail', tint: [0.95, 1.1, 1.35], roughness: 0.62 }, side: { map: 'side', tint: [2.9, 2.6, 2.4], roughness: 0.36, side: T.DoubleSide }, metal: { map: 'metal', tint: [0.5, 1.02, 1.62], roughness: 0.52, metalness: 0.35 }, plain: { roughness: 0.4 }, cue: { map: 'cue', roughness: 0.3 },
};
/** Everything: { shapes, looks } ; small: half pictures */
export async function loadTable({ small = false } = {}) {
  const maps = ['felt', 'leather', 'net', 'rail', 'side', 'metal', 'cue', 'balls'], [bin, worn, ...pics] = await Promise.all([get('table.bin').then((r) => r.arrayBuffer()), picture('worn', { srgb: false, half: small }), ...maps.map((m) => picture(m, { half: small && m !== 'felt' }))]), P = Object.fromEntries(maps.map((m, i) => [m, pics[i]]));
  const looks = {}; for (const [k, { map, tint, ...o }] of Object.entries(LOOKS)) looks[k] = patch(new T.MeshStandardMaterial({ vertexColors: true, ...o, ...(map ? { map: P[map] } : {}) }), { see: k !== 'cue' }), tint && looks[k].color.setRGB(...tint);
  return { shapes: shapes(bin), looks, balls: P.balls, worn };
}
