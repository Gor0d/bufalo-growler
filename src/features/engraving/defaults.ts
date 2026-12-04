import { getVariant } from "@/features/product/catalog";
import type { ProductDefinition } from "@/features/product/types";
import { boxesOverlapPeriodic, boxOverlapsRectPeriodic, boundsOf, boxCorners } from "./geometry";
import { DEFAULT_ARTWORK_SETTINGS, ENGRAVING_SCHEMA_VERSION, type EngravingConfig, type EngravingElement } from "./schema";
import { artBox, surfacePeriod } from "./validate";

type Placement = Pick<EngravingElement, "widthMm" | "heightMm" | "position" | "rotation">;

export function newElementId(): string {
  const rnd = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  return `el-${rnd.slice(0, 12)}`;
}

/**
 * Posição padrão publicada pela loja para o nome, sempre na vertical, lido de baixo para cima (rotation = −90):
 * - Garça: acima do logotipo, centralizado.
 * - Linha térmica: ao lado esquerdo do logotipo, começando na altura dele.
 */
export function defaultTextPlacement(product: ProductDefinition): Placement {
  const spec = product.engraving;
  const logo = spec.protectedZones.find((z) => z.id === "logo");
  const area = spec.area;
  const gap = 5;
  const heightMm = 14;
  if (spec.defaultName === "left-of-logo" && logo) {
    const bottom = Math.max(area.yMin, spec.logoBox.yMin);
    const length = Math.min(66, area.yMax - 4 - bottom);
    return {
      widthMm: length,
      heightMm,
      position: { xMm: logo.xMin - 2 - heightMm / 2, yMm: bottom + length / 2 },
      rotation: -90,
    };
  }
  const bottom = (logo?.yMax ?? area.yMin) + gap;
  const top = area.yMax - 4;
  const length = Math.min(66, top - bottom);
  return {
    widthMm: length,
    heightMm,
    position: { xMm: logo ? (logo.xMin + logo.xMax) / 2 : 0, yMm: bottom + length / 2 },
    rotation: -90,
  };
}

/** Imagem: por padrão nas costas (oposta ao logotipo Búfalo), centrada na altura útil. */
export function defaultImagePlacement(product: ProductDefinition, aspect: number): Placement {
  const area = product.engraving.area;
  const period = surfacePeriod(product);
  const widthMm = Math.min(45, (area.yMax - area.yMin - 10) / Math.max(aspect, 0.01));
  const heightMm = widthMm * aspect;
  return {
    widthMm: round1(widthMm),
    heightMm: round1(heightMm),
    position: { xMm: period ? -period / 2 : 0, yMm: round1((area.yMin + area.yMax) / 2) },
    rotation: 0,
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Procura uma posição livre (dentro da área, fora das zonas protegidas e sem sobrepor outras artes). */
function findFreePlacement(base: Placement, others: EngravingElement[], product: ProductDefinition): Placement {
  const period = surfacePeriod(product);
  const area = product.engraving.area;
  const quarter = period ? period / 4 : 40;
  const candidates = [0, period ? period / 2 : 0, quarter, -quarter, quarter / 2, -quarter / 2].map((dx) => ({
    ...base,
    position: { ...base.position, xMm: base.position.xMm + dx },
  }));
  const ok = (p: Placement) => {
    const b = boundsOf(boxCorners(artBox(p)));
    if (b.yMin < area.yMin || b.yMax > area.yMax) return false;
    if (product.engraving.protectedZones.some((z) => boxOverlapsRectPeriodic(artBox(p), z, period))) return false;
    return !others.some((o) => boxesOverlapPeriodic(artBox(p), artBox(o), period));
  };
  return candidates.find(ok) ?? base;
}

export function createTextElement(product: ProductDefinition, others: EngravingElement[] = [], text = ""): EngravingElement {
  return {
    id: newElementId(),
    engravingType: "text",
    text,
    fontId: product.defaultFontId,
    artworkId: null,
    iconId: null,
    artwork: DEFAULT_ARTWORK_SETTINGS,
    ...findFreePlacement(defaultTextPlacement(product), others, product),
  };
}

/** Ícone: quadrado de 24 mm, nas costas como as imagens (ou no primeiro lugar livre). */
export function defaultIconPlacement(product: ProductDefinition): Placement {
  const area = product.engraving.area;
  const period = surfacePeriod(product);
  const size = Math.min(24, area.yMax - area.yMin - 4);
  return {
    widthMm: size,
    heightMm: size,
    position: { xMm: period ? -period / 2 : 0, yMm: round1((area.yMin + area.yMax) / 2) },
    rotation: 0,
  };
}

export function createIconElement(product: ProductDefinition, iconId: string, others: EngravingElement[] = []): EngravingElement {
  return {
    id: newElementId(),
    engravingType: "icon",
    text: "",
    fontId: product.defaultFontId,
    artworkId: null,
    iconId,
    artwork: DEFAULT_ARTWORK_SETTINGS,
    ...findFreePlacement(defaultIconPlacement(product), others, product),
  };
}

export function createImageElement(
  product: ProductDefinition,
  artwork: { id: string; aspect: number; invert?: boolean },
  others: EngravingElement[] = [],
): EngravingElement {
  return {
    id: newElementId(),
    engravingType: "image",
    text: "",
    fontId: product.defaultFontId,
    artworkId: artwork.id,
    iconId: null,
    artwork: { ...DEFAULT_ARTWORK_SETTINGS, invert: artwork.invert ?? false },
    ...findFreePlacement(defaultImagePlacement(product, artwork.aspect), others, product),
  };
}

export function createDefaultConfig(product: ProductDefinition, variantId = product.defaultVariantId): EngravingConfig {
  const variant = getVariant(product, variantId);
  return {
    schemaVersion: ENGRAVING_SCHEMA_VERSION,
    productId: product.id,
    variantId: variant.id,
    color: variant.bodyColor,
    engravingMaterial: variant.defaultEngravingFinish,
    approvalStatus: "draft",
    elements: [{ ...createTextElement(product, [], "Marina"), id: "el-name" }],
    accessories: [],
  };
}
