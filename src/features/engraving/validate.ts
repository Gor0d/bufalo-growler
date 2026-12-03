import type { ProductDefinition } from "@/features/product/types";
import { getFont } from "./fonts";
import { boundsOf, boxCorners, boxOverlapsRect, rectContainsPoints, type OrientedBox } from "./geometry";
import type { EngravingConfig } from "./schema";

export type IssueCode =
  | "UNKNOWN_PRODUCT"
  | "UNKNOWN_VARIANT"
  | "COLOR_MISMATCH"
  | "TEXT_EMPTY"
  | "TEXT_TOO_LONG"
  | "UNKNOWN_FONT"
  | "ARTWORK_MISSING"
  | "OUT_OF_AREA"
  | "PROTECTED_ZONE"
  | "TOO_SMALL"
  | "TEXT_SMALL";

export interface EngravingIssue {
  code: IssueCode;
  severity: "error" | "warning";
  message: string;
}

export function artBox(config: EngravingConfig): OrientedBox {
  return {
    cx: config.position.xMm,
    cy: config.position.yMm,
    width: config.widthMm,
    height: config.heightMm,
    rotationDeg: config.rotation,
  };
}

/**
 * Regras físicas de gravação. Validação conservadora: usa a caixa da arte inteira
 * (não só a tinta), então uma configuração válida nunca encosta fora da área útil
 * nem nas áreas protegidas.
 */
export function validateEngraving(config: EngravingConfig, product: ProductDefinition): EngravingIssue[] {
  const issues: EngravingIssue[] = [];
  if (config.productId !== product.id) {
    issues.push({ code: "UNKNOWN_PRODUCT", severity: "error", message: "Configuração pertence a outro produto." });
    return issues;
  }
  const variant = product.variants.find((v) => v.id === config.variantId);
  if (!variant) {
    issues.push({ code: "UNKNOWN_VARIANT", severity: "error", message: "Cor não disponível para este produto." });
  } else if (variant.bodyColor.toLowerCase() !== config.color.toLowerCase()) {
    issues.push({ code: "COLOR_MISMATCH", severity: "error", message: "A cor não corresponde à variante escolhida." });
  }

  if (config.engravingType === "none") return issues;

  const spec = product.engraving;
  if (config.engravingType === "text") {
    if (config.text.trim().length === 0) {
      issues.push({ code: "TEXT_EMPTY", severity: "error", message: "Digite o texto da gravação." });
    }
    if (Array.from(config.text).length > spec.limits.maxTextLength) {
      issues.push({ code: "TEXT_TOO_LONG", severity: "error", message: `Máximo de ${spec.limits.maxTextLength} caracteres.` });
    }
    const font = getFont(config.fontId);
    if (!font) {
      issues.push({ code: "UNKNOWN_FONT", severity: "error", message: "Fonte não aprovada." });
    } else if (config.heightMm < font.minHeightMm) {
      issues.push({
        code: "TEXT_SMALL",
        severity: "warning",
        message: `Letras abaixo de ${font.minHeightMm} mm podem perder definição na gravação em ${font.label}.`,
      });
    }
  }
  if (config.engravingType === "image" && !config.artworkId) {
    issues.push({ code: "ARTWORK_MISSING", severity: "error", message: "Envie uma imagem para gravar." });
  }

  if (Math.min(config.widthMm, config.heightMm) < spec.limits.minBoxMm) {
    issues.push({ code: "TOO_SMALL", severity: "error", message: `Arte menor que ${spec.limits.minBoxMm} mm.` });
  }

  const box = artBox(config);
  if (!rectContainsPoints(spec.area, boxCorners(box))) {
    issues.push({ code: "OUT_OF_AREA", severity: "error", message: "A arte ultrapassa a área gravável." });
  }
  for (const zone of spec.protectedZones) {
    if (boxOverlapsRect(box, zone)) {
      issues.push({ code: "PROTECTED_ZONE", severity: "error", message: `A arte invade a área protegida: ${zone.label}.` });
    }
  }
  return issues;
}

export function hasBlockingIssues(issues: EngravingIssue[]): boolean {
  return issues.some((i) => i.severity === "error");
}

/** Desloca a posição para que a caixa rotacionada fique dentro da área útil (não resolve sobreposição com zonas protegidas). */
export function clampIntoArea(config: EngravingConfig, product: ProductDefinition): EngravingConfig["position"] {
  const area = product.engraving.area;
  const b = boundsOf(boxCorners(artBox(config)));
  let dx = 0;
  let dy = 0;
  if (b.xMax - b.xMin <= area.xMax - area.xMin) {
    if (b.xMin < area.xMin) dx = area.xMin - b.xMin;
    else if (b.xMax > area.xMax) dx = area.xMax - b.xMax;
  }
  if (b.yMax - b.yMin <= area.yMax - area.yMin) {
    if (b.yMin < area.yMin) dy = area.yMin - b.yMin;
    else if (b.yMax > area.yMax) dy = area.yMax - b.yMax;
  }
  return { xMm: round2(config.position.xMm + dx), yMm: round2(config.position.yMm + dy) };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
