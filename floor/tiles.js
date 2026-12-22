// The floor itself: 48 panes of dark glass in a walnut rim, light boxes below them, patterns cut into their top.
// Everything that moves is told by one small picture with one dot for each tile, so it costs the same however many are lit.
//   low      glass, footprints and rings
//   medium   + light that rises from bright tiles, sparks
//   high     + the robots mirrored in the glass
import * as T from '../lib/three.module.min.js';
import { Batch, rbox } from '../core/geo.js';
import { ACROSS, D, DEEP, HX, HZ, RIM, TILES, TOP, W } from './place.js';

const F = (v) => v.toFixed(4), PRINTS = 48, SPARKS = 320, U = (value) => ({ value });
const LOOK = `
uniform sampler2D tTile, tMirror; uniform vec3 uEye; uniform vec4 uFeet[ 8 ]; uniform int uFeetN; uniform float uMirror, uFine; uniform vec2 uDots; varying vec2 vF;
float fBox( vec2 p, vec2 b, float r ) { vec2 q = abs( p ) - b + r; return length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - r; }
float fLine( float d, float w, float a ) { return 1.0 - smoothstep( w - a, w + a, abs( d ) ); }
// four patterns, cut into the glass: nested diamonds, an eight-pointed star, a flower of circles, steps like a woven rug
float fCut( vec2 q, float kind, float a ) {
  vec2 p = abs( q ); float w = 0.0022, l = 0.0;
  if ( kind < 0.5 ) { float d = ( p.x + p.y ) * 0.7071; l = max( fLine( d - 0.128, w, a ), max( fLine( d - 0.096, w, a ), fLine( d - 0.040, w, a ) ) ); l = max( l, fLine( fBox( p - vec2( 0.158, 0.138 ), vec2( 0.017 ), 0.002 ), w, a ) ); }
  else if ( kind < 1.5 ) { float s = max( p.x, p.y ) - 0.090, r = ( p.x + p.y ) * 0.7071 - 0.090; l = max( fLine( min( s, r ), w, a ), fLine( max( s, r ) + 0.020, w, a ) ); l = max( l, max( fLine( length( q ) - 0.030, w, a ), fLine( length( q ) - 0.158, w, a ) ) ); }
  else if ( kind < 2.5 ) { float n = 0.7853982, g = mod( atan( q.y, q.x ) + n * 0.5, n ) - n * 0.5; vec2 c = length( q ) * vec2( cos( g ), sin( g ) ); l = max( fLine( length( c - vec2( 0.082, 0.0 ) ) - 0.046, w, a ), fLine( length( q ) - 0.146, w, a ) ); l = max( l, fLine( length( c - vec2( 0.146, 0.0 ) ) - 0.012, w, a ) ); }
  else { float n = 0.5235988, g = mod( atan( q.y, q.x ) + n * 0.5, n ) - n * 0.5, r = length( q ); vec2 c = r * vec2( cos( g ), sin( g ) ); l = max( fLine( r - 0.052, w, a ), fLine( r - 0.034, w, a ) ); l = max( l, fLine( c.y, w * 1.3, a ) * step( 0.068, c.x ) * step( c.x, 0.128 ) ); l = max( l, fLine( length( c - vec2( 0.150, 0.0 ) ) - 0.009, w, a ) ); }
  return l;
}
`;
const TILE = `
vec2 fC = vec2( ( vF.x + ${F(HX)} ) / ${F(W)}, ( ${F(HZ)} - vF.y ) / ${F(D)} ), fI = clamp( floor( fC ), vec2( 0.0 ), vec2( ${F(ACROSS - 1)}, ${F(DEEP - 1)} ) ), fQ = ( fC - fI - 0.5 ) * vec2( ${F(W)}, ${F(D)} ), fH = vec2( ${F(W / 2 - 0.0055)}, ${F(D / 2 - 0.0055)} );
vec3 fV = normalize( uEye - vec3( vF.x, 0.0, vF.y ) ); vec2 fS = - fV.xz / max( fV.y, 0.16 ); fS.y = - fS.y;
float fA = max( length( vec2( dFdx( vF.x ), dFdy( vF.x ) ) ), length( vec2( dFdx( vF.y ), dFdy( vF.y ) ) ) ) * 0.75, fD = fBox( fQ, fH, 0.014 ), fIn = 1.0 - smoothstep( - fA, fA, fD ), fKind = mod( fI.x + fI.y * 2.0 + floor( fI.x / 4.0 ), 4.0 );
float fE = fCut( fQ, fKind, fA ) * ( 1.0 - smoothstep( 0.004, 0.022, fA ) ) * fIn;
diffuseColor.rgb = mix( vec3( 0.10, 0.066, 0.030 ), mix( vec3( 0.012, 0.011, 0.016 ), vec3( 0.13, 0.12, 0.13 ), fE ), fIn );
`;
const LIT = `
{
  vec4 t = texelFetch( tTile, ivec2( fI ), 0 ); vec2 q = fQ + fS * 0.024, u = q / fH; // the bottom of the light box lies deeper, so it moves against the glass as you walk
  float over = max( abs( u.x ), abs( u.y ) ), wall = smoothstep( 0.97, 1.06, over ), body = mix( 0.34, 1.0, exp( - 1.15 * dot( u, u ) ) );
  body = mix( body, 0.62 - 0.30 * smoothstep( 1.0, 1.35, over ), wall );
  if ( uFine > 0.5 ) { vec2 g = ( fract( q / 0.0565 + 0.5 ) - 0.5 ) * 0.0565; body *= mix( 1.0, 0.72 + 0.95 * exp( - dot( g, g ) / 0.00016 ), ( 1.0 - wall ) * ( 1.0 - smoothstep( 0.004, 0.014, fA ) ) ); }
  float rim = exp( min( fD, 0.0 ) * 75.0 ), dark = 1.0;
  for ( int i = 0; i < uFeetN; i ++ ) { vec2 e = vF - uFeet[ i ].xy; dark *= 1.0 - 0.80 * uFeet[ i ].z * exp( - dot( e, e ) / 0.0075 ); } // a foot stands on the light
  vec3 c = t.rgb * ( body + 0.85 * rim + 0.80 * fE ) + ( vec3( 0.55, 0.5, 0.45 ) + t.rgb * 0.4 ) * t.a * ( 0.55 * body * body + 0.5 * fE );
  c += vec3( 0.010, 0.007, 0.012 ) * ( 0.3 + rim );
  totalEmissiveRadiance += c * fIn * dark + t.rgb * 0.10 * ( 1.0 - fIn );
}
`;
const MIRROR = `
if ( uMirror > 0.0 ) {
  vec2 m = gl_FragCoord.xy / uDots; float k = 0.0032; vec4 s = texture2D( tMirror, m ) * 0.4; s += ( texture2D( tMirror, m + vec2( k, 0.0 ) ) + texture2D( tMirror, m - vec2( k, 0.0 ) ) + texture2D( tMirror, m + vec2( 0.0, k * 1.6 ) ) + texture2D( tMirror, m - vec2( 0.0, k * 1.6 ) ) ) * 0.15;
  float f = 0.42 + 0.58 * pow( 1.0 - saturate( fV.y ), 1.6 ); outgoingLight = mix( outgoingLight, outgoingLight * 0.55 + s.rgb / max( s.a, 0.01 ), saturate( s.a * f * uMirror * fIn * ( 1.0 - 0.5 * fE ) ) );
}
#include <opaque_fragment>`;

