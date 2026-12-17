// Shared GLSL for all sections. Passes differ only in culling, blending and depth writes.
import {
  DataArrayTexture, DoubleSide, FrontSide, GLSL3, NearestFilter, NearestMipmapLinearFilter,
  RepeatWrapping, ShaderMaterial, Vector3,
} from "three";
import { blocks, tiles, OPAQUE, CUTOUT, BLEND } from "../../voxel/blocks.js";
import { tilePixels } from "../../voxel/textures.js";

const vertexShader = `
  in uvec2 voxel;
  out vec2 uvTile;
  flat out int layer;
  out float depth;
  out vec3 brightness;
  uniform float daylight;
  uniform float glow[${tiles.length}];
  void main() {
    uint p = voxel.x;
    vec3 local = vec3(uvec3(p, p >> 6u, p >> 12u) & 63u) * .5;
    uint face = (p >> 18u) & 7u;
    layer = int((p >> 21u) & 255u);
    if (face < 2u) uvTile = vec2(face == 0u ? local.z : -local.z, -local.y);
    else if (face < 4u) uvTile = local.xz;
    else uvTile = vec2(face == 4u ? -local.x : local.x, -local.y);
    float ao = 1. - float(p >> 29u) * .112;
    float sky = float(voxel.y >> 4u) / 15.;
    float lamp = float(voxel.y & 15u) / 15.;
    float sun = face == 3u ? 1.05 : face == 2u ? .68 :
                face == 0u ? .76 : face == 1u ? .86 : face == 4u ? .81 : .96;
    vec3 ambient = mix(vec3(.28,.31,.55), vec3(1.,.992,.98), daylight);
    vec3 diffuse = ambient * (.38 + .62 * sky) * sun * ao;
    vec3 warm = vec3(1.16,1.,.82) * lamp * (.45 + .55 * ao);
    brightness = max(max(diffuse, warm), vec3(glow[layer]));
    vec4 mv = modelViewMatrix * vec4(local, 1.);
    depth = length(mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = `
  precision highp sampler2DArray;
  uniform sampler2DArray atlas;
  uniform vec3 horizon;
  uniform float farEdge;
  in vec2 uvTile;
  flat in int layer;
  in float depth;
  in vec3 brightness;
  out vec4 color;
  void main() {
    vec4 tile = texture(atlas, vec3(uvTile, float(layer)));
    #ifdef FOLIAGE
      if (tile.a < .35) discard;
      tile.a = 1.;
    #endif
    float haze = smoothstep(farEdge * .38, farEdge, depth);
    color = vec4(mix(tile.rgb * brightness, horizon, haze), tile.a);
  }
`;

/** Use continuous UVs on merged faces. Array layers prevent colour bleed at all mip levels. */
export function terrainMaterials() {
  const atlas = new DataArrayTexture(new Uint8Array(tilePixels().buffer), 16, 16, tiles.length);
  atlas.magFilter = NearestFilter;
  atlas.minFilter = NearestMipmapLinearFilter;
  atlas.generateMipmaps = true;
  atlas.wrapS = atlas.wrapT = RepeatWrapping;
  atlas.needsUpdate = true;
  const glow = new Float32Array(tiles.length);
  for (const block of blocks) for (const i of block.faces) glow[i] = block.light / 13;
  const uniforms = {
    atlas: { value: atlas }, glow: { value: glow }, daylight: { value: 1 },
    horizon: { value: new Vector3() }, farEdge: { value: 120 },
  };
  const passes = [OPAQUE, CUTOUT, BLEND].map((pass) => new ShaderMaterial({
    glslVersion: GLSL3, vertexShader, fragmentShader, uniforms,
    defines: pass === CUTOUT ? { FOLIAGE: 1 } : {},
    side: pass === CUTOUT ? DoubleSide : FrontSide,
    transparent: pass === BLEND, depthWrite: pass !== BLEND,
  }));
  return { passes, uniforms, dispose() {
    atlas.dispose();
    passes.forEach((material) => material.dispose());
  } };
}
