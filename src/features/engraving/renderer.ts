import { BUFALO_BADGE } from "@/features/product/assets/bufalo-badge";
import { BUFALO_LOGO } from "@/features/product/assets/bufalo-logo";
import type { BrandMarkId, EngravingSpec } from "@/features/product/types";
import { boundsOf, boxCorners } from "./geometry";
import { getIcon, ICON_VIEWBOX } from "./icons";
import { fitTextBlock, type InkMetrics } from "./layout";
import { textLines, type EngravingConfig, type EngravingElement } from "./schema";
import { mmToPx, rectToPx, type SurfaceMapping } from "./surface";
import { artBox } from "./validate";

/**
 * Desenho das máscaras no plano desenvolvido. Branco = superfície alterada (pintura removida),
 * preto = pintura intacta. O viewer usa a máscara para trocar cor/rugosidade/metalicidade e
 * para rebaixar levemente a superfície — a arte "é" o material, não um adesivo.
 */

const REFERENCE_SIZE = 200;

export function measureInk(ctx: CanvasRenderingContext2D, text: string, fontCss: (size: number) => string): InkMetrics {
  ctx.save();
  ctx.font = fontCss(REFERENCE_SIZE);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const tm = ctx.measureText(text);
  ctx.restore();
  const left = tm.actualBoundingBoxLeft;
  const right = tm.actualBoundingBoxRight;
  return {
    referenceSize: REFERENCE_SIZE,
    width: left + right,
    ascent: tm.actualBoundingBoxAscent,
    descent: tm.actualBoundingBoxDescent,
    centerOffsetX: (right - left) / 2,
  };
}

/** Restringe o desenho à área útil menos as áreas protegidas (defesa em profundidade além da validação). */
function clipToEngravableArea(ctx: CanvasRenderingContext2D, m: SurfaceMapping, spec: EngravingSpec) {
  const path = new Path2D();
  const a = rectToPx(m, spec.area);
  path.rect(a.x, a.y, a.w, a.h);
  for (const z of spec.protectedZones) {
    const r = rectToPx(m, z);
    path.rect(r.x, r.y, r.w, r.h);
  }
  ctx.clip(path, "evenodd");
}

export interface DrawEngravingOptions {
  /** CSS de fonte por fontId (null enquanto a fonte não carregou). */
  fontCss: (fontId: string) => ((sizePx: number) => string) | null;
  /** Máscara monocromática pronta (branco + alfa) por id de elemento de imagem. */
  artworks: Map<string, CanvasImageSource & { width: number; height: number }>;
}

/** Deslocamentos (px) em que a caixa precisa ser desenhada para cobrir a volta (costura traseira). */
function wrapOffsetsPx(m: SurfaceMapping, spec: EngravingSpec, el: EngravingElement): number[] {
  if (!spec.wrapX) return [0];
  const b = boundsOf(boxCorners(artBox(el)));
  const half = m.circumferenceMm / 2;
  const out = [0];
  if (b.xMin < -half) out.push(m.widthPx);
  if (b.xMax > half) out.push(-m.widthPx);
  return out;
}

const iconPaths = new Map<string, Path2D>();
/** Path2D de um ícone da galeria (caminhos próprios do projeto, nunca SVG enviado por usuário). */
export function iconPath(id: string | null): Path2D | null {
  const icon = getIcon(id);
  if (!icon) return null;
  let path = iconPaths.get(icon.id);
  if (!path) {
    path = new Path2D(icon.path);
    iconPaths.set(icon.id, path);
  }
  return path;
}

function drawElement(ctx: CanvasRenderingContext2D, m: SurfaceMapping, el: EngravingElement, opts: DrawEngravingOptions) {
  const boxW = el.widthMm * m.pxPerMm;
  const boxH = el.heightMm * m.pxPerMm;
  ctx.rotate((el.rotation * Math.PI) / 180);
  ctx.fillStyle = "#fff";
  if (el.engravingType === "text") {
    const css = opts.fontCss(el.fontId);
    const lines = textLines(el.text);
    if (!css || lines.length === 0) return;
    const fit = fitTextBlock(
      lines.map((l) => measureInk(ctx, l, css)),
      boxW,
      boxH,
    );
    if (fit.fontSize <= 0) return;
    ctx.font = css(fit.fontSize);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    lines.forEach((l, i) => ctx.fillText(l, fit.lines[i]!.x, fit.lines[i]!.y));
  } else if (el.engravingType === "icon") {
    const icon = iconPath(el.iconId);
    if (!icon) return;
    const scale = Math.min(boxW, boxH) / ICON_VIEWBOX;
    ctx.scale(scale, scale);
    ctx.translate(-ICON_VIEWBOX / 2, -ICON_VIEWBOX / 2);
    ctx.fill(icon);
  } else {
    const art = opts.artworks.get(el.id);
    if (!art) return;
    const scale = Math.min(boxW / art.width, boxH / art.height);
    const w = art.width * scale;
    const h = art.height * scale;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(art, -w / 2, -h / 2, w, h);
  }
}

