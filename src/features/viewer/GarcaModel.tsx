"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  CanvasTexture,
  ClampToEdgeWrapping,
  Color,
  LinearMipmapLinearFilter,
  MeshPhysicalMaterial,
  NoColorSpace,
  RepeatWrapping,
  TorusGeometry,
  type Texture,
} from "three";
import type { EngravingSurface } from "@/features/engraving/useEngravingSurface";
import type { EngravingMaterial } from "@/features/engraving/schema";
import type { ProductDefinition, ProductVariant } from "@/features/product/types";
import { SCENE_SCALE } from "./framing";
import { buildLatheGeometry } from "./geometry/lathe";
import { useSurfaceDrag, type SurfaceInteraction } from "./useSurfaceDrag";
import { createEngravableBodyMaterial, createPowderGrainTexture, ENGRAVING_FINISHES, type EngravableUniforms } from "./materials";

export interface GarcaModelProps {
  product: ProductDefinition;
  variant: ProductVariant;
  surface: EngravingSurface;
  surfaceVersion: number;
  engravingMaterial: EngravingMaterial;
  showGuides: boolean;
  showHandle: boolean;
  interaction?: SurfaceInteraction;
}

type BodyMaterial = ReturnType<typeof createEngravableBodyMaterial>;
type Materials = Record<"mouth" | "seal" | "lid" | "handle", MeshPhysicalMaterial>;

// Mutações de objetos three ficam fora do componente (o React Compiler trata valores de hooks como imutáveis).
function markTexturesDirty(textures: Record<string, Texture>) {
  for (const t of Object.values(textures)) if (t instanceof CanvasTexture) t.needsUpdate = true;
}

function applyVariant(body: BodyMaterial, materials: Materials, variant: ProductVariant) {
  body.material.color.set(variant.bodyColor);
  body.uniforms.uLogoColor.value.set(variant.logoColor);
  body.uniforms.uLogoRelief.value = variant.logoRelief ? 0.35 : 0.04;
  materials.lid.color.set(variant.lidColor);
  materials.handle.color.set(new Color(variant.lidColor).multiplyScalar(0.85));
}

function applyFinish(uniforms: EngravableUniforms, finish: EngravingMaterial, showGuides: boolean) {
  const f = ENGRAVING_FINISHES[finish];
  uniforms.uEngraveColor.value.set(f.color);
  uniforms.uEngraveRoughness.value = f.roughness;
  uniforms.uEngraveMetalness.value = f.metalness;
  uniforms.uShowGuides.value = showGuides ? 1 : 0;
}

function canvasTexture(canvas: HTMLCanvasElement, anisotropy: number): CanvasTexture {
  const t = new CanvasTexture(canvas);
  t.colorSpace = NoColorSpace;
  t.wrapS = RepeatWrapping;
  t.wrapT = ClampToEdgeWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = anisotropy;
  return t;
}

/**
 * Garça 500 ml procedural. Malhas separadas: corpo (pintado, gravável), boca (inox exposto),
 * vedação (silicone), tampa (PP) e alça (acessório opcional, geometria ilustrativa).
 * Para trocar por GLB profissional, manter os mesmos nomes de malha e o UV métrico do corpo.
 */
export function GarcaModel({ product, variant, surface, surfaceVersion, engravingMaterial, showGuides, showHandle, interaction }: GarcaModelProps) {
  const invalidate = useThree((s) => s.invalidate);
  const maxAnisotropy = useThree((s) => s.gl.capabilities.getMaxAnisotropy());
  const uvHeightMm = product.engraving.textureHeightMm;
  const dragHandlers = useSurfaceDrag(interaction, surface.mapping.circumferenceMm, uvHeightMm);

  const geometries = useMemo(
    () => ({
      body: buildLatheGeometry(product.profiles.body, { radialSegments: 192, uvHeightMm }),
      mouth: buildLatheGeometry(product.profiles.mouth, { radialSegments: 96, uvHeightMm }),
      seal: buildLatheGeometry(product.profiles.seal, { radialSegments: 96, uvHeightMm }),
      lid: buildLatheGeometry(product.profiles.lid, { radialSegments: 128, uvHeightMm }),
      handleRing: new TorusGeometry(20.6, 1.6, 16, 96),
      handleLoop: new TorusGeometry(15, 1.9, 16, 64, Math.PI * 1.25),
    }),
    [product, uvHeightMm],
  );

  const textures = useMemo(() => {
    const a = Math.min(8, maxAnisotropy);
    return {
      engraveMask: canvasTexture(surface.mask, a),
      logoMask: canvasTexture(surface.logo, a),
      guides: canvasTexture(surface.guides, a),
      grain: createPowderGrainTexture(),
    };
  }, [surface, maxAnisotropy]);

  const body = useMemo(() => createEngravableBodyMaterial(textures), [textures]);

  const materials = useMemo(
    () => ({
      mouth: new MeshPhysicalMaterial({ color: "#d4d6d8", metalness: 1, roughness: 0.26 }),
      seal: new MeshPhysicalMaterial({ color: "#141414", metalness: 0, roughness: 0.72 }),
      lid: new MeshPhysicalMaterial({ color: "#ffffff", metalness: 0, roughness: 0.62, sheen: 0.2, sheenRoughness: 0.9 }),
      handle: new MeshPhysicalMaterial({ color: "#1d1d1d", metalness: 0, roughness: 0.78 }),
    }),
    [],
  );

  useEffect(() => {
    markTexturesDirty(textures);
    invalidate();
  }, [surfaceVersion, textures, invalidate]);

  useEffect(() => {
    applyVariant(body, materials, variant);
    invalidate();
  }, [variant, body, materials, invalidate]);

  useEffect(() => {
    applyFinish(body.uniforms, engravingMaterial, showGuides);
    invalidate();
  }, [engravingMaterial, showGuides, body, invalidate]);

  useEffect(
    () => () => {
      Object.values(geometries).forEach((g) => g.dispose());
      Object.values(textures).forEach((t) => t.dispose());
      Object.values(materials).forEach((m) => m.dispose());
      body.material.dispose();
    },
    [geometries, textures, materials, body],
  );

  return (
    <group scale={SCENE_SCALE} name="garca-500">
      <mesh name="body" geometry={geometries.body} material={body.material} {...dragHandlers} />
      <mesh name="mouth" geometry={geometries.mouth} material={materials.mouth} />
      <mesh name="seal" geometry={geometries.seal} material={materials.seal} />
      <mesh name="lid" geometry={geometries.lid} material={materials.lid} />
      {showHandle && (
        <group name="handle">
          <mesh geometry={geometries.handleRing} material={materials.handle} position={[0, 206, 0]} rotation={[Math.PI / 2, 0, 0]} />
          <mesh
            geometry={geometries.handleLoop}
            material={materials.handle}
            position={[20.6, 212, 0]}
            rotation={[0, 0, -Math.PI * 0.12]}
          />
        </group>
      )}
    </group>
  );
}
