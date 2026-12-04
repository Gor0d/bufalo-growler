import { resolveAccessories } from "@/features/product/accessories";
import type { ProductDefinition } from "@/features/product/types";
import { getFont } from "./fonts";
import {
  boundsOf,
  boxCorners,
  boxesOverlapPeriodic,
  boxOverlapsRectPeriodic,
  rectContainsPoints,
  wrapCoordinate,
  type OrientedBox,
} from "./geometry";
import { getIcon } from "./icons";
import { textLines, type EngravingConfig, type EngravingElement } from "./schema";

export type IssueCode =
  | "UNKNOWN_PRODUCT"
  | "UNKNOWN_VARIANT"
  | "COLOR_MISMATCH"
  | "TOO_MANY_ELEMENTS"
  | "TEXT_EMPTY"
  | "TEXT_TOO_LONG"
  | "UNKNOWN_FONT"
  | "ARTWORK_MISSING"
  | "UNKNOWN_ICON"
  | "OUT_OF_AREA"
  | "PROTECTED_ZONE"
  | "TOO_SMALL"
  | "TEXT_SMALL"
  | "ELEMENTS_OVERLAP"
  | "COVERED_BY_ACCESSORY";

export interface EngravingIssue {
  code: IssueCode;
  severity: "error" | "warning";
  message: string;
  elementId?: string;
}

export interface ValidationContext {
  /** Informa se a arte está disponível (carregada do armazenamento). Sem contexto, só exige artworkId. */
  hasArtwork?: (artworkId: string) => boolean;
}

export function artBox(el: Pick<EngravingElement, "position" | "widthMm" | "heightMm" | "rotation">): OrientedBox {
  return { cx: el.position.xMm, cy: el.position.yMm, width: el.widthMm, height: el.heightMm, rotationDeg: el.rotation };
}

export function surfacePeriod(product: ProductDefinition): number | null {
  return product.engraving.wrapX ? product.engraving.area.xMax - product.engraving.area.xMin : null;
}

/** Rótulo curto para mensagens: "Texto “Marina”", "Ícone Coração" ou "Imagem". */
export function elementLabel(el: EngravingElement): string {
  if (el.engravingType === "text") return `Texto “${textLines(el.text).join(" / ") || "vazio"}”`;
  if (el.engravingType === "icon") return `Ícone ${getIcon(el.iconId)?.label ?? ""}`.trim();
  return "Imagem";
}

/** Altura aproximada de cada linha de texto (a caixa é dividida entre as linhas). */
export function letterHeightMm(el: Pick<EngravingElement, "text" | "heightMm">): number {
  return el.heightMm / Math.max(1, textLines(el.text).length);
}

function validateElement(el: EngravingElement, product: ProductDefinition, ctx: ValidationContext): EngravingIssue[] {
  const issues: EngravingIssue[] = [];
  const spec = product.engraving;
  const label = elementLabel(el);
  const add = (code: IssueCode, severity: EngravingIssue["severity"], message: string) =>
    issues.push({ code, severity, message: `${label}: ${message}`, elementId: el.id });

  if (el.engravingType === "text") {
    if (el.text.trim().length === 0) add("TEXT_EMPTY", "error", "digite o texto da gravação.");
    if (Array.from(el.text).length > spec.limits.maxTextLength) add("TEXT_TOO_LONG", "error", `máximo de ${spec.limits.maxTextLength} caracteres.`);
    if (el.text.split("\n").length > spec.limits.maxTextLines) add("TEXT_TOO_LONG", "error", `máximo de ${spec.limits.maxTextLines} linhas.`);
    const font = getFont(el.fontId);
    if (!font) add("UNKNOWN_FONT", "error", "fonte não aprovada.");
    else if (letterHeightMm(el) < font.minHeightMm)
      add("TEXT_SMALL", "warning", `letras abaixo de ${font.minHeightMm} mm podem perder definição em ${font.label}.`);
  } else if (el.engravingType === "icon") {
    if (!getIcon(el.iconId)) add("UNKNOWN_ICON", "error", "ícone não disponível.");
  } else if (!el.artworkId || (ctx.hasArtwork && !ctx.hasArtwork(el.artworkId))) {
    add("ARTWORK_MISSING", "error", "a imagem não está disponível; envie novamente.");
  }

  if (Math.min(el.widthMm, el.heightMm) < spec.limits.minBoxMm) add("TOO_SMALL", "error", `arte menor que ${spec.limits.minBoxMm} mm.`);

  const box = artBox(el);
  const period = surfacePeriod(product);
  const corners = boxCorners(box);
  const inArea = period
    ? (() => {
        // Volta inteira: só a altura limita; a largura não pode passar de uma volta.
        const b = boundsOf(corners);
        return b.yMin >= spec.area.yMin - 1e-6 && b.yMax <= spec.area.yMax + 1e-6 && b.xMax - b.xMin <= period;
      })()
    : rectContainsPoints(spec.area, corners);
  if (!inArea) add("OUT_OF_AREA", "error", "ultrapassa a área gravável.");

  for (const zone of spec.protectedZones) {
    if (boxOverlapsRectPeriodic(box, zone, period)) add("PROTECTED_ZONE", "error", `invade a área protegida (${zone.label}).`);
  }
  return issues;
}

