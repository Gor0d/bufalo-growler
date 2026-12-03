import { describe, expect, it } from "vitest";
import { GARCA_500 } from "@/features/product/garca-500";
import { createDefaultConfig, createImageElement, createTextElement, defaultTextPlacement } from "./defaults";
import { boxCorners, boxOverlapsRect, convexPolygonsOverlap, pointInBox, wrapCoordinate } from "./geometry";
import { fitTextToBox } from "./layout";
import { engravingConfigSchema, parseEngravingConfig, sanitizeEngravingText, type EngravingConfig, type EngravingElement } from "./schema";
import { createSurfaceMapping, mmToPx, rectToPx } from "./surface";
import { clampIntoArea, surfacePeriod, validateEngraving } from "./validate";

const product = GARCA_500;
const period = surfacePeriod(product)!;

function withEl(patch: Partial<EngravingElement>, base = createDefaultConfig(product)): EngravingConfig {
  return { ...base, elements: [{ ...base.elements[0]!, ...patch }] };
}
const codes = (c: EngravingConfig) => validateEngraving(c, product).map((i) => i.code);

describe("schema v2", () => {
  it("configuração padrão é válida e traz o contrato completo por elemento", () => {
    const c = createDefaultConfig(product);
    expect(engravingConfigSchema.parse(c)).toEqual(c);
    for (const key of ["productId", "variantId", "color", "engravingMaterial", "approvalStatus", "schemaVersion", "elements"]) {
      expect(c).toHaveProperty(key);
    }
    for (const key of ["engravingType", "text", "fontId", "artworkId", "widthMm", "heightMm", "position", "rotation"]) {
      expect(c.elements[0]).toHaveProperty(key);
    }
  });

  it("migra a configuração v1 (Sprint 01) para a lista de elementos", () => {
    const v1 = {
      schemaVersion: 1,
      productId: "garca-500",
      variantId: "creme",
      color: "#ebdfb6",
      engravingType: "text",
      text: "Lua",
      fontId: "montserrat",
      artworkId: null,
      widthMm: 50,
      heightMm: 10,
      position: { xMm: 0, yMm: 80 },
      rotation: 0,
      engravingMaterial: "steel",
      approvalStatus: "approved",
    };
    const v2 = parseEngravingConfig(v1)!;
    expect(v2.schemaVersion).toBe(2);
    expect(v2.elements).toHaveLength(1);
    expect(v2.elements[0]).toMatchObject({ text: "Lua", fontId: "montserrat", position: { xMm: 0, yMm: 80 } });
    expect(v2.approvalStatus).toBe("draft");
    expect(parseEngravingConfig({ ...v1, engravingType: "none" })!.elements).toEqual([]);
  });

  it("rejeita dados persistidos adulterados", () => {
    const base = createDefaultConfig(product);
    expect(parseEngravingConfig({ ...base, color: "red" })).toBeNull();
    expect(parseEngravingConfig({ ...base, schemaVersion: 9 })).toBeNull();
    expect(parseEngravingConfig(withEl({ widthMm: Number.NaN }))).toBeNull();
    expect(parseEngravingConfig("lixo")).toBeNull();
  });

  it("sanitiza texto: remove controle/markup, mantém acentos, limita tamanho", () => {
    expect(sanitizeEngravingText("João <b>& Ana</b>\u0000", 24)).toBe("João b& Ana/b");
    expect(sanitizeEngravingText("   Ação  ", 24)).toBe("Ação ");
    expect(Array.from(sanitizeEngravingText("x".repeat(40), 24))).toHaveLength(24);
  });
});

