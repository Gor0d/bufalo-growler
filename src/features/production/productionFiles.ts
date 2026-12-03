"use client";

import { getFont } from "@/features/engraving/fonts";
import { loadEngravingFont } from "@/features/engraving/fontLoader";
import { drawEngravingMask } from "@/features/engraving/renderer";
import type { EngravingConfig } from "@/features/engraving/schema";
import { createSurfaceMapping, mmToPx } from "@/features/engraving/surface";
import type { ProductDefinition } from "@/features/product/types";
import { contoursToPathData, simplifyContour, traceBinary } from "./trace";

export const PRODUCTION_DPI = 300;

/**
 * Faixa gravável desenrolada (volta inteira × altura útil) em preto e branco puro. Preto = gravar.
 * As bordas esquerda/direita são o mesmo ponto da volta (a emenda). Por padrão a emenda fica atrás
 * e a frente (centro do logotipo Búfalo) no centro; se alguma arte cruzar a parte de trás, a emenda
 * é deslocada para o maior trecho vazio, para nenhuma arte sair cortada. `frontFromLeftMm` diz onde
 * ficou a frente.
 */
export interface ProductionBand {
  canvas: HTMLCanvasElement;
  ink: Uint8Array;
  widthPx: number;
  heightPx: number;
  widthMm: number;
  heightMm: number;
  /** Altura (mm a partir da base) das bordas inferior e superior da faixa. */
  yMinMm: number;
  yMaxMm: number;
  dpi: number;
  /** Fontes que, neste dispositivo, saíram com a fonte de aproximação (refazer na produção). */
  fallbackFontIds: string[];
  inkPixels: number;
  /** Distância (mm) da borda esquerda até a frente da garrafa (0°). */
  frontFromLeftMm: number;
}

/**
 * Coluna onde abrir a volta: mantém a emenda atrás (coluna 0) se ali houver folga sem tinta;
 * senão, usa o meio do maior trecho vazio. Sem trecho vazio, mantém o padrão.
 */
export function chooseSeamColumn(colInk: ArrayLike<number>, minGapPx: number): number {
  const w = colInk.length;
  const empty = (i: number) => colInk[((i % w) + w) % w] === 0;
  if (!Array.from({ length: w }, (_, i) => i).some((i) => !empty(i))) return 0;
  // Folga em volta da emenda padrão.
  let left = 0;
  while (left < w && empty(-1 - left)) left++;
  let right = 0;
  while (right < w && empty(right)) right++;
  if (Math.min(left, right) >= minGapPx / 2) return 0;
  // Maior trecho vazio circular, começando logo após uma coluna com tinta.
  const start = Array.from({ length: w }, (_, i) => i).find((i) => !empty(i))!;
  let best = { len: 0, mid: 0 };
  let run = 0;
  for (let k = 1; k <= w; k++) {
    const i = start + k;
    if (empty(i)) run++;
    else {
      if (run > best.len) best = { len: run, mid: i - Math.ceil(run / 2) };
      run = 0;
    }
  }
  return best.len === 0 ? 0 : ((best.mid % w) + w) % w;
}

