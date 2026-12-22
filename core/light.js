// How lamps light a surface. Two ways, chosen by the picture quality:
//   'full'   every lamp is worked out for every dot of the picture, with its shadow (High)
//   'kept'   the light of all lamps, shadows included, is worked out once and kept in a small 3D
//            picture of the room and a fine picture of its floor (core/keptlight.js). A dot only
//            has to look it up, so the number of lamps costs nothing (Medium, Low)
// Works for every MeshStandardMaterial, also the ones made in robot/ and gear/.
import * as T from '../lib/three.module.min.js';

const U = (value) => ({ value });
export const light = {
  mode: 'full', lite: false,
  uniforms: {
    keptA: U(null), keptB: U(null), keptFloor: U(null), keptMin: U(new T.Vector3()), keptInv: U(new T.Vector3(1, 1, 1)), keptTop: U(new T.Vector4()), keptTopY: U(0),
    keptMin2: U(new T.Vector3()), keptInv2: U(new T.Vector3(1, 1, 1)), keptCut: U(-1e4), /** how far the light of the second room is turned up */ keptDim: U(1), keptBase: U(0), keptPart: U(new T.Vector4(1, 0, 1, 0)), // the second room: beyond keptCut; its floor; where its part of the pictures begins, and half a row of them
    moverMap: U(null), moverMatrix: U(new T.Matrix4()), moverPos: U(new T.Vector3()), moverDir: U(new T.Vector3()), moverColor: U(new T.Vector3()), moverCone: U(new T.Vector4()), moverK: U(new T.Vector3()),
    envCube: U(Array.from({ length: 6 }, () => new T.Vector3())),
  },
  key() { return this.mode === 'full' ? 'F' : this.lite ? 'L' : 'K'; },
};

function lightUp(s) {
  // In every way, also the full one that does not ask for them: a surface keeps the program of each way it was
  // drawn in, but only one list of values, that of the program built last. Without them there, going back to the
  // kept light would draw without its pictures: black floors and "two textures of different types" (tools/levels_check.py).
  for (const k in light.uniforms) s.uniforms[k] = light.uniforms[k];
  if (light.mode === 'full') return;
  s.fragmentShader = '#define KEPT_LIGHT\n' + (light.lite ? '#define KEPT_LITE\n' : '') + s.fragmentShader;
}
// Hooked in for all materials at once: a material may still set its own onBeforeCompile and cache key, both run after this.
Object.defineProperties(T.MeshStandardMaterial.prototype, {
  onBeforeCompile: { configurable: true, get() { const own = this.ownCompile; return (this.litCompile ??= function (s, r) { lightUp(s); own?.call(this, s, r); }); }, set(f) { this.ownCompile = f; this.litCompile = undefined; } },
  customProgramCacheKey: { configurable: true, get() { const own = this.ownKey; return () => (own ? own() : String(this.ownCompile || '')) + light.key(); }, set(f) { this.ownKey = f; } },
});

const C = T.ShaderChunk, swap = (chunk, a, b) => { if (!C[chunk].includes(a)) throw new Error('three.js changed: ' + chunk); C[chunk] = C[chunk].split(a).join(b); };