describe("geometria", () => {
  it("rotação -90 deixa a caixa em pé (texto lido de baixo para cima)", () => {
    const corners = boxCorners({ cx: 0, cy: 80, width: 60, height: 10, rotationDeg: -90 });
    const ys = corners.map((p) => p.y);
    const xs = corners.map((p) => p.x);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(60);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(10);
    expect(corners[1]!.y).toBeGreaterThan(80);
  });

  it("SAT detecta sobreposição e separação, incluindo caixas rotacionadas", () => {
    const zone = { xMin: -10, xMax: 10, yMin: 0, yMax: 10 };
    expect(boxOverlapsRect({ cx: 0, cy: 5, width: 4, height: 4, rotationDeg: 0 }, zone)).toBe(true);
    expect(boxOverlapsRect({ cx: 0, cy: 20, width: 4, height: 4, rotationDeg: 0 }, zone)).toBe(false);
    expect(boxOverlapsRect({ cx: 13.2, cy: 13.2, width: 6, height: 6, rotationDeg: 45 }, zone)).toBe(false);
    expect(boxOverlapsRect({ cx: 0, cy: 12, width: 4, height: 4, rotationDeg: 0 }, zone)).toBe(false);
    expect(convexPolygonsOverlap(boxCorners({ cx: 0, cy: 0, width: 2, height: 2, rotationDeg: 30 }), boxCorners({ cx: 1, cy: 1, width: 2, height: 2, rotationDeg: 0 }))).toBe(true);
  });

  it("coordenada periódica e acerto de clique através da costura", () => {
    expect(wrapCoordinate(period / 2 + 5, period)).toBeCloseTo(-period / 2 + 5);
    expect(wrapCoordinate(-period / 2 - 5, period)).toBeCloseTo(period / 2 - 5);
    const box = { cx: period / 2 - 2, cy: 80, width: 20, height: 10, rotationDeg: 0 };
    // Ponto do outro lado da costura, ainda dentro da caixa.
    expect(pointInBox({ x: -period / 2 + 3, y: 80 }, box, period)).toBe(true);
    expect(pointInBox({ x: 0, y: 80 }, box, period)).toBe(false);
    // Caixa rotacionada: clique no comprimento do texto vertical.
    expect(pointInBox({ x: 0, y: 110 }, { cx: 0, cy: 87, width: 66, height: 14, rotationDeg: -90 }, period)).toBe(true);
  });
});

describe("validação 360°", () => {
  it("posicionamento padrão do nome: acima do logotipo, centralizado, vertical e válido", () => {
    const c = createDefaultConfig(product);
    const el = c.elements[0]!;
    const logo = product.engraving.protectedZones[0]!;
    expect(el.rotation).toBe(-90);
    expect(el.position.xMm).toBe(0);
    expect(el.position.yMm - el.widthMm / 2).toBeGreaterThan(logo.yMax);
    expect(validateEngraving(c, product)).toEqual([]);
  });

  it("nome em qualquer ponto da volta, inclusive nas costas e cruzando a costura", () => {
    expect(codes(withEl({ position: { xMm: period / 2 - 3, yMm: 87 } }))).toEqual([]);
    expect(codes(withEl({ rotation: 0, widthMm: 60, position: { xMm: period / 2, yMm: 90 } }))).toEqual([]);
    expect(codes(withEl({ rotation: 0, widthMm: 60, position: { xMm: 70, yMm: 60 } }))).toEqual([]);
  });

  it("bloqueia arte sobre o logotipo (inclusive vindo pelo outro lado da costura)", () => {
    expect(codes(withEl({ position: { xMm: 0, yMm: 40 } }))).toContain("PROTECTED_ZONE");
    expect(codes(withEl({ rotation: 0, widthMm: 40, position: { xMm: 30, yMm: 36 } }))).toContain("PROTECTED_ZONE");
  });

  it("bloqueia fora da faixa de altura útil e arte maior que uma volta", () => {
    expect(codes(withEl({ position: { xMm: 60, yMm: 125 } }))).toContain("OUT_OF_AREA");
    expect(codes(withEl({ rotation: 0, widthMm: 250, heightMm: 10, position: { xMm: 60, yMm: 90 } }))).toContain("OUT_OF_AREA");
  });

  it("acusa texto vazio, cor divergente, fonte não aprovada e imagem ausente", () => {
    expect(codes(withEl({ text: "  " }))).toContain("TEXT_EMPTY");
    expect(codes({ ...createDefaultConfig(product), color: "#000000" })).toContain("COLOR_MISMATCH");
    expect(codes(withEl({ fontId: "comic-sans" }))).toContain("UNKNOWN_FONT");
    const img = createImageElement(product, { id: "art-1", aspect: 0.5 });
    const cfg = { ...createDefaultConfig(product), elements: [img] };
    expect(validateEngraving(cfg, product, { hasArtwork: () => false }).map((i) => i.code)).toContain("ARTWORK_MISSING");
    expect(validateEngraving(cfg, product, { hasArtwork: () => true })).toEqual([]);
  });

  it("avisa (sem bloquear) letras pequenas e artes sobrepostas", () => {
    const small = validateEngraving(withEl({ fontId: "great-vibes", heightMm: 6 }), product);
    expect(small.find((i) => i.code === "TEXT_SMALL")?.severity).toBe("warning");
    const base = createDefaultConfig(product);
    const twin = { ...base.elements[0]!, id: "el-2", text: "Outro" };
    const overlap = validateEngraving({ ...base, elements: [base.elements[0]!, twin] }, product);
    expect(overlap.find((i) => i.code === "ELEMENTS_OVERLAP")?.severity).toBe("warning");
  });

  it("sem gravações é válido", () => {
    expect(validateEngraving({ ...createDefaultConfig(product), elements: [] }, product)).toEqual([]);
  });

  it("limita a quantidade de gravações", () => {
    const base = createDefaultConfig(product);
    const many = Array.from({ length: product.engraving.limits.maxElements + 1 }, (_, i) => ({ ...base.elements[0]!, id: `e${i}` }));
    expect(codes({ ...base, elements: many })).toContain("TOO_MANY_ELEMENTS");
  });

  it("clampIntoArea limita a altura e dá a volta em x", () => {
    const el = { ...createDefaultConfig(product).elements[0]!, position: { xMm: period / 2 + 10, yMm: 130 } };
    const pos = clampIntoArea(el, product);
    expect(pos.yMm).toBeCloseTo(product.engraving.area.yMax - el.widthMm / 2, 1);
    expect(pos.xMm).toBeCloseTo(-period / 2 + 10, 1);
  });
});

