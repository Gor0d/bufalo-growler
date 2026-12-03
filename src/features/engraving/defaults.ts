import { getVariant } from "@/features/product/garca-500";
import type { ProductDefinition } from "@/features/product/types";
import { ENGRAVING_SCHEMA_VERSION, type EngravingConfig } from "./schema";

/**
 * Posicionamento padrão da página do produto: nome acima do logotipo, centralizado,
 * na vertical, lido de baixo para cima (rotation = -90).
 */
export function defaultPlacement(product: ProductDefinition): Pick<EngravingConfig, "widthMm" | "heightMm" | "position" | "rotation"> {
  const logo = product.engraving.protectedZones.find((z) => z.id === "logo");
  const area = product.engraving.area;
  const gap = 5;
  const bottom = (logo?.yMax ?? area.yMin) + gap;
  const top = area.yMax - 4;
  const length = Math.min(66, top - bottom);
  return {
    widthMm: length,
    heightMm: 14,
    position: { xMm: logo ? (logo.xMin + logo.xMax) / 2 : 0, yMm: bottom + length / 2 },
    rotation: -90,
  };
}

export function createDefaultConfig(product: ProductDefinition, variantId = product.defaultVariantId): EngravingConfig {
  const variant = getVariant(product, variantId);
  return {
    schemaVersion: ENGRAVING_SCHEMA_VERSION,
    productId: product.id,
    variantId: variant.id,
    color: variant.bodyColor,
    engravingType: "text",
    text: "Marina",
    fontId: product.defaultFontId,
    artworkId: null,
    ...defaultPlacement(product),
    engravingMaterial: variant.defaultEngravingFinish,
    approvalStatus: "draft",
  };
}
