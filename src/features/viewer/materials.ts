import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  RepeatWrapping,
  RGBAFormat,
  ShaderChunk,
  type Texture,
  UnsignedByteType,
} from "three";

export { ENGRAVING_FINISHES } from "@/features/engraving/finishes";
import { ENGRAVING_FINISHES } from "@/features/engraving/finishes";

/** Ruído tileável para o grão da pintura eletrostática (R: altura, G: variação de tom/rugosidade). */
export function createPowderGrainTexture(size = 256, seed = 7): DataTexture {
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const coarse = 32;
  const grid = Array.from({ length: coarse * coarse }, rand);
  const at = (x: number, y: number) => grid[((y + coarse) % coarse) * coarse + ((x + coarse) % coarse)]!;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const gx = (x / size) * coarse;
      const gy = (y / size) * coarse;
      const x0 = Math.floor(gx);
      const y0 = Math.floor(gy);
      const fx = gx - x0;
      const fy = gy - y0;
      const sx = fx * fx * (3 - 2 * fx);
      const sy = fy * fy * (3 - 2 * fy);
      const top = at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx;
      const bottom = at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx;
      const low = top * (1 - sy) + bottom * sy;
      const fine = rand();
      const i = (y * size + x) * 4;
      data[i] = Math.round((0.55 * fine + 0.45 * low) * 255);
      data[i + 1] = Math.round(low * 255);
      data[i + 2] = Math.round(fine * 255);
      data[i + 3] = 255;
    }
  }
  const tex = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface EngravableUniforms {
  uLogoMask: { value: Texture };
  uGuides: { value: Texture };
  uGrain: { value: Texture };
  uGrainRepeat: { value: [number, number] };
  uEngraveDepth: { value: number };
  uLogoRelief: { value: number };
  uGrainAmp: { value: number };
  uEngraveColor: { value: Color };
  uEngraveRoughness: { value: number };
  uEngraveMetalness: { value: number };
  uLogoColor: { value: Color };
  /** Logotipo gravado no aço (linha térmica): metálico e mais liso; impresso (Garça): 0. */
  uLogoMetal: { value: number };
  uShowGuides: { value: number };
}

const HEIGHT_FN = /* glsl */ `
uniform sampler2D uLogoMask;
uniform sampler2D uGuides;
uniform sampler2D uGrain;
uniform vec2 uGrainRepeat;
uniform float uEngraveDepth;
uniform float uLogoRelief;
uniform float uGrainAmp;
uniform vec3 uEngraveColor;
uniform float uEngraveRoughness;
uniform float uEngraveMetalness;
uniform vec3 uLogoColor;
uniform float uLogoMetal;
uniform float uShowGuides;
float bgHeight( vec2 uv ) {
  float e = texture2D( bumpMap, uv ).r;
  float l = texture2D( uLogoMask, uv ).r;
  float g = texture2D( uGrain, uv * uGrainRepeat ).r;
  return - e * uEngraveDepth + l * uLogoRelief + ( g - 0.5 ) * uGrainAmp;
}
`;

/** Substitui a amostra de altura do bump padrão por gravação (rebaixo) + logo (relevo) + grão da pintura. */
export function buildBumpParsChunk(original: string): string {
  const withUniforms = original.replace("uniform float bumpScale;", `uniform float bumpScale;\n${HEIGHT_FN}`);
  const replaced = withUniforms.replace(/texture2D\(\s*bumpMap,\s*([^)]*?)\s*\)\.x/g, "bgHeight( $1 )");
  if (replaced === withUniforms || withUniforms === original) {
    throw new Error("Chunk bumpmap_pars_fragment mudou nesta versão do three; revisar materials.ts");
  }
  return replaced;
}

/**
 * Corpo pintado gravável. A máscara de gravação é o próprio bumpMap (garante vBumpMapUv no shader)
 * e também comanda a troca de cor, rugosidade e metalicidade — a arte altera o material.
 * physical=false usa MeshStandardMaterial (sem o brilho aveludado), bem mais barato em GPUs modestas.
 */
export function createEngravableBodyMaterial(
  textures: { engraveMask: Texture; logoMask: Texture; guides: Texture; grain: Texture },
  opts: { physical?: boolean } = {},
) {
  const base = { color: "#888888", roughness: 0.58, metalness: 0, bumpMap: textures.engraveMask, bumpScale: 1 };
  const material =
    opts.physical === false
      ? new MeshStandardMaterial(base)
      : new MeshPhysicalMaterial({ ...base, sheen: 0.25, sheenRoughness: 0.8, sheenColor: new Color("#ffffff") });
  const uniforms: EngravableUniforms = {
    uLogoMask: { value: textures.logoMask },
    uGuides: { value: textures.guides },
    uGrain: { value: textures.grain },
    uGrainRepeat: { value: [11, 7] },
    uEngraveDepth: { value: 1.6 },
    uLogoRelief: { value: 0 },
    uGrainAmp: { value: 0.05 },
    uEngraveColor: { value: new Color(ENGRAVING_FINISHES.steel.color) },
    uEngraveRoughness: { value: ENGRAVING_FINISHES.steel.roughness },
    uEngraveMetalness: { value: ENGRAVING_FINISHES.steel.metalness },
    uLogoColor: { value: new Color("#ffffff") },
    uLogoMetal: { value: 0 },
    uShowGuides: { value: 0 },
  };
  const bumpPars = buildBumpParsChunk(ShaderChunk.bumpmap_pars_fragment);

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <bumpmap_pars_fragment>", bumpPars)
      .replace(
        "#include <map_fragment>",
        /* glsl */ `#include <map_fragment>
        float bgE = texture2D( bumpMap, vBumpMapUv ).r;
        float bgL = texture2D( uLogoMask, vBumpMapUv ).r;
        float bgG = texture2D( uGrain, vBumpMapUv * uGrainRepeat ).g;
        diffuseColor.rgb *= 0.965 + 0.07 * bgG;
        diffuseColor.rgb = mix( diffuseColor.rgb, uLogoColor, bgL );
        diffuseColor.rgb = mix( diffuseColor.rgb, uEngraveColor, bgE );`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        /* glsl */ `#include <roughnessmap_fragment>
        roughnessFactor = mix( roughnessFactor * ( 0.9 + 0.2 * bgG ), 0.32, bgL * uLogoMetal );
        roughnessFactor = mix( roughnessFactor, uEngraveRoughness, bgE );`,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        /* glsl */ `#include <metalnessmap_fragment>
        metalnessFactor = mix( metalnessFactor, 1.0, bgL * uLogoMetal );
        metalnessFactor = mix( metalnessFactor, uEngraveMetalness, bgE );`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
        totalEmissiveRadiance += texture2D( uGuides, vBumpMapUv ).rgb * uShowGuides;`,
      );
  };
  material.customProgramCacheKey = () => `bufalo-engravable-v2-${opts.physical === false ? "std" : "phys"}`;
  return { material, uniforms };
}