// ---- full: the same light as three.js makes, minus work that cannot be seen ----
// Lamps that do not reach the spot, or shine on its back, cost nothing; their shadow is not looked up either.
swap('lights_fragment_begin', 'RE_Direct( directLight,', 'if ( directLight.visible ) RE_Direct( directLight,');
swap('lights_fragment_begin', '( directLight.visible && receiveShadow )', '( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 )');
// Where a dot lies in each lamp's shadow picture is only worked out for the lamps that reach it. (three.js hands
// nine extra values from every corner to every dot, which is slow and too many for some phones.)
C.shadowmap_pars_vertex = C.shadowmap_pars_vertex.replace('varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];', '');
{ // drop the loop that fills them
  const v = C.shadowmap_vertex, at = v.lastIndexOf('#if NUM_SPOT_LIGHT_COORDS > 0'); let depth = 0, end = at;
  if (at < 0) throw new Error('three.js changed: shadowmap_vertex');
  for (const m of v.slice(at).matchAll(/#(if|endif)[^\n]*/g)) { depth += m[1] === 'if' ? 1 : -1; if (!depth) { end = at + m.index + m[0].length; break; } }
  C.shadowmap_vertex = v.slice(0, at) + v.slice(end);
}
swap('shadowmap_pars_fragment', 'varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];', 'uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];');
swap('lights_fragment_begin', 'vSpotLightCoord[ i ] )', 'spotLightMatrix[ i ] * vec4( worldAt + worldFlat * spotLightShadow.shadowNormalBias, 1.0 ) )');

// ---- kept: look the light up ----
C.lights_pars_begin += `
#ifdef KEPT_LIGHT
uniform highp sampler3D keptA; uniform highp sampler3D keptB; uniform sampler2D keptFloor; uniform vec3 keptMin; uniform vec3 keptInv; uniform vec4 keptTop; uniform float keptTopY; uniform vec3 keptMin2; uniform vec3 keptInv2; uniform float keptCut; uniform float keptDim; uniform float keptBase; uniform vec4 keptPart;
uniform sampler2D moverMap; uniform mat4 moverMatrix; uniform vec3 moverPos; uniform vec3 moverDir; uniform vec3 moverColor; uniform vec4 moverCone; uniform vec3 moverK;
uniform vec3 envCube[ 6 ];
// how much of the kept light falls on a surface looking along n: d = where it mostly comes from, f = how much it agrees
float keptShare( const in vec3 n, const in vec3 d, const in float f ) { float a = ( 1.0 - f ) / ( 1.0 + f ), q = 0.5 + 0.5 * dot( n, d ); return 0.25 * ( a + ( 1.0 - a ) * ( 2.0 + 2.0 * f ) * pow( max( q, 1e-3 ), 1.0 + 2.0 * f ) ); }
float moverAt( const in vec2 uv, const in float z ) { vec4 v = texture2D( moverMap, uv ); return step( z, dot( v, vec4( 255.0 / 256.0, 255.0 / 65536.0, 255.0 / 16777216.0, 1.0 / 16777216.0 ) ) ); }
float moverSoft( const in vec2 uv, const in float z ) {
  vec2 p = uv * moverK.y - 0.5, f = fract( p ), b = ( floor( p ) + 0.5 ) / moverK.y; vec2 e = vec2( 1.0 / moverK.y, 0.0 );
  #ifdef KEPT_LITE
  return mix( mix( moverAt( b, z ), moverAt( b + e.xy, z ), f.x ), mix( moverAt( b + e.yx, z ), moverAt( b + e.xx, z ), f.x ), f.y );
  #else
  float s = 0.0; for ( int j = -1; j <= 2; j ++ ) for ( int i = -1; i <= 2; i ++ ) { vec2 w = abs( vec2( float( i ), float( j ) ) - f ); w = max( vec2( 0.0 ), 1.0 - 0.5 * w ); s += w.x * w.y * moverAt( b + vec2( float( i ), float( j ) ) * e.x, z ); }
  return s * 0.25;
  #endif
}
vec3 envFrom( const in vec3 d ) { vec3 s = d * d; return s.x * ( d.x > 0.0 ? envCube[ 0 ] : envCube[ 1 ] ) + s.y * ( d.y > 0.0 ? envCube[ 2 ] : envCube[ 3 ] ) + s.z * ( d.z > 0.0 ? envCube[ 4 ] : envCube[ 5 ] ); }
#endif`;
swap('lights_fragment_begin', 'IncidentLight directLight;', `IncidentLight directLight;
vec3 worldAt = cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz, worldFlat = inverseTransformDirection( nonPerturbedNormal, viewMatrix );`);
C.lights_fragment_begin += `
#ifdef KEPT_LIGHT
{
  vec3 n = inverseTransformDirection( normal, viewMatrix ), q = worldAt + worldFlat * 0.11; bool low = worldAt.z < keptCut; vec2 ground;
  if ( low ) { q = ( q - keptMin2 ) * keptInv2; ground = vec2( q.x, mix( keptPart.z, 1.0, clamp( q.z, 0.002, 1.0 ) ) ); q.y = mix( keptPart.x, 1.0, clamp( q.y, 0.0, 1.0 ) ); q.y = max( q.y, keptPart.x + keptPart.y ); }
  else { q = ( q - keptMin ) * keptInv; ground = vec2( q.x, keptPart.z * clamp( q.z, 0.0, 0.998 ) ); q.y = min( q.y * keptPart.x, keptPart.x - keptPart.y ); }
  vec4 a = texture( keptA, q.xzy ), b = texture( keptB, q.xzy ); float dim = low ? keptDim : 1.0; a.rgb *= dim;
  vec3 d = b.xyz / max( b.w, 1e-4 ); float f = clamp( length( d ), 1e-3, 0.995 ); d /= f;
  float share = keptShare( n, d, f ); vec3 e = a.rgb * share, sheen = a.rgb;
  vec2 in2 = keptTop.zw - abs( worldAt.xz - keptTop.xy ); float top = low ? keptBase : min( in2.x, in2.y ) > 0.0 ? keptTopY : 0.0;
  if ( abs( worldAt.y - top - 0.02 ) < 0.045 && worldFlat.y > 0.6 ) { vec3 g = texture2D( keptFloor, ground ).rgb * dim; float s0 = max( keptShare( worldFlat, d, f ), 0.02 ); e = g * clamp( share / s0, 0.0, 1.8 ); sheen = min( g / s0, a.rgb * 2.0 ); }
  if ( moverK.x > 0.0 && receiveShadow ) { // the shadow of whoever walks here, in the light of the nearest lamp
    vec3 l = moverPos - worldAt; float far = length( l ); l /= far; float c = dot( l, moverDir );
    if ( c > moverCone.x && dot( worldFlat, l ) > 0.0 && far < moverCone.z ) {
      vec4 m = moverMatrix * vec4( worldAt + worldFlat * 0.018, 1.0 ); m.xyz /= m.w;
      float lit = moverSoft( m.xy, m.z - 0.0008 );
      if ( lit < 1.0 ) {
        float power = smoothstep( moverCone.x, moverCone.y, c ) * pow( max( far, 0.1 ), - moverCone.w ) * pow2( saturate( 1.0 - pow4( far / moverCone.z ) ) );
        vec3 own = moverColor * power; float have = dot( e, vec3( 0.3, 0.6, 0.1 ) ), lamp = dot( own, vec3( 0.3, 0.6, 0.1 ) ) * saturate( dot( n, l ) );
        float k = max( 0.22, 1.0 - ( 1.0 - lit ) * moverK.x * lamp / max( max( have, lamp ), 1e-4 ) ); e *= k; sheen *= k;
      }
    }
  }
  irradiance += e;
  #if defined( RE_Direct )
  vec3 toLamp = normalize( ( viewMatrix * vec4( d, 0.0 ) ).xyz ); float face = saturate( dot( normal, toLamp ) );
  if ( face > 0.0 ) { PhysicalMaterial wide = material; wide.roughness = max( wide.roughness, 0.26 + 0.5 * ( 1.0 - f ) ); reflectedLight.directSpecular += face * sheen * f * f * BRDF_GGX( toLamp, geometryViewDir, normal, wide ); } // several lamps in one: a softer glint
  #endif
}
#endif`;
// Low: the soft light and the dull reflections of the room come from six colours instead of a picture.
swap('lights_fragment_maps', 'iblIrradiance += getIBLIrradiance( geometryNormal );', `
    #ifdef KEPT_LITE
    iblIrradiance += envFrom( inverseTransformDirection( geometryNormal, viewMatrix ) ) * PI * envMapIntensity;
    #else
    iblIrradiance += getIBLIrradiance( geometryNormal );
    #endif`);
swap('lights_fragment_maps', 'radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', `
    #ifdef KEPT_LITE
    if ( material.roughness > 0.42 ) radiance += envFrom( inverseTransformDirection( normalize( mix( reflect( - geometryViewDir, geometryNormal ), geometryNormal, material.roughness * material.roughness ) ), viewMatrix ) ) * envMapIntensity; else
    #endif
    radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );`);