export async function renderProductionBand(
  product: ProductDefinition,
  config: EngravingConfig,
  artworks: Map<string, HTMLCanvasElement>,
  dpi = PRODUCTION_DPI,
): Promise<ProductionBand> {
  const spec = product.engraving;
  const circumference = 2 * Math.PI * spec.referenceRadiusMm;
  const mapping = createSurfaceMapping(spec, Math.round((circumference * dpi) / 25.4));

  const fontIds = [...new Set(config.elements.filter((e) => e.engravingType === "text").map((e) => e.fontId))];
  const loaded = await Promise.all(fontIds.map((id) => getFont(id)).filter((f) => f !== undefined).map((f) => loadEngravingFont(f)));
  const fonts = new Map(loaded.map((f) => [f.fontId, f]));

  const full = document.createElement("canvas");
  full.width = mapping.widthPx;
  full.height = mapping.heightPx;
  const fctx = full.getContext("2d", { willReadFrequently: true })!;
  drawEngravingMask(fctx, mapping, spec, config, { fontCss: (id) => fonts.get(id)?.css ?? null, artworks });

  const top = Math.max(0, Math.floor(mmToPx(mapping, 0, spec.area.yMax).y));
  const bottom = Math.min(mapping.heightPx, Math.ceil(mmToPx(mapping, 0, spec.area.yMin).y));
  const w = mapping.widthPx;
  const h = bottom - top;
  const src = fctx.getImageData(0, top, w, h).data;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const out = ctx.createImageData(w, h);
  const colInk = new Uint32Array(w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (src[(y * w + x) * 4]! >= 128) colInk[x]!++;
  const seam = chooseSeamColumn(colInk, 10 * mapping.pxPerMm);
  const ink = new Uint8Array(w * h);
  let inkPixels = 0;
  for (let i = 0; i < w * h; i++) {
    const x = i % w;
    const y = (i - x) / w;
    const on = src[(y * w + ((x + seam) % w)) * 4]! >= 128;
    ink[i] = on ? 1 : 0;
    if (on) inkPixels++;
    const v = on ? 0 : 255;
    out.data[i * 4] = v;
    out.data[i * 4 + 1] = v;
    out.data[i * 4 + 2] = v;
    out.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);

  return {
    canvas,
    ink,
    widthPx: w,
    heightPx: h,
    widthMm: w / mapping.pxPerMm,
    heightMm: h / mapping.pxPerMm,
    yMinMm: spec.area.yMin,
    yMaxMm: spec.area.yMax,
    dpi,
    fallbackFontIds: loaded.filter((f) => f.usingFallback).map((f) => f.fontId),
    inkPixels,
    frontFromLeftMm: (((w / 2 - seam) % w) + w) % w / mapping.pxPerMm,
  };
}

/** Grava a densidade (dpi) no cabeçalho JFIF para o software do laser importar no tamanho real. */
export function setJpegDpi(bytes: Uint8Array, dpi: number): Uint8Array {
  const isJfif = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff && bytes[3] === 0xe0 && String.fromCharCode(...bytes.slice(6, 11)) === "JFIF\0";
  if (!isJfif) return bytes;
  const out = bytes.slice();
  out[13] = 1; // unidade: pontos por polegada
  out[14] = (dpi >> 8) & 0xff;
  out[15] = dpi & 0xff;
  out[16] = (dpi >> 8) & 0xff;
  out[17] = dpi & 0xff;
  return out;
}

export async function bandToJpeg(band: ProductionBand): Promise<Blob> {
  const blob = await new Promise<Blob>((resolve, reject) =>
    band.canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Falha ao gerar o JPEG."))), "image/jpeg", 1),
  );
  const bytes = setJpegDpi(new Uint8Array(await blob.arrayBuffer()), band.dpi);
  return new Blob([bytes as BlobPart], { type: "image/jpeg" });
}

/**
 * SVG vetorial da faixa: contornos traçados da máscara, em tamanho real (mm).
 * Gerado aqui, do zero — nenhum SVG de usuário é lido ou executado.
 */
export function bandToSvg(band: ProductionBand, meta: { title: string; notes: string[] }): string {
  const contours = traceBinary(band.ink, band.widthPx, band.heightPx).map((c) => simplifyContour(c, 0.6));
  const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
  const mm = (v: number) => (Math.round(v * 100) / 100).toString();
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${mm(band.widthMm)}mm" height="${mm(band.heightMm)}mm" viewBox="0 0 ${band.widthPx} ${band.heightPx}">`,
    `<title>${esc(meta.title)}</title>`,
    `<desc>${esc(meta.notes.join(" | "))}</desc>`,
    `<path fill="#000" fill-rule="evenodd" d="${contoursToPathData(contours)}"/>`,
    `</svg>`,
  ].join("\n");
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