/**
 * Regras físicas de gravação. Conservadora: usa a caixa inteira de cada arte (não só a tinta),
 * então uma configuração válida nunca encosta fora da área útil nem nas áreas protegidas.
 */
export function validateEngraving(config: EngravingConfig, product: ProductDefinition, ctx: ValidationContext = {}): EngravingIssue[] {
  const issues: EngravingIssue[] = [];
  if (config.productId !== product.id) {
    return [{ code: "UNKNOWN_PRODUCT", severity: "error", message: "Configuração pertence a outro produto." }];
  }
  const variant = product.variants.find((v) => v.id === config.variantId);
  if (!variant) {
    issues.push({ code: "UNKNOWN_VARIANT", severity: "error", message: "Cor não disponível para este produto." });
  } else if (variant.bodyColor.toLowerCase() !== config.color.toLowerCase()) {
    issues.push({ code: "COLOR_MISMATCH", severity: "error", message: "A cor não corresponde à variante escolhida." });
  }
  if (config.elements.length > product.engraving.limits.maxElements) {
    issues.push({
      code: "TOO_MANY_ELEMENTS",
      severity: "error",
      message: `Máximo de ${product.engraving.limits.maxElements} gravações por garrafa.`,
    });
  }
  for (const el of config.elements) issues.push(...validateElement(el, product, ctx));

  // A base de silicone cobre o pé da garrafa: o que estiver abaixo da borda dela fica escondido.
  const base = resolveAccessories(config.accessories, product.id).find((a) => a.def.kind === "silicone-base");
  const coverMm = base?.def.dimensions?.heightMm ? base.def.dimensions.heightMm - 1.6 : 0;
  if (coverMm > 0) {
    for (const el of config.elements) {
      if (boundsOf(boxCorners(artBox(el))).yMin < coverMm) {
        issues.push({
          code: "COVERED_BY_ACCESSORY",
          severity: "warning",
          message: `${elementLabel(el)}: parte fica escondida pela base de silicone (cobre até ${Math.round(coverMm)} mm da base).`,
          elementId: el.id,
        });
      }
    }
  }

  const period = surfacePeriod(product);
  for (let i = 0; i < config.elements.length; i++) {
    for (let j = i + 1; j < config.elements.length; j++) {
      const a = config.elements[i]!;
      const b = config.elements[j]!;
      if (boxesOverlapPeriodic(artBox(a), artBox(b), period)) {
        issues.push({
          code: "ELEMENTS_OVERLAP",
          severity: "warning",
          message: `${elementLabel(a)} e ${elementLabel(b).toLowerCase()} estão sobrepostos.`,
          elementId: b.id,
        });
      }
    }
  }
  return issues;
}

export function hasBlockingIssues(issues: EngravingIssue[]): boolean {
  return issues.some((i) => i.severity === "error");
}

export function issuesFor(issues: EngravingIssue[], elementId: string): EngravingIssue[] {
  return issues.filter((i) => i.elementId === elementId);
}

/**
 * Mantém a caixa rotacionada dentro da área útil: em superfície periódica, x dá a volta
 * e só a altura é limitada. Não resolve sobreposição com zonas protegidas (o usuário vê o erro).
 */
export function clampIntoArea(el: EngravingElement, product: ProductDefinition): EngravingElement["position"] {
  const area = product.engraving.area;
  const period = surfacePeriod(product);
  const b = boundsOf(boxCorners(artBox(el)));
  let dx = 0;
  let dy = 0;
  if (!period && b.xMax - b.xMin <= area.xMax - area.xMin) {
    if (b.xMin < area.xMin) dx = area.xMin - b.xMin;
    else if (b.xMax > area.xMax) dx = area.xMax - b.xMax;
  }
  if (b.yMax - b.yMin <= area.yMax - area.yMin) {
    if (b.yMin < area.yMin) dy = area.yMin - b.yMin;
    else if (b.yMax > area.yMax) dy = area.yMax - b.yMax;
  }
  const x = el.position.xMm + dx;
  return { xMm: round2(period ? wrapCoordinate(x, period) : x), yMm: round2(el.position.yMm + dy) };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
