import type { EngravingSpec } from "@/features/product/types";
import { boxCorners } from "./geometry";
import { fitTextToBox, type InkMetrics } from "./layout";
import type { EngravingConfig } from "./schema";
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
  /** Gera a string CSS de fonte para um tamanho em px; null enquanto a fonte não carregou. */
  fontCss: ((sizePx: number) => string) | null;
  /** Bitmap monocromático da arte (Sprint 02). */
  artwork?: CanvasImageSource & { width: number; height: number };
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
  if (config.engravingType === "none") {
    ctx.restore();
    return;
  }
  clipToEngravableArea(ctx, m, spec);
  const c = mmToPx(m, config.position.xMm, config.position.yMm);
  const boxW = config.widthMm * m.pxPerMm;
  const boxH = config.heightMm * m.pxPerMm;
  ctx.translate(c.x, c.y);
  ctx.rotate((config.rotation * Math.PI) / 180);
  ctx.fillStyle = "#fff";

  if (config.engravingType === "text" && opts.fontCss && config.text.trim()) {
    const metrics = measureInk(ctx, config.text, opts.fontCss);
    const fit = fitTextToBox(metrics, boxW, boxH);
    if (fit.fontSize > 0) {
      ctx.font = opts.fontCss(fit.fontSize);
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(config.text, fit.anchorX, fit.anchorY);
    }
  } else if (config.engravingType === "image" && opts.artwork) {
    const art = opts.artwork;
    const scale = Math.min(boxW / art.width, boxH / art.height);
    const w = art.width * scale;
    const h = art.height * scale;
    ctx.drawImage(art, -w / 2, -h / 2, w, h);
  }
  ctx.restore();
}

/** Logotipo original (PLACEHOLDER tipográfico até recebermos o vetor oficial). */
export function drawLogoMask(ctx: CanvasRenderingContext2D, m: SurfaceMapping, spec: EngravingSpec, scriptFontCss: ((sizePx: number) => string) | null): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, m.widthPx, m.heightPx);
  if (scriptFontCss) {
    const box = rectToPx(m, spec.logoBox);
    const lineH = box.h / 2;
    ctx.fillStyle = "#fff";
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.font = scriptFontCss(lineH * 1.05);
    ctx.fillText("Búfalo", box.x + box.w * 0.04, box.y + lineH * 0.88);
    ctx.fillText("Growler", box.x + box.w * 0.08, box.y + lineH * 1.88);
  }
  ctx.restore();
}

/** Guias técnicas: área útil, zonas protegidas e caixa da arte (verde = válida, vermelha = inválida). */
export function drawGuides(ctx: CanvasRenderingContext2D, m: SurfaceMapping, spec: EngravingSpec, config: EngravingConfig, invalid: boolean): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, m.widthPx, m.heightPx);
  const lw = Math.max(2, m.pxPerMm * 0.35);
  ctx.lineWidth = lw;

  const a = rectToPx(m, spec.area);
  ctx.setLineDash([lw * 4, lw * 3]);
  ctx.strokeStyle = "rgb(150,150,150)";
  ctx.strokeRect(a.x, a.y, a.w, a.h);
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

  if (config.engravingType !== "none") {
    const corners = boxCorners(artBox(config)).map((p) => mmToPx(m, p.x, p.y));
    ctx.strokeStyle = invalid ? "rgb(230,40,40)" : "rgb(40,200,90)";
    ctx.beginPath();
    corners.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}
