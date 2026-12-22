// Finishing pass: soft shade in corners (AO), glow around lamps (bloom), film-like colour.
import * as T from '../lib/three.module.min.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const mk = (frag, uniforms, extra = {}) => new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
const U = (v = null) => ({ value: v });

const SMALL = { format: T.RGBFormat, internalFormat: 'R11F_G11F_B10F' };
export class Post {
  constructor(renderer) {
    this.r = renderer; this.ao = true; this.bloom = true; this.samples = 4; this.small = false; this.bloomStep = 2; this.glow = 1; this.bright = 1; this.warm = 0; // see core/quality.js
    this.scene = new T.Scene(); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new T.Mesh(g); this.quad.frustumCulled = false; this.scene.add(this.quad);

    this.aoMat = mk(`
      varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 pInv, proj; uniform vec2 px; uniform float radius;
      vec3 vp(vec2 u){ vec4 c = pInv * vec4(vec3(u, textureLod(tDepth, u, 0.0).x) * 2.0 - 1.0, 1.0); return c.xyz / c.w; }
      void main(){
        vec3 P = vp(vUv);
        if (-P.z > 40.0) { gl_FragColor = vec4(1.0, -P.z, 0.0, 1.0); return; }
        vec3 r = vp(vUv + vec2(px.x, 0.)) - P, l = P - vp(vUv - vec2(px.x, 0.));
        vec3 t = vp(vUv + vec2(0., px.y)) - P, b = P - vp(vUv - vec2(0., px.y));
        vec3 N = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
        float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float occ = 0.0, sr = radius * proj[1][1] * 0.5 / -P.z;
        vec2 asp = vec2(px.x / px.y, 1.0);
        for (int i = 0; i < 12; i++) {
          float k = (float(i) + n) / 12.0, a = float(i) * 2.39996 + n * 6.2831853;
          vec2 o = vec2(cos(a), sin(a)) * sr * k * asp;
          vec3 d = vp(vUv + o) - P; float q = dot(d, d);
          occ += max(0.0, dot(N, d) - 0.012 * -P.z * 0.3 - 0.004) / (q + 0.004) * max(0.0, 1.0 - q / (radius * radius)) * 0.42;
        }
        gl_FragColor = vec4(clamp(1.0 - occ * 2.0 / 12.0 * 1.25, 0.0, 1.0), -P.z, 0.0, 1.0);
      }`, { tDepth: U(), pInv: U(new T.Matrix4()), proj: U(new T.Matrix4()), px: U(new T.Vector2()), radius: U(0.42) });
    this.aoBlur = mk(`
      varying vec2 vUv; uniform sampler2D tMap; uniform vec2 dir;
      void main(){ vec2 c = texture2D(tMap, vUv).xy; float s = c.x, w = 1.0;
        for (int i = -4; i <= 4; i++) { vec2 q = textureLod(tMap, vUv + dir * float(i), 0.0).xy;
          float k = (i == 0 ? 0.0 : 1.0) * exp(-float(i*i) * 0.09) * max(0.0, 1.0 - abs(q.y - c.y) * 9.0 / (0.3 + c.y * 0.25)); s += q.x * k; w += k; }
        gl_FragColor = vec4(s / w, c.y, 0.0, 1.0); }`, { tMap: U(), dir: U(new T.Vector2()) });
    this.pre = mk(`
      varying vec2 vUv; uniform sampler2D tMap; uniform vec2 px;
      vec3 s(vec2 o){ vec3 c = min(texture2D(tMap, vUv + o * px).rgb, vec3(24.0)); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.75, 2.2, l); return c / (1.0 + l * 0.12); }
      void main(){ gl_FragColor = vec4((s(vec2(-1.,-1.)) + s(vec2(1.,-1.)) + s(vec2(-1.,1.)) + s(vec2(1.,1.))) * 0.25, 1.0); }`, { tMap: U(), px: U(new T.Vector2()) });
    this.down = mk(`
      varying vec2 vUv; uniform sampler2D tMap; uniform vec2 px;
      void main(){ vec3 c = texture2D(tMap, vUv).rgb * 0.25;
        c += (texture2D(tMap, vUv + px * vec2(1.5, 0.)).rgb + texture2D(tMap, vUv - px * vec2(1.5, 0.)).rgb + texture2D(tMap, vUv + px * vec2(0., 1.5)).rgb + texture2D(tMap, vUv - px * vec2(0., 1.5)).rgb) * 0.125;
        c += (texture2D(tMap, vUv + px * 1.5).rgb + texture2D(tMap, vUv - px * 1.5).rgb + texture2D(tMap, vUv + px * vec2(1.5, -1.5)).rgb + texture2D(tMap, vUv + px * vec2(-1.5, 1.5)).rgb) * 0.0625;
        gl_FragColor = vec4(c, 1.0); }`, { tMap: U(), px: U(new T.Vector2()) });
    this.up = mk(`
      varying vec2 vUv; uniform sampler2D tMap; uniform vec2 px; uniform float k;
      void main(){ vec3 c = texture2D(tMap, vUv).rgb * 4.0;
        c += (texture2D(tMap, vUv + px * vec2(1., 0.)).rgb + texture2D(tMap, vUv - px * vec2(1., 0.)).rgb + texture2D(tMap, vUv + px * vec2(0., 1.)).rgb + texture2D(tMap, vUv - px * vec2(0., 1.)).rgb) * 2.0;
        c += texture2D(tMap, vUv + px).rgb + texture2D(tMap, vUv - px).rgb + texture2D(tMap, vUv + px * vec2(1., -1.)).rgb + texture2D(tMap, vUv + px * vec2(-1., 1.)).rgb;
        gl_FragColor = vec4(c / 16.0 * k, 1.0); }`, { tMap: U(), px: U(new T.Vector2()), k: U(1) },
      { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor });
    this.final = mk(`
      varying vec2 vUv; uniform sampler2D tMap, tAO, tBloom; uniform float useAO, useBloom, exposure, time, aspect; uniform vec3 tone;
      vec3 aces(vec3 c){
        const mat3 A = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
        const mat3 B = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
        c = A * c; vec3 a = c * (c + 0.0245786) - 0.000090537, b = c * (0.983729 * c + 0.4329510) + 0.238081; return clamp(B * (a / b), 0.0, 1.0); }
      uniform float edges; uniform vec2 px;
      float lum(vec2 o){ vec3 c = textureLod(tMap, vUv + o * px, 0.0).rgb; float l = dot(c, vec3(0.3, 0.6, 0.1)); return l / (l + 0.5); }
      vec3 smoothEdges(vec3 c){ // finds the way an edge runs from four neighbours and blends along it
        float a = lum(vec2(-1., -1.)), b = lum(vec2(1., -1.)), d = lum(vec2(-1., 1.)), e = lum(vec2(1., 1.)), m = dot(c, vec3(0.3, 0.6, 0.1)); m = m / (m + 0.5);
        float lo = min(m, min(min(a, b), min(d, e))), hi = max(m, max(max(a, b), max(d, e))); if (hi - lo < max(0.02, hi * 0.09)) return c;
        vec2 g = vec2((d + e) - (a + b), (a + d) - (b + e)); float r = max((a + b + d + e) * 0.03, 0.0078); g = clamp(g / (min(abs(g.x), abs(g.y)) + r), -6.0, 6.0) * px;
        vec3 q = 0.5 * (textureLod(tMap, vUv + g * (1.0 / 3.0 - 0.5), 0.0).rgb + textureLod(tMap, vUv + g * (2.0 / 3.0 - 0.5), 0.0).rgb), w = q * 0.5 + 0.25 * (textureLod(tMap, vUv - g * 0.5, 0.0).rgb + textureLod(tMap, vUv + g * 0.5, 0.0).rgb);
        float n = dot(w, vec3(0.3, 0.6, 0.1)); n = n / (n + 0.5); return n < lo || n > hi ? q : w; }
      void main(){
        vec3 c = texture2D(tMap, vUv).rgb; if (edges > 0.5) c = smoothEdges(c);
        float l = dot(c, vec3(0.3, 0.6, 0.1));
        float ao = mix(1.0, texture2D(tAO, vUv).x, useAO * (1.0 - smoothstep(0.9, 2.5, l)));
        c *= mix(vec3(ao * ao * 0.55 + ao * 0.45), vec3(1.0), (1.0 - ao) * vec3(0.16, 0.06, 0.02));
        c += texture2D(tBloom, vUv).rgb * useBloom * 0.055;
        vec2 q = vUv - 0.5; q.x *= mix(1.0, aspect, 0.35);
        c *= tone * (1.0 - 0.55 * smoothstep(0.32, 0.95, length(q)));
        c = aces(c);
        float g = dot(c, vec3(0.3, 0.59, 0.11));
        c = mix(vec3(g), c, 1.06);
        c = c * (1.0 - 0.018) + vec3(0.016, 0.011, 0.018) * (1.0 - c);        // lifted, slightly warm-violet blacks
        c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy + time * 61.0, vec2(0.06711056, 0.00583715)))) - 0.5;
        gl_FragColor = vec4(c + n * 0.008, 1.0);
      }`, { tMap: U(), tAO: U(), tBloom: U(), useAO: U(1), useBloom: U(1), exposure: U(1.15), tone: U(new T.Vector3()), edges: U(0), px: U(new T.Vector2()), time: U(0), aspect: U(1.78) });
  }
  setSize(w, h) {
    this.dispose();
    const o = { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
    let d = null; if (this.ao) { d = new T.DepthTexture(w, h, T.UnsignedIntType); d.format = T.DepthFormat; d.minFilter = d.magFilter = T.NearestFilter; }
    const m = { type: T.HalfFloatType, samples: this.samples }; if (d) m.depthTexture = d;
    if (this.small) Object.assign(m, SMALL), Object.assign(o, SMALL); // half the memory traffic, no see-through needed
    this.main = new T.WebGLRenderTarget(w, h, m);
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), g = this.bloomStep;
    if (this.ao) { const p = { ...o, format: T.RGBAFormat, internalFormat: null }; this.a = new T.WebGLRenderTarget(hw, hh, p); this.b = new T.WebGLRenderTarget(hw, hh, p); }
    this.mips = [];
    for (let i = 0, x = Math.ceil(w / g), y = Math.ceil(h / g); i < 7 - g / 2 && Math.min(x, y) > 8; i++) { this.mips.push(new T.WebGLRenderTarget(x, y, o)); x = Math.ceil(x / 2); y = Math.ceil(y / 2); }
    this.w = w; this.h = h;
  }
  dispose() { if (!this.main) return; this.main.depthTexture?.dispose(); for (const t of [this.main, this.a, this.b, ...this.mips]) t?.dispose(); this.a = this.b = null; }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera, time) {
    const r = this.r, f = this.final.uniforms;
    r.setRenderTarget(this.main); this.cut?.show(camera, this.main.width, this.main.height); try { r.render(scene, camera); } finally { this.cut?.hide(); }
    r.autoClear = false;
    if (this.ao && this.a) {
      const u = this.aoMat.uniforms;
      u.tDepth.value = this.main.depthTexture; u.pInv.value.copy(camera.projectionMatrixInverse); u.proj.value.copy(camera.projectionMatrix); u.px.value.set(1 / this.a.width, 1 / this.a.height);
      this.pass(this.aoMat, this.a);
      const b = this.aoBlur.uniforms;
      b.tMap.value = this.a.texture; b.dir.value.set(1 / this.a.width, 0); this.pass(this.aoBlur, this.b);
      b.tMap.value = this.b.texture; b.dir.value.set(0, 1 / this.a.height); this.pass(this.aoBlur, this.a);
    }
    if (this.bloom) {
      const m = this.mips;
      this.pre.uniforms.tMap.value = this.main.texture; this.pre.uniforms.px.value.set(0.5 / m[0].width, 0.5 / m[0].height); this.pass(this.pre, m[0]);
      for (let i = 1; i < m.length; i++) { this.down.uniforms.tMap.value = m[i - 1].texture; this.down.uniforms.px.value.set(1 / m[i - 1].width, 1 / m[i - 1].height); this.pass(this.down, m[i]); }
      for (let i = m.length - 1; i > 0; i--) { this.up.uniforms.tMap.value = m[i].texture; this.up.uniforms.px.value.set(1 / m[i].width, 1 / m[i].height); this.up.uniforms.k.value = 1.0; this.pass(this.up, m[i - 1]); }
    }
    f.tMap.value = this.main.texture; f.edges.value = this.samples ? 0 : 1; f.px.value.set(1 / this.w, 1 / this.h); f.tAO.value = this.a?.texture ?? null; f.tBloom.value = this.mips[0].texture;
    f.useAO.value = this.ao && this.a ? 1 : 0; f.useBloom.value = this.bloom ? this.glow : 0; { const e = f.exposure.value * this.bright, w = this.warm; f.tone.value.set(e * (1 + 0.10 * w), e, e * (1 - 0.22 * w)); } f.time.value = time % 10; f.aspect.value = this.w / this.h;
    this.pass(this.final, null);
    r.autoClear = true;
  }
}