export function drawEngravingMask(
  ctx: CanvasRenderingContext2D,
  m: SurfaceMapping,
  spec: EngravingSpec,
  config: EngravingConfig,
  opts: DrawEngravingOptions,
): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, m.widthPx, m.heightPx);
  clipToEngravableArea(ctx, m, spec);
  for (const el of config.elements) {
    const c = mmToPx(m, el.position.xMm, el.position.yMm);
    for (const off of wrapOffsetsPx(m, spec, el)) {
      ctx.save();
      ctx.translate(c.x + off, c.y);
      drawElement(ctx, m, el, opts);
      ctx.restore();
    }
  }
  ctx.restore();
}

const MARKS: Record<BrandMarkId, { width: number; height: number; path: string }> = { script: BUFALO_LOGO, badge: BUFALO_BADGE };
const markPaths = new Map<BrandMarkId, Path2D>();

/** Path2D de uma marca Búfalo (também usado no relevo da base de silicone). */
export function brandMarkPath(id: BrandMarkId): { path: Path2D; width: number; height: number } {
  const mark = MARKS[id];
  let path = markPaths.get(id);
  if (!path) {
    path = new Path2D(mark.path);
    markPaths.set(id, path);
  }
  return { path, width: mark.width, height: mark.height };
}

/** Desenha a marca centrada na caixa (px), preservando proporções. */
export function drawBrandMark(ctx: CanvasRenderingContext2D, id: BrandMarkId, box: { x: number; y: number; w: number; h: number }, color = "#fff") {
  const { path, width, height } = brandMarkPath(id);
  const scale = Math.min(box.w / width, box.h / height);
  ctx.save();
  ctx.translate(box.x + (box.w - width * scale) / 2, box.y + (box.h - height * scale) / 2);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.fill(path, "evenodd");
  ctx.restore();
}

/**
 * Logotipo original do modelo (script na Garça, búfalo com texto na linha térmica), vetorizado de
 * referências públicas. Ajustado à caixa do logo preservando proporções.
 */
export function drawLogoMask(ctx: CanvasRenderingContext2D, m: SurfaceMapping, spec: EngravingSpec): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, m.widthPx, m.heightPx);
  drawBrandMark(ctx, spec.logoMark, rectToPx(m, spec.logoBox));
  ctx.restore();
}

/** Guias técnicas: área útil, zonas protegidas e caixas das artes (verde = válida, vermelha = inválida; selecionada mais grossa). */
export function drawGuides(
  ctx: CanvasRenderingContext2D,
  m: SurfaceMapping,
  spec: EngravingSpec,
  config: EngravingConfig,
  state: { invalidIds: Set<string>; selectedId: string | null },
): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, m.widthPx, m.heightPx);
  const lw = Math.max(2, m.pxPerMm * 0.35);
  ctx.lineWidth = lw;

  const a = rectToPx(m, spec.area);
  ctx.setLineDash([lw * 4, lw * 3]);
  ctx.strokeStyle = "rgb(150,150,150)";
  if (spec.wrapX) {
    // Volta inteira: só as linhas de altura mínima e máxima.
    ctx.beginPath();
    ctx.moveTo(0, a.y);
    ctx.lineTo(m.widthPx, a.y);
    ctx.moveTo(0, a.y + a.h);
    ctx.lineTo(m.widthPx, a.y + a.h);
    ctx.stroke();
  } else {
    ctx.strokeRect(a.x, a.y, a.w, a.h);
  }
  ctx.setLineDash([]);

  for (const z of spec.protectedZones) {
    const r = rectToPx(m, z);
    ctx.strokeStyle = "rgb(200,120,0)";
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
    ctx.lineWidth = lw * 0.6;
    const step = m.pxPerMm * 3;
    for (let x = r.x - r.h; x < r.x + r.w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, r.y + r.h);
      ctx.lineTo(x + r.h, r.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const el of config.elements) {
    const selected = el.id === state.selectedId;
    for (const off of wrapOffsetsPx(m, spec, el)) {
      const corners = boxCorners(artBox(el)).map((p) => mmToPx(m, p.x, p.y));
      ctx.lineWidth = selected ? lw * 1.8 : lw;
      ctx.strokeStyle = state.invalidIds.has(el.id) ? "rgb(230,40,40)" : selected ? "rgb(40,200,90)" : "rgb(30,120,60)";
      ctx.beginPath();
      corners.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x + off, p.y) : ctx.lineTo(p.x + off, p.y)));
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.restore();
}
