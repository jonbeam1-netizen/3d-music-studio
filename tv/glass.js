// The curved glass of the old TV and the light it throws on the floor. One small shader each; nothing in them moves or
// flickers by itself. Scan lines are only drawn where they are wider than a dot of the screen, so there is never a moire.
import * as T from '../lib/three.module.min.js';

export function glass(canvas, w, h, bulge = 0.016) {
  const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.generateMipmaps = true; map.minFilter = T.LinearMipmapLinearFilter; map.anisotropy = 4;
  const geo = new T.PlaneGeometry(w, h, 20, 15), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w * 2, y = p.getY(i) / h * 2; p.setZ(i, bulge * (1 - 0.5 * x * x - 0.5 * y * y)); } geo.computeVertexNormals();
  const uniforms = { map: { value: map }, power: { value: 1 }, calm: { value: 0 }, lamp: { value: new T.Color('#ffb877') } };
  const mesh = new T.Mesh(geo, new T.ShaderMaterial({ uniforms, toneMapped: false,
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 m = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }',
    fragmentShader: `
      varying vec2 vUv; varying vec3 vN, vV; uniform sampler2D map; uniform float power, calm; uniform vec3 lamp;
      void main(){
        vec2 p = vUv * 2.0 - 1.0, q = p * (1.060 + 0.034 * p.yx * p.yx), u = q * 0.5 + 0.5; // the picture bulges a little
        float dx = 1.0 / 384.0, k = 1.0 - 0.6 * calm; vec2 o = vec2(dx * (0.22 + 0.26 * dot(p, p)) * k, 0.0); // the colours do not quite meet, most in the corners
        vec3 c = vec3(texture2D(map, u + o).r, texture2D(map, u).g, texture2D(map, u - o).b);
        vec3 soft = 0.5 * (texture2D(map, u - vec2(dx * 1.0, 0.0)).rgb + texture2D(map, u + vec2(dx * 1.5, 0.0)).rgb); c = max(mix(c, soft, 0.22 * k), soft * 0.30); // bright things bleed sideways
        float line = u.y * 288.0, wide = 1.0 - smoothstep(0.28, 0.55, fwidth(line)); c *= 1.0 - 0.26 * k * wide * (0.5 + 0.5 * cos(6.2831853 * line)); c *= 1.0 + 0.10 * k * wide;
        vec2 e = smoothstep(vec2(1.0), vec2(0.975), abs(q)); float r = length(max(abs(q) - 0.86, 0.0)) / 0.14; c *= e.x * e.y * (1.0 - smoothstep(0.92, 1.0, r)); c *= 1.0 - 0.22 * dot(p, p) * 0.5;
        vec3 n = normalize(vN), v = normalize(vV), f = reflect(-v, n); float edge = pow(1.0 - max(dot(n, v), 0.0), 4.0); // the room in the glass: one soft warm lamp high up on the left
        vec3 room = lamp * (0.030 * smoothstep(0.80, 1.0, dot(f, normalize(n + vec3(0.0, 0.85, 0.0)))) + 0.10 * edge) + vec3(0.010, 0.011, 0.012);
        gl_FragColor = vec4(c * 1.9 * power + room, 1.0);
      }` }));
  mesh.name = 'tv glass'; return { mesh, map, uniforms };
}

/** The picture's light on the floor in front of the TV. from: the middle of the glass, looking to +z */
export function shine(from, w = 2.6, d = 2.6) {
  const color = { value: new T.Color(0.2, 0.2, 0.3) }, g = new T.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.translate(0, 0, d / 2);
  const mesh = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { color, from: { value: new T.Vector3(...from) }, size: { value: new T.Vector2(w / 2, d) } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vP; uniform vec3 color, from; uniform vec2 size; void main(){ vec3 l = from - vP; float q = dot(l, l), a = max(-l.z, 0.0) / sqrt(q) * l.y / sqrt(q) / (q + 0.12); a *= (1.0 - smoothstep(0.55, 1.0, abs(vP.x) / size.x)) * (1.0 - smoothstep(0.6, 1.0, vP.z / size.y)) * smoothstep(0.0, 0.25, vP.z); gl_FragColor = vec4(color * vec3(1.0, 0.74, 0.66) * a * 0.36, 1.0); }' })); mesh.renderOrder = 2; mesh.name = 'tv shine'; mesh.position.y = 0.004;
  return { mesh, color: color.value };
}
