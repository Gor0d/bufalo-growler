import { getFont } from "@/features/engraving/fonts";
import { ENGRAVING_FINISHES } from "@/features/engraving/finishes";
import type { EngravingConfig, EngravingElement } from "@/features/engraving/schema";
import { arcToDegrees, sideLabel } from "@/features/editor/surfaceLabels";
import { getIcon } from "@/features/engraving/icons";
import { textLines } from "@/features/engraving/schema";
import { getVariant } from "@/features/product/catalog";
import type { ProductDefinition } from "@/features/product/types";

/** Linha de resumo de uma gravação, usada na revisão e na ficha técnica. */
export interface ElementSummary {
  index: number;
  kind: string;
  content: string;
  font: string | null;
  sizeMm: string;
  rotation: string;
  side: string;
  degrees: number;
  arcMm: number;
  heightMm: number;
}

const n1 = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

export function summarizeElement(el: EngravingElement, index: number, product: ProductDefinition, artworkName?: string): ElementSummary {
  const circumference = 2 * Math.PI * product.engraving.referenceRadiusMm;
  const deg = arcToDegrees(el.position.xMm, circumference);
  const isText = el.engravingType === "text";
  const isIcon = el.engravingType === "icon";
  return {
    index: index + 1,
    kind: isText ? "Texto" : isIcon ? "Ícone" : "Logo / imagem",
    content: isText ? textLines(el.text).join(" / ") : isIcon ? (getIcon(el.iconId)?.label ?? "ícone") : (artworkName ?? "imagem enviada"),
    font: isText ? (getFont(el.fontId)?.label ?? el.fontId) : null,
    sizeMm: isText ? `caixa ${n1(el.widthMm)} × ${n1(el.heightMm)} mm` : `${n1(el.widthMm)} × ${n1(el.heightMm)} mm`,
    rotation: el.rotation === -90 ? "vertical (de baixo para cima)" : el.rotation === 0 ? "horizontal" : `${el.rotation}°`,
    side: sideLabel(deg),
    degrees: deg,
    arcMm: el.position.xMm,
    heightMm: el.position.yMm,
  };
}

export function summarizeConfig(config: EngravingConfig, product: ProductDefinition) {
  const variant = getVariant(product, config.variantId);
  return {
    variant,
    finish: ENGRAVING_FINISHES[config.engravingMaterial].label,
    n1,
  };
}
