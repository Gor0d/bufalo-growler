"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  CanvasTexture,
  ClampToEdgeWrapping,
  LinearMipmapLinearFilter,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  RepeatWrapping,
  type BufferGeometry,
  type Texture,
} from "three";
import type { EngravingSurface } from "@/features/engraving/useEngravingSurface";
import type { EngravingMaterial } from "@/features/engraving/schema";
import { drawBrandMark } from "@/features/engraving/renderer";
import type { SelectedAccessory } from "@/features/product/accessories";
import type { ProductDefinition, ProductVariant } from "@/features/product/types";
import { SCENE_SCALE } from "./framing";
import { buildLatheGeometry } from "./geometry/lathe";
import { lidHandleGeometry, siliconeBaseProfile, siliconeHandleGeometries } from "./geometry/parts";
import { useSurfaceDrag, type SurfaceInteraction } from "./useSurfaceDrag";
import { createEngravableBodyMaterial, createPowderGrainTexture, ENGRAVING_FINISHES, type EngravableUniforms } from "./materials";
import type { QualityProfile } from "./quality";

export interface BottleModelProps {
  product: ProductDefinition;
  variant: ProductVariant;
  surface: EngravingSurface;
  surfaceVersion: number;
  engravingMaterial: EngravingMaterial;
  showGuides: boolean;
  accessories: SelectedAccessory[];
  quality: QualityProfile;
  interaction?: SurfaceInteraction;
}

type BodyMaterial = ReturnType<typeof createEngravableBodyMaterial>;
interface Materials {
  steel: MeshStandardMaterial;
  seal: MeshStandardMaterial;
  lid: MeshStandardMaterial;
}

/** Espessura do fundo da base de silicone: a garrafa sobe isso quando ela está colocada. */
const BASE_FLOOR_MM = 1.6;

// Mutações de objetos three ficam fora do componente (o React Compiler trata valores de hooks como imutáveis).
function markDirty(...textures: Texture[]) {
  for (const t of textures) t.needsUpdate = true;
}

