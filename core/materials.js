// The shared surfaces of the studio. Few materials = few draw calls; colours live in the shapes.
// satin, matte, gloss and metal are one material: each corner carries its own roughness and
// metalness (in the uv, which these plain surfaces do not need).
import * as T from '../lib/three.module.min.js';
import { light } from './light.js';
import { woodTex, floorTex, weaveTex, plasterTex, brickTex, grilleTex } from './textures.js';

// Things between the camera and the robot melt away: a dotted hole around the line of sight.
export const sight = { to: { value: new T.Vector3(0, 0, -3) }, k: { value: 0 } };
// plain: on Low the small bumps of this surface are left out (they cost a lot and are hardly seen)
export function patch(material, { see = false, rm = false, plain = false, leaf = false } = {}) {
  material.onBeforeCompile = (s) => {
    if (plain && light.lite) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '');
    if (see) {
      s.uniforms.seeTo = sight.to; s.uniforms.seeK = sight.k;
      s.vertexShader = 'varying vec3 vSee;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvSee = mvPosition.xyz;');
      s.fragmentShader = 'varying vec3 vSee; uniform vec3 seeTo; uniform float seeK;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (seeK > 0.0) {
          float t = dot(vSee, seeTo) / dot(seeTo, seeTo);
          if (t < 0.86) {
            vec3 q = vSee - seeTo * max(t, 0.0); q.y *= 0.5;${leaf ? ' q *= 0.62;' : ''}
            float hole = max(1.0 - smoothstep(0.55, 1.0, length(q) / mix(0.16, 0.40, clamp(t, 0.0, 1.0))), 1.0 - smoothstep(${leaf ? '0.8, 1.25' : '0.45, 0.75'}, length(vSee))) * smoothstep(0.86, 0.74, t);
            if (hole * 0.9 * seeK > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
          }
        }`);
    }
    if (rm) {
      s.vertexShader = 'varying vec2 vRM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM = uv;');
      s.fragmentShader = 'varying vec2 vRM;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRM.y;');
    }
  };
  material.customProgramCacheKey = () => 'studio' + (see ? 's' : '') + (rm ? 'r' : '') + (plain ? 'p' : '') + (leaf ? 'l' : '');
  return material;
}

export function makeMaterials() {
  const S = (o, p = {}) => patch(new T.MeshStandardMaterial({ vertexColors: true, ...o }), { see: true, ...p });
  const wood = woodTex(), weave = weaveTex(), plaster = plasterTex();
  const tile = (m, x) => { for (const k of ['map', 'normalMap']) { m[k] = m[k].clone(); m[k].repeat.set(x, x); } return m; };
  const cloth = tile({ ...weave }, 5), coarse = tile({ ...weave }, 2.6);
  const g = grilleTex(); g.repeat.set(9, 9);
  const glow = () => patch(new T.MeshBasicMaterial({ vertexColors: true }), { see: true });
  const solid = S({}, { rm: true }), kind = (roughness, metalness = 0) => ({ into: 'solid', rm: [roughness, metalness] });
  return {
    wood: S({ ...wood, roughness: 0.72, normalScale: new T.Vector2(0.35, 0.35) }, { plain: true }),
    lacquer: S({ ...wood, roughness: 0.28, normalScale: new T.Vector2(0.08, 0.08) }, { plain: true }),
    floor: new T.MeshStandardMaterial({ vertexColors: true, ...floorTex(), roughness: 1, normalScale: new T.Vector2(0.55, 0.55) }),
    plaster: patch(new T.MeshStandardMaterial({ vertexColors: true, ...plaster, roughness: 0.92, normalScale: new T.Vector2(0.5, 0.5) }), { plain: true }),
    brick: new T.MeshStandardMaterial({ vertexColors: true, ...brickTex(), roughness: 0.93, normalScale: new T.Vector2(1, 1) }),
    fabric: S({ ...cloth, roughness: 0.96, normalScale: new T.Vector2(0.6, 0.6) }, { plain: true }),
    knit: S({ ...coarse, roughness: 1, normalScale: new T.Vector2(1.2, 1.2) }, { plain: true }),
    solid, satin: kind(0.5), matte: kind(0.88), gloss: kind(0.16), metal: kind(0.34, 1),
    leaf: S({ roughness: 0.48, side: T.DoubleSide }, { leaf: true }),
    grille: S({ map: g, roughness: 0.95 }),
    glow: glow(), bulb: glow(), strings: glow(), neon: glow(), // the same light, but each can be switched (world/mood.js)
    shade: patch(new T.MeshBasicMaterial({ vertexColors: true, map: cloth.map, side: T.DoubleSide }), { see: true }),
  };
}
