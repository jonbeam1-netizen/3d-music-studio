// Small life in the room, all of it cheap: a clock that runs, needles that move with the music, dust
// in the lamp light, a city that twinkles, and the haze around lamps.
import * as T from '../lib/three.module.min.js';
import { rbox, cyl } from '../core/geo.js';
import { canvas, toTex, glowTex } from '../core/textures.js';
import { rng, damp, clamp, TAU } from '../core/util.js';

const time = { value: 0 }, city = { value: 1 }, sunset = { value: 0 };
export const setSunset = (k) => { sunset.value = k; };

/** The view outside: some windows go dark and light again, stars flicker. */
export function cityMaterial(map) {
  const m = new T.MeshBasicMaterial({ map, color: new T.Color(0.95, 1.0, 1.15) });
  m.onBeforeCompile = (s) => {
    s.uniforms.uSun = sunset; s.uniforms.uTime = time; s.uniforms.uCity = city;
    s.fragmentShader = 'uniform float uTime, uCity, uSun;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 g = floor( vMapUv * vec2( 51.0, 32.0 ) ); float r = fract( sin( dot( g, vec2( 12.99, 78.23 ) ) ) * 43758.55 ), lit = smoothstep( 0.18, 0.42, diffuseColor.r - diffuseColor.b ) * step( vMapUv.y, 0.36 );
        float off = smoothstep( 0.62, 0.70, sin( uTime * ( 0.05 + 0.11 * r ) + r * 40.0 ) ) * step( 0.45, r );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.03, 0.05, 0.10 ), lit * off * 0.9 ); diffuseColor.rgb += lit * ( 1.0 - off ) * diffuseColor.rgb * uCity * 0.5;
        float star = smoothstep( 0.45, 0.8, min( diffuseColor.r, diffuseColor.g ) ) * step( 0.55, vMapUv.y ); if ( uSun > 0.0 ) { float l = dot( diffuseColor.rgb, vec3( 0.3, 0.5, 0.2 ) ), y = vMapUv.y; vec3 dusk = mix( vec3( 1.5, 0.62, 0.20 ), vec3( 0.42, 0.24, 0.46 ), smoothstep( 0.22, 1.0, y ) ); diffuseColor.rgb = mix( diffuseColor.rgb, dusk * smoothstep( 0.0, 0.055, l ) + lit * diffuseColor.rgb, uSun ); star *= 1.0 - uSun; }
        diffuseColor.rgb *= 1.0 + star * 0.7 * sin( uTime * ( 1.0 + 2.5 * r ) + r * 60.0 ); }`);
  };
  m.customProgramCacheKey = () => 'city'; return m;
}

/** A wall clock around p; the hands are moved by update(). */
export function clockFace(B, place) {
  B.add('wood', cyl(0.215, 0.215, 0.05, 40), { p: [0, 0, 0.026], r: [Math.PI / 2, 0, 0], c: '#a27550' }); B.add('matte', cyl(0.188, 0.188, 0.006, 40), { p: [0, 0, 0.052], r: [Math.PI / 2, 0, 0], c: '#efe4cb' });
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, big = i % 3 === 0; B.add('matte', rbox(big ? 0.012 : 0.006, big ? 0.036 : 0.022, 0.004, 0.001), { p: [Math.sin(a) * 0.158, Math.cos(a) * 0.158, 0.056], r: [0, 0, -a], c: '#2b211c' }); }
  const hands = new T.Group(); place(hands, B, [0, 0, 0.058]);
  const hand = (w, l, z, c) => { const g = new T.BoxGeometry(w, l, 0.003); g.translate(0, l / 2 - 0.022, z); const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: c, roughness: 0.5 })); hands.add(m); return m; };
  const h = hand(0.011, 0.105, 0, '#2b211c'), m = hand(0.008, 0.155, 0.004, '#2b211c'), s = hand(0.004, 0.17, 0.008, '#c9533a'); let last = -1, swing = 0;
  return { group: hands, update(dt) {
    const d = new Date(), sec = d.getSeconds(); if (sec !== last) { last = sec; swing = 0.07; h.rotation.z = -((d.getHours() % 12) + d.getMinutes() / 60) * TAU / 12; m.rotation.z = -(d.getMinutes() + sec / 60) * TAU / 60; }
    swing = damp(swing, 0, 16, dt); s.rotation.z = -sec * TAU / 60 + swing * Math.cos(swing * 260); // a small tick
  } };
}

let dial = null;
const dialTex = () => dial ??= toTex(canvas(256, 128, (x) => {
  const g = x.createRadialGradient(128, 130, 20, 128, 110, 170); g.addColorStop(0, '#ffe9b8'); g.addColorStop(1, '#e79f4a'); x.fillStyle = g; x.fillRect(0, 0, 256, 128); x.lineWidth = 3;
  for (let i = 0; i <= 10; i++) { const a = -0.92 + i / 10 * 1.84, hot = i > 7; x.strokeStyle = hot ? '#b8301e' : '#2b1a10'; x.beginPath(); x.moveTo(128 + Math.sin(a) * 88, 128 - Math.cos(a) * 88); x.lineTo(128 + Math.sin(a) * (i % 2 ? 98 : 106), 128 - Math.cos(a) * (i % 2 ? 98 : 106)); x.stroke(); }
  x.strokeStyle = '#b8301e'; x.lineWidth = 5; x.beginPath(); x.arc(128, 128, 82, -Math.PI / 2 + 0.92 * 0.45, -Math.PI / 2 + 0.92); x.stroke(); x.fillStyle = '#2b1a10'; x.font = '700 20px "Trebuchet MS", sans-serif'; x.textAlign = 'center'; x.fillText('LEVEL', 128, 84);
}), { repeat: false });
/** A lit meter with a needle, w wide, on a front panel facing +z. */
export function meter(B, place, w = 0.16) {
  const h = w * 0.5; B.add('satin', rbox(w + 0.022, h + 0.022, 0.012, 0.004), { p: [0, 0, 0.002], c: '#1d1a1a' });
  const g = new T.Group(); place(g, B, [0, 0, 0.009]); const face = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: dialTex(), color: '#9a9a9a' })); g.add(face);
  const n = new T.BoxGeometry(0.0028, h * 0.82, 0.001); n.translate(0, h * 0.41, 0); const needle = new T.Mesh(n, new T.MeshBasicMaterial({ color: '#1b0e08' })); needle.position.set(0, -h / 2, 0.002); g.add(needle);
  return { group: g, x: 0, v: 0, update(dt, level) { // a needle with a little weight
    const to = clamp(level, 0, 1.08), n = Math.max(1, Math.ceil(dt / 0.008)); for (let i = 0; i < n; i++) { this.v += ((to - this.x) * 260 - this.v * 21) * dt / n; this.x += this.v * dt / n; } needle.rotation.z = 0.92 - 1.84 * clamp(this.x, -0.02, 1.06); face.material.color.setScalar(0.62 + 0.55 * this.x);
  } };
}

/** A record in a frame: art for the wall. */
export function framedRecord(B, c, label) {
  B.add('wood', rbox(0.42, 0.42, 0.026, 0.006), { p: [0, 0, 0.013], c: '#6e4c36' }); B.add('matte', rbox(0.37, 0.37, 0.006, 0.002), { p: [0, 0, 0.025], c });
  const flat = [Math.PI / 2, 0, 0]; B.add('gloss', cyl(0.15, 0.15, 0.006, 40), { p: [0, 0, 0.031], r: flat, c: '#141015' }); for (const r of [0.078, 0.104, 0.13]) B.add('satin', new T.TorusGeometry(r, 0.0011, 4, 40), { p: [0, 0, 0.034], c: '#4a444c' });
  B.add('matte', cyl(0.05, 0.05, 0.003, 26), { p: [0, 0, 0.0345], r: flat, c: label }); B.add('matte', cyl(0.005, 0.005, 0.004, 8), { p: [0, 0, 0.0352], r: flat, c: '#141015' });
}

/** Dust: tiny dots that drift, moved by the graphics card. Most of them float in the lamp light. */
export function dust(box, shades, n = 340) {
  const q = rng(9), p = new Float32Array(n * 3), k = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (i % 5 < 3) { const s = shades[i % shades.length].l.position, y = q.range(0.5, s.y - 0.12), r = (s.y - y) * 0.85 * Math.sqrt(q()), a = q() * TAU; p.set([s.x + Math.cos(a) * r, y, s.z + Math.sin(a) * r], i * 3); k[i] = q.range(0.5, 1); }
    else { p.set([q.range(box.x0 + 1, box.x1 - 0.6), q.range(0.4, 2.6), q.range(box.z0 + 0.6, box.z1 - 0.8)], i * 3); k[i] = q.range(0.15, 0.5); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('bright', new T.BufferAttribute(k, 1));
  const high = { value: 900 }, amount = { value: 1 }, m = new T.ShaderMaterial({
    uniforms: { t: time, map: { value: glowTex(1.5) }, high, amount }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
    vertexShader: 'attribute float bright; varying float k; uniform float t, high; void main(){ float i = position.x * 91.7 + position.z * 37.3; vec3 p = position + vec3( 0.24 * sin( t * 0.11 + i ), 0.18 * sin( t * 0.07 + i * 2.1 ), 0.24 * cos( t * 0.09 + i * 1.3 ) ) + 0.03 * vec3( sin( t * 0.6 + i ), cos( t * 0.5 + i * 1.7 ), sin( t * 0.43 + i * 0.7 ) ); vec4 v = modelViewMatrix * vec4( p, 1.0 ); gl_Position = projectionMatrix * v; float d = max( 0.3, - v.z ); gl_PointSize = max( 1.2, 0.0065 * high * projectionMatrix[ 1 ][ 1 ] * 0.5 / d ); k = bright * smoothstep( 0.35, 1.0, d ) * ( 0.75 + 0.25 * sin( t * 0.9 + i ) ); }',
    fragmentShader: 'uniform sampler2D map; uniform float amount; varying float k; void main(){ gl_FragColor = vec4( vec3( 1.0, 0.76, 0.48 ) * 0.75, texture2D( map, gl_PointCoord ).a * k * amount ); }',
  });
  const o = new T.Points(g, m); o.frustumCulled = false; o.name = 'dust'; o.high = high; o.amount = amount; return o;
}
export const pass = (t, k = 1) => { time.value = t % 3600; city.value = k; };

/** A small glowing note over every spot that is playing by itself. */
export function signs(spots, scene) {
  const map = toTex(canvas(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, 'rgba(255,170,90,.55)'); g.addColorStop(1, 'rgba(255,150,70,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); x.fillStyle = '#fff2d2'; x.strokeStyle = '#fff2d2'; x.lineWidth = 3.4; for (const [a, b] of [[23, 44], [41, 40]]) { x.save(); x.translate(a, b); x.rotate(-0.35); x.beginPath(); x.ellipse(0, 0, 6.4, 4.6, 0, 0, TAU); x.fill(); x.restore(); } x.beginPath(); x.moveTo(28.4, 43); x.lineTo(28.4, 20); x.lineTo(46.4, 16); x.lineTo(46.4, 39); x.stroke(); x.lineWidth = 6; x.beginPath(); x.moveTo(28, 22); x.lineTo(47, 18); x.stroke(); }), { repeat: false });
  const list = spots.map((s) => { const o = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); o.visible = false; scene.add(o); return { s, o, k: 0 }; });
  return { update(t, dt, using, beat) { for (const e of list) { const { s, o } = e, on = s.gear.running && s !== using; e.k = damp(e.k, on ? 1 : 0, 6, dt); o.visible = e.k > 0.02; if (!o.visible) continue;
    const hop = beat == null ? 0 : Math.abs(Math.sin(beat * Math.PI)); o.position.set(s.place.x, s.place.y + (s.gear.tall ?? 0.36) + 0.17 + 0.035 * hop, s.place.z); o.scale.setScalar(0.17 + 0.03 * e.k); o.material.opacity = e.k; o.material.rotation = 0.10 * Math.sin(t * 2.2 + s.i); } } };
}
