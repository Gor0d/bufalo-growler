import type { ArtworkSettings } from "@/features/engraving/schema";

/** Limites de upload (POC). */
export const ARTWORK_LIMITS = {
  maxBytes: 10 * 1024 * 1024,
  minSidePx: 200,
  maxSidePx: 8000,
  maxPixels: 40_000_000,
  /** Lado maior da cópia de trabalho usada na prévia; o original fica intacto. */
  previewMaxSidePx: 1024,
  /** Abaixo disso, aviso de resolução baixa para o tamanho gravado. */
  minPxPerMm: 6,
} as const;

export type SniffedType = "png" | "jpeg" | "svg" | "unknown";

/** Tipo real do arquivo pelos primeiros bytes (a extensão e o MIME informados não são confiáveis). */
export function sniffImageType(head: Uint8Array): SniffedType {
  if (head.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => head[i] === b)) return "png";
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "jpeg";
  const text = new TextDecoder("utf-8", { fatal: false }).decode(head.slice(0, 256)).trimStart().toLowerCase();
  if (text.startsWith("<svg") || (text.startsWith("<?xml") && text.includes("<svg"))) return "svg";
  return "unknown";
}

export interface UploadProblem {
  severity: "error" | "warning";
  message: string;
}

export function checkFileBasics(type: SniffedType, bytes: number): UploadProblem[] {
  const out: UploadProblem[] = [];
  if (type === "svg") out.push({ severity: "error", message: "SVG não é aceito no envio. Use PNG ou JPEG." });
  else if (type === "unknown") out.push({ severity: "error", message: "Formato não reconhecido. Use PNG ou JPEG." });
  if (bytes > ARTWORK_LIMITS.maxBytes) out.push({ severity: "error", message: "Arquivo maior que 10 MB." });
  if (bytes === 0) out.push({ severity: "error", message: "Arquivo vazio." });
  return out;
}

export function checkDimensions(width: number, height: number): UploadProblem[] {
  const out: UploadProblem[] = [];
  if (Math.max(width, height) > ARTWORK_LIMITS.maxSidePx || width * height > ARTWORK_LIMITS.maxPixels) {
    out.push({ severity: "error", message: `Imagem grande demais (máximo ${ARTWORK_LIMITS.maxSidePx} px por lado).` });
  }
  if (Math.min(width, height) < ARTWORK_LIMITS.minSidePx) {
    out.push({ severity: "error", message: `Imagem pequena demais (mínimo ${ARTWORK_LIMITS.minSidePx} px no menor lado).` });
  }
  return out;
}

/**
 * Luminância 0–255 a partir de RGBA. Transparência é composta sobre branco (fundo = sem gravação).
 * Se a parte opaca de um PNG transparente for quase toda clara (logo branco), compõe sobre preto
 * e sugere inverter — senão a arte desapareceria.
 */
export function toGrayscale(rgba: Uint8ClampedArray, pixelCount: number): { gray: Uint8ClampedArray; suggestInvert: boolean } {
  const gray = new Uint8ClampedArray(pixelCount);
  let transparent = 0;
  let opaqueLum = 0;
  let opaque = 0;
  for (let i = 0; i < pixelCount; i++) {
    const a = rgba[i * 4 + 3]! / 255;
    const lum = 0.2126 * rgba[i * 4]! + 0.7152 * rgba[i * 4 + 1]! + 0.0722 * rgba[i * 4 + 2]!;
    if (a < 0.5) transparent++;
    else {
      opaque++;
      opaqueLum += lum;
    }
    gray[i] = lum * a + 255 * (1 - a);
  }
  const lightArtOnAlpha = transparent / pixelCount > 0.1 && opaque > 0 && opaqueLum / opaque > 200;
  if (lightArtOnAlpha) {
    for (let i = 0; i < pixelCount; i++) {
      const a = rgba[i * 4 + 3]! / 255;
      const lum = 0.2126 * rgba[i * 4]! + 0.7152 * rgba[i * 4 + 1]! + 0.0722 * rgba[i * 4 + 2]!;
      gray[i] = lum * a;
    }
    return { gray, suggestInvert: true };
  }
  return { gray, suggestInvert: false };
}

/** Borda predominantemente escura sugere arte clara sobre fundo escuro → inverter. */
export function borderIsDark(gray: Uint8ClampedArray, width: number, height: number): boolean {
  let sum = 0;
  let n = 0;
  for (let x = 0; x < width; x++) {
    sum += gray[x]! + gray[(height - 1) * width + x]!;
    n += 2;
  }
  for (let y = 0; y < height; y++) {
    sum += gray[y * width]! + gray[y * width + width - 1]!;
    n += 2;
  }
  return n > 0 && sum / n < 100;
}

function contrastFactor(contrast: number): number {
  const c = contrast * 2.55;
  return (259 * (c + 255)) / (255 * (259 - c));
}

/**
 * Conversão monocromática: contraste → limiar, com rampa curta de ±6 níveis para bordas suaves.
 * Retorna a cobertura de gravação por pixel (0 = pintura, 255 = gravado).
 */
export function monochrome(gray: Uint8ClampedArray, settings: ArtworkSettings): Uint8ClampedArray {
  const out = new Uint8ClampedArray(gray.length);
  const f = contrastFactor(settings.contrast);
  const ramp = 6;
  for (let i = 0; i < gray.length; i++) {
    const g = (gray[i]! - 128) * f + 128;
    const d = settings.invert ? g - settings.threshold : settings.threshold - g;
    out[i] = Math.max(0, Math.min(255, (d / (2 * ramp) + 0.5) * 255));
  }
  return out;
}

export function inkCoverage(ink: Uint8ClampedArray): number {
  let s = 0;
  for (let i = 0; i < ink.length; i++) s += ink[i]!;
  return ink.length ? s / (255 * ink.length) : 0;
}

/** Retângulo que contém toda a tinta (para recortar margens brancas). */
export function inkBounds(ink: Uint8ClampedArray, width: number, height: number, cut = 128): { x: number; y: number; w: number; h: number } | null {
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (ink[y * width + x]! >= cut) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

export function coverageProblems(coverage: number): UploadProblem[] {
  if (coverage < 0.002) return [{ severity: "error", message: "Não encontramos desenho na imagem: ela parece vazia." }];
  if (coverage > 0.85) return [{ severity: "warning", message: "A imagem ficou quase toda gravada. Tente inverter ou ajustar o limiar." }];
  return [];
}