/** The rim: walnut, a thin brass line inside, brass corners. */
function rim(materials, parent) {
  const B = new Batch(), h = TOP + 0.004;
  for (const s of [-1, 1]) {
    B.add('lacquer', rbox((HX + RIM) * 2, h, RIM, 0.010, 3), { p: [0, h / 2, s * (HZ + RIM / 2)], c: '#6f4429', uv: [1, 1, 0.3 * s, 0.1] }); B.add('lacquer', rbox(RIM, h, HZ * 2, 0.010, 3), { p: [s * (HX + RIM / 2), h / 2, 0], c: '#6a4027', uv: [1, 1, 0.2, 0.4 * s] });
    B.add('metal', new T.BoxGeometry(HX * 2 + 0.012, 0.004, 0.006), { p: [0, TOP + 0.0012, s * (HZ + 0.003)], c: '#c9a052' }); B.add('metal', new T.BoxGeometry(0.006, 0.004, HZ * 2), { p: [s * (HX + 0.003), TOP + 0.0012, 0], c: '#c9a052' });
    for (const q of [-1, 1]) B.add('metal', rbox(RIM + 0.012, h + 0.004, RIM + 0.012, 0.010, 3), { p: [s * (HX + RIM / 2), h / 2, q * (HZ + RIM / 2)], c: '#b98f45' });
  }
  B.add('matte', new T.BoxGeometry(HX * 2, 0.02, HZ * 2), { p: [0, 0.012, 0], c: '#0a0809' }); B.build(materials, parent);
}
const flat = (w, d) => new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
const add = (o) => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, ...o });