function applyVariant(body: BodyMaterial, materials: Materials, variant: ProductVariant, etchedLogo: boolean) {
  body.material.color.set(variant.bodyColor);
  body.uniforms.uLogoColor.value.set(variant.logoColor);
  body.uniforms.uLogoRelief.value = variant.logoRelief ? 0.35 : etchedLogo ? -0.12 : 0.04;
  body.uniforms.uLogoMetal.value = etchedLogo ? 1 : 0;
  materials.lid.color.set(variant.lidColor);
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

function buildGeometries(product: ProductDefinition, uvHeightMm: number, segments: number) {
  const { profiles } = product;
  const lathe = (p: ProductDefinition["profiles"]["body"], n: number) =>
    buildLatheGeometry(p, { radialSegments: Math.max(32, Math.round(n * segments)), uvHeightMm });
  return {
    body: lathe(profiles.body, 192),
    lid: lathe(profiles.lid, 128),
    mouth: profiles.mouth ? lathe(profiles.mouth, 96) : null,
    seal: profiles.seal ? lathe(profiles.seal, 96) : null,
    steel: (profiles.steel ?? []).map((p) => lathe(p, 160)),
    lidHandle: product.lidHandle ? lidHandleGeometry(product.lidHandle, segments < 1 ? 6 : 10) : null,
  };
}

function plastic(physical: boolean, color: string, roughness: number): MeshStandardMaterial {
  return physical
    ? new MeshPhysicalMaterial({ color, metalness: 0, roughness, sheen: 0.2, sheenRoughness: 0.9 })
    : new MeshStandardMaterial({ color, metalness: 0, roughness });
}

/**
 * Garrafa procedural genérica (Garça ou linha térmica). Malhas: corpo pintado e gravável, inox exposto
 * (boca, anéis), vedação, tampa e alça da tampa; mais os acessórios escolhidos.
 * Para trocar por GLB profissional, manter os nomes de malha e o UV métrico do corpo.
 */
export function BottleModel({ product, variant, surface, surfaceVersion, engravingMaterial, showGuides, accessories, quality, interaction }: BottleModelProps) {
  const invalidate = useThree((s) => s.invalidate);
  const maxAnisotropy = useThree((s) => s.gl.capabilities.getMaxAnisotropy());
  const uvHeightMm = product.engraving.textureHeightMm;
  const dragHandlers = useSurfaceDrag(interaction, surface.mapping.circumferenceMm, uvHeightMm);
  const geometries = useMemo(() => buildGeometries(product, uvHeightMm, quality.segments), [product, uvHeightMm, quality.segments]);

  const textures = useMemo(() => {
    const a = Math.min(quality.tier === "leve" ? 4 : 8, maxAnisotropy);
    return {
      engraveMask: canvasTexture(surface.mask, a),
      logoMask: canvasTexture(surface.logo, a),
      guides: canvasTexture(surface.guides, a),
      grain: createPowderGrainTexture(quality.tier === "leve" ? 128 : 256),
    };
  }, [surface, maxAnisotropy, quality.tier]);

  const body = useMemo(() => createEngravableBodyMaterial(textures, { physical: quality.physical }), [textures, quality.physical]);

  const materials = useMemo<Materials>(
    () => ({
      steel: new MeshStandardMaterial({ color: "#d4d6d8", metalness: 1, roughness: 0.26 }),
      seal: new MeshStandardMaterial({ color: "#141414", metalness: 0, roughness: 0.72 }),
      lid: plastic(quality.physical, "#ffffff", 0.62),
    }),
    [quality.physical],
  );

  // Só a máscara muda a cada edição; as guias sobem para a GPU apenas quando estão visíveis.
  useEffect(() => {
    markDirty(textures.engraveMask);
    if (showGuides) markDirty(textures.guides);
    invalidate();
  }, [surfaceVersion, textures, showGuides, invalidate]);

  useEffect(() => {
    applyVariant(body, materials, variant, product.engraving.logoEtched);
    invalidate();
  }, [variant, body, materials, product, invalidate]);

  useEffect(() => {
    applyFinish(body.uniforms, engravingMaterial, showGuides);
    invalidate();
  }, [engravingMaterial, showGuides, body, invalidate]);

  useEffect(
    () => () => {
      Object.values(geometries)
        .flat()
        .forEach((g) => (g as BufferGeometry | null)?.dispose());
      Object.values(textures).forEach((t) => t.dispose());
      Object.values(materials).forEach((m) => m.dispose());
      body.material.dispose();
    },
    [geometries, textures, materials, body],
  );

  const handle = accessories.find((a) => a.def.kind === "silicone-handle" && a.def.preview3d);
  const base = accessories.find((a) => a.def.kind === "silicone-base" && a.def.preview3d);
  const lift = base ? BASE_FLOOR_MM : 0;

  return (
    <group scale={SCENE_SCALE} name={product.id}>
      <group position={[0, lift, 0]}>
        <mesh name="body" geometry={geometries.body} material={body.material} {...dragHandlers} />
        {geometries.steel.map((g, i) => (
          <mesh key={i} name={`steel-${i}`} geometry={g} material={materials.steel} />
        ))}
        {geometries.mouth && <mesh name="mouth" geometry={geometries.mouth} material={materials.steel} />}
        {geometries.seal && <mesh name="seal" geometry={geometries.seal} material={materials.seal} />}
        <mesh name="lid" geometry={geometries.lid} material={materials.lid} />
        {geometries.lidHandle && <mesh name="lid-handle" geometry={geometries.lidHandle} material={materials.lid} />}
        {handle && product.neck && <SiliconeHandle neck={product.neck} color={handle.color?.hex ?? "#2b2b2e"} segments={quality.segments} />}
      </group>
      {base && <SiliconeBase product={product} color={base.color?.hex ?? "#2b2b2e"} quality={quality} />}
    </group>
  );
}

function SiliconeHandle({ neck, color, segments }: { neck: { yMm: number; radiusMm: number }; color: string; segments: number }) {
  const invalidate = useThree((s) => s.invalidate);
  const geo = useMemo(() => siliconeHandleGeometries(neck, segments), [neck, segments]);
  const material = useMemo(() => new MeshStandardMaterial({ roughness: 0.78, metalness: 0 }), []);
  useEffect(() => {
    material.color.set(color);
    invalidate();
  }, [material, color, invalidate]);
  useEffect(
    () => () => {
      geo.ring.dispose();
      geo.loop.dispose();
      material.dispose();
    },
    [geo, material],
  );
  return (
    <group name="silicone-handle">
      <mesh geometry={geo.ring} material={material} />
      {/* Laço achatado: fita de silicone, larga no sentido perpendicular ao plano do laço. */}
      <group rotation={[0, 0.45, 0]}>
        <mesh geometry={geo.loop} material={material} scale={[1, 1, 3.2]} />
      </group>
    </group>
  );
}

/** Relevo da marca na frente da base (textura de altura no UV da peça). */
function baseEmbossTexture(circumferenceMm: number, heightMm: number): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, c.width, c.height);
  const pxPerMmX = c.width / circumferenceMm;
  const pxPerMmY = c.height / heightMm;
  const wMm = 30;
  const hMm = 22;
  const cx = c.width / 2;
  const cy = c.height * (1 - 19 / heightMm);
  // Desenha num quadro isotrópico e estica para o UV (que não é isotrópico).
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pxPerMmX, pxPerMmY);
  drawBrandMark(ctx, "badge", { x: -wMm / 2, y: -hMm / 2, w: wMm, h: hMm });
  ctx.restore();
  const t = new CanvasTexture(c);
  t.colorSpace = NoColorSpace;
  t.wrapS = RepeatWrapping;
  return t;
}

function SiliconeBase({ product, color, quality }: { product: ProductDefinition; color: string; quality: QualityProfile }) {
  const invalidate = useThree((s) => s.invalidate);
  const radius = product.officialDimensions.diameterMm / 2;
  const heightMm = 40;
  const geometry = useMemo(
    () =>
      buildLatheGeometry(
        siliconeBaseProfile(radius, heightMm, 1.8, BASE_FLOOR_MM).map((p) => ({ r: p.r, y: p.y + BASE_FLOOR_MM })),
        { radialSegments: Math.max(48, Math.round(160 * quality.segments)), uvHeightMm: heightMm },
      ),
    [radius, quality.segments],
  );
  const material = useMemo(() => {
    const bump = baseEmbossTexture(2 * Math.PI * (radius + 1.8), heightMm);
    return new MeshStandardMaterial({ roughness: 0.82, metalness: 0, bumpMap: bump, bumpScale: 2.2 });
  }, [radius]);
  useEffect(() => {
    material.color.set(color);
    invalidate();
  }, [material, color, invalidate]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.bumpMap?.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  return <mesh name="silicone-base" geometry={geometry} material={material} />;
}

/** Meia-largura (mm) ocupada pela garrafa com acessórios, para o enquadramento. */
export function productHalfWidthMm(product: ProductDefinition, accessories: SelectedAccessory[]): number {
  let half = product.officialDimensions.diameterMm / 2;
  if (accessories.some((a) => a.def.kind === "silicone-base")) half += 2;
  if (product.neck && accessories.some((a) => a.def.kind === "silicone-handle")) half = Math.max(half, product.neck.radiusMm + 3 + 80);
  return half;
}