describe("novos elementos", () => {
  it("imagem nova vai para as costas, sem sobrepor o nome nem o logotipo", () => {
    const base = createDefaultConfig(product);
    const img = createImageElement(product, { id: "art-1", aspect: 0.6 }, base.elements);
    expect(Math.abs(img.position.xMm)).toBeCloseTo(period / 2, 0);
    expect(img.heightMm / img.widthMm).toBeCloseTo(0.6, 1);
    expect(validateEngraving({ ...base, elements: [...base.elements, img] }, product, { hasArtwork: () => true })).toEqual([]);
  });

  it("segundo nome procura uma posição livre", () => {
    const base = createDefaultConfig(product);
    const second = { ...createTextElement(product, base.elements), text: "Pedro" };
    expect(second.position.xMm).not.toBe(base.elements[0]!.position.xMm);
    expect(validateEngraving({ ...base, elements: [...base.elements, second] }, product)).toEqual([]);
  });

  it("posição padrão do nome independe da variante", () => {
    expect(createDefaultConfig(product, "chocolate").elements[0]!.position).toEqual(defaultTextPlacement(product).position);
  });
});

describe("layout de texto", () => {
  it("preserva proporções e respeita o lado limitante", () => {
    const m = { referenceSize: 200, width: 1000, ascent: 150, descent: 50, centerOffsetX: 10 };
    const byWidth = fitTextToBox(m, 500, 1000);
    expect(byWidth.inkWidth).toBeCloseTo(500);
    expect(byWidth.inkHeight).toBeCloseTo(100);
    const byHeight = fitTextToBox(m, 5000, 100);
    expect(byHeight.inkHeight).toBeCloseTo(100);
    expect(byHeight.inkWidth / byHeight.inkHeight).toBeCloseTo(1000 / 200);
    expect(byHeight.anchorY).toBeCloseTo(25);
  });
  it("retorna tamanho zero para medidas vazias", () => {
    expect(fitTextToBox({ referenceSize: 200, width: 0, ascent: 0, descent: 0, centerOffsetX: 0 }, 10, 10).fontSize).toBe(0);
  });
});

describe("mapeamento de superfície", () => {
  const m = createSurfaceMapping(product.engraving);
  it("centro frontal na metade da textura; altura proporcional; área cobre a volta", () => {
    expect(mmToPx(m, 0, 0)).toEqual({ x: m.widthPx / 2, y: m.heightPx });
    expect(mmToPx(m, 0, m.textureHeightMm).y).toBeCloseTo(0);
    expect(m.heightPx / m.widthPx).toBeCloseTo(m.textureHeightMm / m.circumferenceMm, 2);
    expect(m.circumferenceMm).toBeCloseTo(period, 6);
    const r = rectToPx(m, product.engraving.area);
    expect(r.x).toBeCloseTo(0, 6);
    expect(r.w).toBeCloseTo(m.widthPx, 6);
  });
});
