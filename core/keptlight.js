// Works out the light of every lamp once, on the graphics card, and keeps it (see core/light.js):
//   A  how much light arrives at each point of the room, all directions together
//   B  where it mostly comes from, weighted by brightness, and that brightness
//   floor  a fine picture of the light on the floor, where shadows are looked at most
// Two rooms share the pictures: the studio in the lower layers, the basement in the ones above (light.js asks with keptCut which one it is).
import * as T from '../lib/three.module.min.js';
import { light } from './light.js';

const NX = 128, NZ = 112, NY = [28, 36], ALL = NY[0] + NY[1], FLOOR = 1024;
const LAMP = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform vec3 at, dir, color; uniform vec4 cone; // cone: outer, inner, reach, fall-off
uniform float spot, hasMap; uniform sampler2D map; uniform mat4 toMap; uniform vec2 one;
vec3 fall( vec3 p, out vec3 l ) {
  l = at - p; float d = length( l ); l /= max( d, 1e-4 );
  float k = pow( max( d, 0.1 ), - cone.w ), r = d / cone.z; r = clamp( 1.0 - r * r * r * r, 0.0, 1.0 ); k = min( k, 100.0 ) * r * r;
  if ( spot > 0.5 ) k *= smoothstep( cone.x, cone.y, dot( l, dir ) );
  return color * k;
}
float lit( vec3 p, float wide, float bias ) {
  if ( hasMap < 0.5 ) return 1.0;
  vec4 c = toMap * vec4( p, 1.0 ); c.xyz /= c.w; c.z -= bias;
  if ( c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0 ) return 1.0;
  float s = 0.0;
  for ( int j = 0; j < 4; j ++ ) for ( int i = 0; i < 4; i ++ ) { vec4 v = textureLod( map, c.xy + ( vec2( float( i ), float( j ) ) - 1.5 ) * wide * one, 0.0 ); s += step( c.z, dot( v, vec4( 255.0 / 256.0, 255.0 / 65536.0, 255.0 / 16777216.0, 1.0 / 16777216.0 ) ) ); }
  return s / 16.0;
}`;
const BOX = LAMP + /* glsl */`
uniform vec3 lo, cell; uniform float layer, second;
void main() {
  vec3 p = lo + vec3( gl_FragCoord.x, layer + 0.5, gl_FragCoord.y ) * cell, l, mid; fall( p, mid ); float s = 0.0;
  for ( int i = 0; i < 4; i ++ ) { float a = float( i ); vec3 o = ( vec3( mod( a, 2.0 ), mod( a + floor( a / 2.0 ), 2.0 ), floor( a / 2.0 ) ) - 0.5 ) * 0.55; s += lit( p + o * cell, 2.5, 0.0012 ); }
  vec3 c = fall( p, l ) * s * 0.25; float w = dot( c, vec3( 0.3, 0.6, 0.1 ) );
  gl_FragColor = second > 0.5 ? vec4( l * w, w ) : vec4( c, 1.0 );
}`;
const GROUND = LAMP + /* glsl */`
uniform vec3 lo, size; uniform vec4 top; uniform float topY, base;
void main() {
  vec3 p = vec3( lo.x + vUv.x * size.x, base + 0.022, lo.z + vUv.y * size.z ), l; vec2 q = top.zw - abs( p.xz - top.xy ); if ( min( q.x, q.y ) > 0.0 ) p.y += topY;
  vec3 c = fall( p, l ); gl_FragColor = vec4( c * max( 0.0, l.y ) * lit( p, 1.1, 0.0009 ), 1.0 );
}`;

export class KeptLight {
  /** boxes: for each room { x0, x1, y0, y1, z0, z1 }, y0 = its floor; top: a raised part of the first floor { x, z, w, d, h }; cut: beyond this z it is the second room */
  constructor(renderer, boxes, top, cut) {
    this.r = renderer; this.top = top; this.cut = cut; this.ready = false; this.full = [false, false]; const { lo, size } = this.rooms = { lo: new T.Vector3(), size: new T.Vector3() };
    this.boxes = boxes.map((b) => ({ base: b.y0, lo: new T.Vector3(b.x0 - 0.15, b.y0 - 0.05, b.z0 - 0.15), size: new T.Vector3(b.x1 - b.x0 + 0.3, b.y1 - b.y0 + 0.1, b.z1 - b.z0 + 0.3) }));
    const U = (value) => ({ value });
    const own = { at: U(new T.Vector3()), dir: U(new T.Vector3()), color: U(new T.Vector3()), cone: U(new T.Vector4()), spot: U(0), hasMap: U(0), map: U(null), toMap: U(new T.Matrix4()), one: U(new T.Vector2()), lo: U(lo) };
    const mk = (fragmentShader, more) => new T.ShaderMaterial({ uniforms: { ...own, ...more }, fragmentShader, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }', depthTest: false, depthWrite: false, toneMapped: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor });
    this.box = mk(BOX, { cell: U(new T.Vector3()), layer: U(0), second: U(0) });
    this.ground = mk(GROUND, { size: U(size), top: U(new T.Vector4(top.x, top.z, top.w / 2, top.d / 2)), topY: U(top.h), base: U(0) }); this.own = own;
    this.scene = new T.Scene(); this.cam = new T.Camera(); this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.box); this.quad.frustumCulled = false; this.scene.add(this.quad);
  }
  targets() {
    if (this.a) return; const o = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false };
    this.a = new T.WebGL3DRenderTarget(NX, NZ, ALL, o); this.b = new T.WebGL3DRenderTarget(NX, NZ, ALL, o); for (const t of [this.a, this.b]) { Object.assign(t.texture, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, type: T.HalfFloatType, format: T.RGBAFormat, generateMipmaps: false }); t.texture.wrapR = T.ClampToEdgeWrapping; }
    const [A, B] = this.boxes; this.tall = this.boxes.map((b) => Math.round(FLOOR * b.size.z / b.size.x)); const tall = this.tall[0] + this.tall[1]; this.floor = new T.WebGLRenderTarget(FLOOR, tall, o); this.floor.scissorTest = true;
    const u = light.uniforms; u.keptA.value = this.a.texture; u.keptB.value = this.b.texture; u.keptFloor.value = this.floor.texture; u.keptMin.value.copy(A.lo); u.keptInv.value.set(1 / A.size.x, 1 / A.size.y, 1 / A.size.z); u.keptMin2.value.copy(B.lo); u.keptInv2.value.set(1 / B.size.x, 1 / B.size.y, 1 / B.size.z); u.keptCut.value = this.cut; u.keptBase.value = B.base; u.keptPart.value.set(NY[0] / ALL, 0.5 / ALL, this.tall[0] / tall, 0.5 / tall); u.keptTop.value.set(this.top.x, this.top.z, this.top.w / 2, this.top.d / 2); u.keptTopY.value = this.top.h;
  }
  /** lamps: all spot and point lights; map(lamp) gives its shadow picture or null; n: which room; add: these lamps come on top of what is there */
  fill(lamps, map, n = 0, add = false) {
    this.targets(); const own = this.boxes[n], first = n ? NY[0] : 0, many = NY[n]; this.rooms.lo.copy(own.lo); this.rooms.size.copy(own.size); this.box.uniforms.cell.value.set(own.size.x / NX, own.size.y / many, own.size.z / NZ); { const g = this.ground.uniforms, y = n ? this.tall[0] : 0; g.base.value = own.base; g.topY.value = n ? 0 : this.top.h; this.floor.viewport.set(0, y, FLOOR, this.tall[n]); this.floor.scissor.copy(this.floor.viewport); } const r = this.r, before = r.getRenderTarget(), auto = r.autoClear, tone = r.info.autoReset, clear = new T.Color(), alpha = r.getClearAlpha(); r.getClearColor(clear); r.setClearColor(0x000000, 0); r.autoClear = false;
    const set = (l) => {
      const o = this.own; o.at.value.setFromMatrixPosition(l.matrixWorld); o.color.value.set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity); o.spot.value = l.isSpotLight ? 1 : 0;
      if (l.isSpotLight) { o.dir.value.setFromMatrixPosition(l.target.matrixWorld).sub(o.at.value).normalize().negate(); o.cone.value.set(Math.cos(l.angle), Math.cos(l.angle * (1 - l.penumbra)), l.distance, l.decay); } else o.cone.value.set(0, 0, l.distance, l.decay);
      const m = map(l); o.hasMap.value = m ? 1 : 0; o.map.value = m; if (m) { o.toMap.value.copy(l.shadow.matrix); o.one.value.set(1 / m.image.width, 1 / m.image.height); }
    };
    const all = lamps.filter((l) => l.intensity > 0);
    this.quad.material = this.ground; r.setRenderTarget(this.floor); if (!add) r.clear(); for (const l of all) { set(l); r.render(this.scene, this.cam); }
    this.quad.material = this.box; const u = this.box.uniforms, y0 = own.lo.y, dy = own.size.y / many;
    if (!add) for (const t of [this.a, this.b]) for (let k = 0; k < many; k++) { r.setRenderTarget(t, first + k); r.clear(); }
    for (const l of all) { set(l); const y = this.own.at.value.y; for (const [t, second] of [[this.a, 0], [this.b, 1]]) { u.second.value = second; for (let k = 0; k < many; k++) { if (Math.abs(y0 + (k + 0.5) * dy - y) > l.distance) continue; u.layer.value = k; r.setRenderTarget(t, first + k); r.render(this.scene, this.cam); } } }
    r.setRenderTarget(before); r.setClearColor(clear, alpha); r.autoClear = auto; r.info.autoReset = tone; if (n === 0) this.ready = true; this.full[n] = true;
  }
}
