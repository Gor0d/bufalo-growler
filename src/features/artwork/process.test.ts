import { describe, expect, it } from "vitest";
import { borderIsDark, checkDimensions, checkFileBasics, coverageProblems, inkBounds, inkCoverage, monochrome, sniffImageType, toGrayscale } from "./process";

const bytes = (...b: number[]) => new Uint8Array(b);
const text = (s: string) => new TextEncoder().encode(s);

describe("detecção de tipo pelos bytes", () => {
  it("reconhece PNG e JPEG reais", () => {
    expect(sniffImageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe("png");
    expect(sniffImageType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("jpeg");
  });
  it("recusa SVG (mesmo renomeado) e arquivos desconhecidos", () => {
    expect(sniffImageType(text('<?xml version="1.0"?><svg onload="alert(1)">'))).toBe("svg");
    expect(sniffImageType(text("  <svg xmlns=...>"))).toBe("svg");
    expect(sniffImageType(text("GIF89a"))).toBe("unknown");
    expect(checkFileBasics("svg", 100)[0]?.severity).toBe("error");
    expect(checkFileBasics("png", 11 * 1024 * 1024)[0]?.severity).toBe("error");
    expect(checkFileBasics("jpeg", 2048)).toEqual([]);
  });
});

describe("dimensões", () => {
  it("exige mínimo e limita o máximo", () => {
    expect(checkDimensions(150, 800)[0]?.severity).toBe("error");
    expect(checkDimensions(9000, 400)[0]?.severity).toBe("error");
    expect(checkDimensions(1200, 800)).toEqual([]);
  });
});

/** RGBA de w×h a partir de uma função por pixel. */
function rgba(w: number, h: number, px: (x: number, y: number) => [number, number, number, number]) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(px(x, y), (y * w + x) * 4);
  return data;
}

describe("conversão monocromática", () => {
  // Quadrado preto 4×4 no centro de uma imagem branca 10×10.
  const img = rgba(10, 10, (x, y) => (x >= 3 && x < 7 && y >= 3 && y < 7 ? [0, 0, 0, 255] : [255, 255, 255, 255]));

  it("preto vira gravação, branco vira pintura; recorta a tinta", () => {
    const { gray, suggestInvert } = toGrayscale(img, 100);
    expect(suggestInvert).toBe(false);
    const ink = monochrome(gray, { threshold: 128, contrast: 0, invert: false });
    expect(ink[0]).toBe(0);
    expect(ink[55]).toBe(255);
    expect(inkBounds(ink, 10, 10)).toEqual({ x: 3, y: 3, w: 4, h: 4 });
    expect(inkCoverage(ink)).toBeCloseTo(0.16, 2);
  });

  it("inverter troca o que é gravado", () => {
    const { gray } = toGrayscale(img, 100);
    const ink = monochrome(gray, { threshold: 128, contrast: 0, invert: true });
    expect(ink[0]).toBe(255);
    expect(ink[55]).toBe(0);
  });

  it("contraste empurra cinzas para os extremos", () => {
    const grayImg = new Uint8ClampedArray([110, 146]);
    const flat = monochrome(grayImg, { threshold: 128, contrast: 0, invert: false });
    const hard = monochrome(grayImg, { threshold: 128, contrast: 80, invert: false });
    expect(hard[0]!).toBeGreaterThanOrEqual(flat[0]!);
    expect(hard[1]!).toBeLessThanOrEqual(flat[1]!);
  });

  it("logo claro em PNG transparente sugere inverter e não desaparece", () => {
    const logo = rgba(10, 10, (x, y) => (x >= 3 && x < 7 && y >= 3 && y < 7 ? [255, 255, 255, 255] : [0, 0, 0, 0]));
    const { gray, suggestInvert } = toGrayscale(logo, 100);
    expect(suggestInvert).toBe(true);
    const ink = monochrome(gray, { threshold: 128, contrast: 0, invert: true });
    expect(inkBounds(ink, 10, 10)).toEqual({ x: 3, y: 3, w: 4, h: 4 });
  });

  it("borda escura sugere inverter", () => {
    const dark = toGrayscale(rgba(10, 10, () => [10, 10, 10, 255]), 100).gray;
    expect(borderIsDark(dark, 10, 10)).toBe(true);
  });

  it("imagem vazia é recusada", () => {
    expect(coverageProblems(0)[0]?.severity).toBe("error");
    expect(coverageProblems(0.3)).toEqual([]);
  });
});