export class Tiles {
  constructor({ materials, holder }) {
    this.holder = holder; this.group = new T.Group(); this.group.name = 'floor of lights'; rim(materials, this.group); this.level = 1; this.time = 0;
    /** what each tile shows: red, green, blue (over 1 = glows), and how white-hot it is */ this.light = new Float32Array(TILES * 4);
    this.tex = new T.DataTexture(this.light, ACROSS, DEEP, T.RGBAFormat, T.FloatType); this.tex.minFilter = this.tex.magFilter = T.NearestFilter; this.tex.needsUpdate = true;
    const u = this.u = { tTile: U(this.tex), tMirror: U(null), uEye: U(new T.Vector3()), uFeet: U(Array.from({ length: 8 }, () => new T.Vector4())), uFeetN: U(0), uMirror: U(0), uFine: U(1), uDots: U(new T.Vector2(1, 1)), uTime: U(0) };
    const glass = new T.MeshStandardMaterial({ roughness: 0.12, metalness: 0, envMapIntensity: 1.25 });
    glass.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u); s.vertexShader = 'varying vec2 vF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = position.xz;');
      s.fragmentShader = LOOK + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + TILE).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( 0.42, mix( 0.17, 0.55, fE ), fIn );')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + LIT).replace('#include <opaque_fragment>', MIRROR);
    };
    this.glass = new T.Mesh(flat(HX * 2, HZ * 2), glass); this.glass.position.y = TOP; this.glass.receiveShadow = true; this.glass.name = 'glass'; this.group.add(this.glass);
    this.decals(); this.beams(); this.sparks(); this.mirror(); holder.add(this.group);
  }

  // ---- footprints and rings: flat pictures on the glass that fade by themselves ----
  decals() {
    const g = new T.InstancedBufferGeometry(), q = flat(1, 1), n = PRINTS; g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n;
    this.dAt = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.dHow = new T.InstancedBufferAttribute(new Float32Array(n * 4).fill(-99), 4); this.dCol = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.dNext = 0;
    for (const [k, a] of [['aAt', this.dAt], ['aHow', this.dHow], ['aCol', this.dCol]]) g.setAttribute(k, a.setUsage(T.DynamicDrawUsage));
    this.prints = new T.Mesh(g, add({ uniforms: { uTime: this.u.uTime }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      // aAt: x, z, turn, side; aHow: born, lives, size, kind (0 a sole, 1 a ring)
      vertexShader: `attribute vec4 aAt, aHow; attribute vec3 aCol; uniform float uTime; varying vec2 vQ, vL; varying vec4 vHow; varying vec3 vC;
void main() { float age = uTime - aHow.x; vHow = vec4( age, max( aHow.y, 0.01 ), aAt.w, aHow.w ); vC = aCol; vec2 p = position.xz * ( age < aHow.y ? aHow.z : 0.0 ); vQ = p; float s = sin( aAt.z ), c = cos( aAt.z ); vec2 w = vec2( c * p.x + s * p.y, - s * p.x + c * p.y ) + aAt.xy; vL = w; gl_Position = projectionMatrix * modelViewMatrix * vec4( w.x, 0.0, w.y, 1.0 ); }`,
      fragmentShader: `varying vec2 vQ, vL; varying vec4 vHow; varying vec3 vC;
void main() { if ( abs( vL.x ) > ${F(HX)} || abs( vL.y ) > ${F(HZ)} ) discard; float k = clamp( vHow.x / vHow.y, 0.0, 1.0 ), a;
  if ( vHow.w > 0.5 ) { float r = length( vQ ), at = vHow.x * 2.5 + 0.06, w = 0.035 + 0.10 * vHow.x, d = ( r - at ) / w; a = exp( - d * d ) * pow( 1.0 - k, 1.6 ) * 0.9; vec2 g = vec2( fract( ( vL.x + ${F(HX)} ) / ${F(W)} ), fract( ( ${F(HZ)} - vL.y ) / ${F(D)} ) ); g = min( g, 1.0 - g ); a *= 0.55 + 0.9 * exp( - min( g.x, g.y ) * 16.0 ); }
  else { vec2 q = vQ; q.x -= 0.10 * q.y * vHow.z * step( 0.0, q.y ); float toe = length( ( q - vec2( 0.0, 0.045 ) ) / vec2( 0.046, 0.072 ) ), heel = length( ( q - vec2( 0.0, -0.058 ) ) / vec2( 0.032, 0.038 ) ), d = min( toe, heel ); a = ( 1.0 - smoothstep( 0.86, 1.0, d ) ) * ( 0.45 + 0.55 * smoothstep( 0.55, 0.95, d ) ) * pow( 1.0 - k, 1.4 ) + 0.16 * exp( - d * d * 0.9 ) * ( 1.0 - k ); }
  gl_FragColor = vec4( vC * a, 1.0 ); }` }));
    this.prints.position.y = TOP + 0.0012; this.prints.frustumCulled = false; this.prints.renderOrder = 40; this.group.add(this.prints);
  }
  decal(x, z, turn, side, lives, size, kind, c, k) { const i = this.dNext; this.dNext = (i + 1) % PRINTS; this.dAt.setXYZW(i, x, z, turn, side); this.dHow.setXYZW(i, this.time, lives, size, kind); this.dCol.setXYZ(i, c[0] * k, c[1] * k, c[2] * k); for (const a of [this.dAt, this.dHow, this.dCol]) a.needsUpdate = true; }
  print(x, z, yaw, side, c, lives) { this.decal(x, z, yaw, side, lives, 0.30, 0, c, 1.5); }
  ring(x, z, c, power) { this.decal(x, z, 0, 0, 1.15 * power, 6.4, 1, c, 1.7 * power); }

  // ---- light that rises from bright tiles ----
  beams() {
    const box = new T.BoxGeometry(W * 0.94, 1, D * 0.94), g = new T.InstancedBufferGeometry(); g.setIndex(Array.from(box.index.array).filter((_, i) => { const side = Math.floor(i / 6); return side !== 2 && side !== 3; })); g.setAttribute('position', box.attributes.position); g.instanceCount = TILES;
    this.beam = new T.Mesh(g, add({ uniforms: { tTile: this.u.tTile, uK: U(1) }, side: T.DoubleSide,
      vertexShader: `uniform sampler2D tTile; varying vec4 vB; varying vec3 vC;
void main() { ivec2 i = ivec2( gl_InstanceID % ${ACROSS}, gl_InstanceID / ${ACROSS} ); vec4 t = texelFetch( tTile, i, 0 ); float l = max( t.r, max( t.g, t.b ) ) + t.a * 0.8, k = smoothstep( 0.55, 2.4, l ); vC = ( t.rgb + t.a * 0.35 ) * k; float h = k > 0.0 ? 0.16 + 0.75 * k : 0.0;
  vec3 p = position; float v = p.y + 0.5; p.xz *= 1.0 + 0.10 * v; vB = vec4( position.x / ${F(W * 0.47)}, v, position.z / ${F(D * 0.47)}, k ); p.y = v * h; p.x += ( float( i.x ) + 0.5 ) * ${F(W)} - ${F(HX)}; p.z += ${F(HZ)} - ( float( i.y ) + 0.5 ) * ${F(D)}; gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 ); }`,
      fragmentShader: `uniform float uK; varying vec4 vB; varying vec3 vC;
void main() { if ( vB.w <= 0.0 ) discard; float v = 1.0 - vB.y, e = min( abs( vB.x ), abs( vB.z ) ); gl_FragColor = vec4( vC * uK * v * v * v * 0.13 * ( 1.0 - e * e ) * ( 1.0 - e * e ), 1.0 ); }` }));
    this.beam.position.y = TOP; this.beam.frustumCulled = false; this.beam.renderOrder = 41; this.group.add(this.beam);
  }

  // ---- sparks ----
  sparks() {
    const g = new T.BufferGeometry(), n = SPARKS, at = (k, v = 0) => new T.BufferAttribute(new Float32Array(n * k).fill(v), k).setUsage(T.DynamicDrawUsage); this.sAt = at(4, -99); this.sGo = at(4, 1); this.sCol = at(3); this.sNext = 0; g.setAttribute('position', at(3)); g.setAttribute('aAt', this.sAt); g.setAttribute('aGo', this.sGo); g.setAttribute('aCol', this.sCol);
    this.spark = new T.Points(g, add({ uniforms: { uTime: this.u.uTime, uDots: this.u.uDots },
      vertexShader: `attribute vec4 aAt, aGo; attribute vec3 aCol; uniform float uTime; uniform vec2 uDots; varying vec3 vC;
void main() { float a = max( uTime - aAt.w, 0.0 ), k = a / aGo.w; vC = aCol * ( k < 1.0 ? pow( 1.0 - k, 1.5 ) * smoothstep( 0.0, 0.06, a ) : 0.0 ) * ( 0.75 + 0.25 * sin( a * 23.0 + aAt.x * 40.0 ) );
  float d = ( 1.0 - exp( - 2.6 * a ) ) / 2.6; vec3 p = aAt.xyz + aGo.xyz * d; p.y += 0.10 * a * a; p.x += 0.03 * sin( a * 3.1 + aAt.z * 30.0 ); vec4 q = modelViewMatrix * vec4( p, 1.0 ); gl_Position = k < 1.0 ? projectionMatrix * q : vec4( 2.0, 2.0, 2.0, 1.0 ); gl_PointSize = clamp( uDots.y * 0.0125 / max( - q.z, 0.2 ), 1.5, 22.0 ); }`,
      fragmentShader: `varying vec3 vC;
void main() { vec2 q = gl_PointCoord - 0.5; float d = dot( q, q ) * 4.0; if ( d > 1.0 ) discard; gl_FragColor = vec4( vC * ( exp( - d * 5.0 ) * 1.6 + exp( - d * 40.0 ) * 2.0 ), 1.0 ); }` }));
    this.spark.frustumCulled = false; this.spark.position.y = TOP; this.spark.renderOrder = 42; this.group.add(this.spark);
  }
  burst(x, z, c, n, power) {
    if (!this.level) return; if (this.level < 2) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const k = this.sNext, a = Math.random() * 6.283, r = 0.05 + 0.13 * Math.random(), v = (0.35 + 0.9 * Math.random()) * power, w = Math.random() * 0.5; this.sNext = (k + 1) % SPARKS;
      this.sAt.setXYZW(k, x + Math.cos(a) * r, 0.01, z + Math.sin(a) * r, this.time + Math.random() * 0.05); this.sGo.setXYZW(k, Math.cos(a) * v * 0.8, (0.7 + 1.5 * Math.random()) * power, Math.sin(a) * v * 0.8, 0.6 + 0.9 * Math.random()); this.sCol.setXYZ(k, (c[0] + w) * 1.5, (c[1] + w) * 1.5, (c[2] + w) * 1.5);
    }
    this.sAt.needsUpdate = this.sGo.needsUpdate = this.sCol.needsUpdate = true;
  }

  // ---- the robots, upside down in the glass ----
  mirror() {
    const me = this, white = new T.Color(1, 1, 1); this.target = null; this.under = new T.PerspectiveCamera(); this.under.matrixAutoUpdate = this.under.matrixWorldAutoUpdate = false; this.stage = new T.Scene(); this.stage.matrixWorldAutoUpdate = false;
    this.back = new T.ShaderMaterial({ uniforms: { uShell: U(new T.Color()), uTop: U(0), uAt: U(new T.Vector3()), tTile: this.u.tTile, uLamp: U(0) }, side: T.BackSide, vertexColors: true, // the mirrored picture turns every surface the other way round
      vertexShader: `#include <common>
#include <skinning_pars_vertex>
varying vec3 vN, vP, vC;
void main() {
vC = color;
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vec4 w = modelMatrix * vec4( transformed, 1.0 ); vP = w.xyz; vN = mat3( modelMatrix ) * objectNormal; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 uShell, uAt; uniform float uTop, uLamp; uniform sampler2D tTile; varying vec3 vN, vP, vC;
void main() { float h = vP.y - uTop; if ( h < 0.0 ) discard; vec3 n = normalize( vN ); vec2 q = vec2( ( vP.x - uAt.x + ${F(HX)} ) / ${F(W)}, ( ${F(HZ)} - vP.z + uAt.z ) / ${F(D)} ); vec3 f = q.x > 0.0 && q.y > 0.0 && q.x < ${F(ACROSS)} && q.y < ${F(DEEP)} ? texelFetch( tTile, ivec2( q ), 0 ).rgb : vec3( 0.0 );
  vec3 c = vC * uShell; c = c * ( vec3( 1.00, 0.80, 0.64 ) * ( 0.62 + 0.38 * n.y ) + f * 1.10 * clamp( 0.45 - 0.55 * n.y, 0.0, 1.0 ) * exp( - 1.2 * h ) ) + uLamp * vC * 2.2; gl_FragColor = vec4( c, exp( - 0.60 * h ) ); }` });
    this.tint = function (r, s, c, g, m) { if (m !== me.back) return; const own = this.material, lamp = !!own.isMeshBasicMaterial; m.uniforms.uShell.value.copy(own.color && !lamp ? own.color : white); m.uniforms.uLamp.value = lamp ? 1 : 0; m.uniformsNeedUpdate = true; };
  }
  reflect(renderer, camera, robots) {
    const at = this.holder.position, list = robots.filter((r) => r.object.visible && Math.abs(r.x - at.x) < HX + 0.7 && Math.abs(r.z - at.z) < HZ + 0.7); this.u.uMirror.value = 0; if (!list.length) return;
    const s = renderer.getDrawingBufferSize(size), w = Math.ceil(s.x / 2), h = Math.ceil(s.y / 2); if (!this.target) this.target = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType }); else if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);
    const top = at.y + TOP, c = this.under, st = this.stage; flip.makeScale(1, -1, 1).setPosition(0, 2 * top, 0); c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrixInverse.copy(camera.projectionMatrixInverse); c.matrixWorld.multiplyMatrices(flip, camera.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.back.uniforms.uTop.value = top; this.back.uniforms.uAt.value.copy(at); st.overrideMaterial = this.back; st.children = list.map((r) => { for (const m of [...Object.values(r.meshes), r.cables.mesh]) m.onBeforeRender = this.tint; return r.object; });
    const old = renderer.getRenderTarget(), S = renderer.shadowMap, auto = S.autoUpdate, need = S.needsUpdate, clear = renderer.getClearColor(color).clone(), alpha = renderer.getClearAlpha(); S.autoUpdate = S.needsUpdate = false;
    renderer.setClearColor(0, 0); renderer.setRenderTarget(this.target); renderer.clear(); renderer.render(st, c); renderer.setRenderTarget(old); renderer.setClearColor(clear, alpha); S.autoUpdate = auto; S.needsUpdate = need; st.children = [];
    this.u.tMirror.value = this.target.texture; this.u.uMirror.value = 1;
  }

  quality(level) { this.level = level; this.u.uFine.value = level > 0 ? 1 : 0; this.beam.visible = this.spark.visible = level > 0; this.beam.material.uniforms.uK.value = level > 1 ? 1 : 0.7; if (level < 2) { this.u.uMirror.value = 0; this.target?.dispose(); this.target = null; } }
  update(dt) { this.time += dt; this.u.uTime.value = this.time; this.tex.needsUpdate = true; }
  /** Before the room is drawn. feet: [{ x, z, k }] local, k: how firmly it stands there */
  draw(renderer, camera, robots, feet) {
    this.u.uEye.value.copy(camera.position); this.holder.worldToLocal(this.u.uEye.value); this.u.uEye.value.y -= TOP; renderer.getDrawingBufferSize(this.u.uDots.value); const n = Math.min(8, feet.length); this.u.uFeetN.value = n; for (let i = 0; i < n; i++) this.u.uFeet.value[i].set(feet[i].x, feet[i].z, feet[i].k, 0);
    if (this.level > 1) this.reflect(renderer, camera, robots);
  }
}
const size = new T.Vector2(), flip = new T.Matrix4(), color = new T.Color();
