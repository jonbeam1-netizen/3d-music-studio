// The light that the tiles throw on everything around them: on robots from below, on the wood beside the floor, on walls
// and amplifiers. No lamps: two small blurred pictures of the tiles (one sharp for what is close, one wide for what is
// far) that every surface looks up. Costs two look-ups for dots close to the floor and nothing for the others.
import * as T from '../lib/three.module.min.js';
import '../core/light.js';
import { ACROSS, DEEP, D, HX, HZ, TILES, W, middle } from './place.js';

const NX = 28, NZ = 25, ROWS = NZ + 1, PAD = 1.6, SX = HX + PAD, SZ = HZ + PAD, U = (value) => ({ value });
const data = new Float32Array(NX * ROWS * 2 * 4), tex = new T.DataTexture(data, NX, ROWS * 2, T.RGBAFormat, T.FloatType); tex.minFilter = tex.magFilter = T.LinearFilter; tex.needsUpdate = true;
/** floorAt: middle of the glass in the room, and how strong the light is (0 = off) */
export const uniforms = { floorGlow: U(tex), floorAt: U(new T.Vector4(0, 0, 0, 0)) };

const C = T.ShaderChunk;
if (!C.lights_pars_begin.includes('floorGlow')) {
  C.lights_pars_begin += '\nuniform sampler2D floorGlow; uniform vec4 floorAt;\n';
  C.lights_fragment_begin += `
#if defined( STANDARD ) && defined( RE_IndirectDiffuse )
if ( floorAt.w > 0.0 ) {
  vec3 fp = worldAt - floorAt.xyz; vec2 fo = abs( fp.xz ) / vec2( ${SX.toFixed(4)}, ${SZ.toFixed(4)} ); float fe = max( fo.x, fo.y );
  if ( fe < 1.0 && fp.y > -0.08 && fp.y < 3.2 ) {
    vec2 fu = ( fo * sign( fp.xz ) ) * 0.5 + 0.5; float fh = max( fp.y, 0.0 );
    float fx = ( 0.5 + fu.x * ${(NX - 1).toFixed(1)} ) / ${NX.toFixed(1)}, fz = 0.5 + fu.y * ${(NZ - 1).toFixed(1)};
    vec3 fg = mix( texture2D( floorGlow, vec2( fx, ( fz + ${ROWS.toFixed(1)} ) / ${(ROWS * 2).toFixed(1)} ) ).rgb, texture2D( floorGlow, vec2( fx, fz / ${(ROWS * 2).toFixed(1)} ) ).rgb, exp( -2.2 * fh ) );
    vec3 fd = normalize( vec3( clamp( fp.x, -${HX.toFixed(3)}, ${HX.toFixed(3)} ) - fp.x, -0.04 - fp.y, clamp( fp.z, -${HZ.toFixed(3)}, ${HZ.toFixed(3)} ) - fp.z ) );
    irradiance += fg * floorAt.w * saturate( 0.30 + 0.70 * dot( inverseTransformDirection( normal, viewMatrix ), fd ) ) * ( 1.0 - smoothstep( 0.55, 1.0, fe ) ) / ( 1.0 + 0.9 * fh * fh );
  }
}
#endif`;
  const P = T.MeshStandardMaterial.prototype, was = Object.getOwnPropertyDescriptor(P, 'onBeforeCompile');
  Object.defineProperty(P, 'onBeforeCompile', { configurable: true, set(f) { was.set.call(this, f); this.floorCompile = undefined; }, get() { return (this.floorCompile ??= function (s, r) { s.uniforms.floorGlow = uniforms.floorGlow; s.uniforms.floorAt = uniforms.floorAt; was.get.call(this).call(this, s, r); }); } });
}

const spread = (size, half, n, count, place, step) => Float32Array.from({ length: n * count }, (_, i) => { const at = -half + 2 * half * Math.floor(i / count) / (n - 1), d = (at - place(i % count)) / size; return Math.exp(-0.5 * d * d) * step / (size * 2.507); });
const LAYERS = [0.20, 0.78].map((s) => ({ x: spread(s, SX, NX, ACROSS, (i) => middle(i)[0], W), z: spread(s, SZ, NZ, DEEP, (i) => middle(i * ACROSS)[1], D) })), half = new Float32Array(NX * DEEP * 3);
/** tiles: r, g, b, a for each tile */
export function shine(tiles) {
  LAYERS.forEach(({ x, z }, layer) => {
    for (let r = 0; r < DEEP; r++) for (let i = 0; i < NX; i++) { let a = 0, b = 0, c = 0; for (let k = 0; k < ACROSS; k++) { const w = x[i * ACROSS + k], t = (r * ACROSS + k) * 4; a += tiles[t] * w; b += tiles[t + 1] * w; c += tiles[t + 2] * w; } const o = (r * NX + i) * 3; half[o] = a; half[o + 1] = b; half[o + 2] = c; }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { let a = 0, b = 0, c = 0; for (let r = 0; r < DEEP; r++) { const w = z[j * DEEP + r], o = (r * NX + i) * 3; a += half[o] * w; b += half[o + 1] * w; c += half[o + 2] * w; } const o = ((layer * ROWS + j) * NX + i) * 4; data[o] = a; data[o + 1] = b; data[o + 2] = c; }
  });
  tex.needsUpdate = true;
}
void TILES;
