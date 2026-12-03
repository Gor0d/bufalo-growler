import { describe, expect, it } from "vitest";
import { GARCA_500 } from "@/features/product/garca-500";
import { createDefaultConfig, defaultPlacement } from "./defaults";
import { boxCorners, boxOverlapsRect, convexPolygonsOverlap } from "./geometry";
import { fitTextToBox } from "./layout";
import { engravingConfigSchema, parseEngravingConfig, sanitizeEngravingText } from "./schema";
import { createSurfaceMapping, mmToPx, rectToPx } from "./surface";
import { clampIntoArea, validateEngraving } from "./validate";

const product = GARCA_500;
const codes = (c: ReturnType<typeof createDefaultConfig>) => validateEngraving(c, product).map((i) => i.code);

describe("schema", () => {
  it("configuração padrão é válida e contém todos os campos do contrato", () => {
    const c = createDefaultConfig(product);
    expect(engravingConfigSchema.parse(c)).toEqual(c);
    for (const key of [
      "productId",
      "variantId",
      "color",
      "engravingType",
      "text",
      "fontId",
      "artworkId",
      "widthMm",
      "heightMm",
      "position",
      "rotation",
      "engravingMaterial",
      "approvalStatus",
      "schemaVersion",
    ]) {
      expect(c).toHaveProperty(key);
    }
  });

  it("rejeita dados persistidos adulterados", () => {
    expect(parseEngravingConfig({ ...createDefaultConfig(product), color: "red" })).toBeNull();
    expect(parseEngravingConfig({ ...createDefaultConfig(product), schemaVersion: 2 })).toBeNull();
    expect(parseEngravingConfig({ ...createDefaultConfig(product), widthMm: Number.NaN })).toBeNull();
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
    // O fim do texto (canto local +x) fica em cima.
    expect(corners[1]!.y).toBeGreaterThan(80);
  });

  it("SAT detecta sobreposição e separação, incluindo caixas rotacionadas", () => {
    const zone = { xMin: -10, xMax: 10, yMin: 0, yMax: 10 };
    expect(boxOverlapsRect({ cx: 0, cy: 5, width: 4, height: 4, rotationDeg: 0 }, zone)).toBe(true);
    expect(boxOverlapsRect({ cx: 0, cy: 20, width: 4, height: 4, rotationDeg: 0 }, zone)).toBe(false);
    // Diamante cuja AABB tocaria a zona, mas o losango não.
    expect(boxOverlapsRect({ cx: 13.2, cy: 13.2, width: 6, height: 6, rotationDeg: 45 }, zone)).toBe(false);
    // Encostar na borda não é sobreposição.
    expect(boxOverlapsRect({ cx: 0, cy: 12, width: 4, height: 4, rotationDeg: 0 }, zone)).toBe(false);
    expect(convexPolygonsOverlap(boxCorners({ cx: 0, cy: 0, width: 2, height: 2, rotationDeg: 30 }), boxCorners({ cx: 1, cy: 1, width: 2, height: 2, rotationDeg: 0 }))).toBe(true);
  });
});

describe("validação", () => {
  it("posicionamento padrão: acima do logotipo, centralizado, vertical e válido", () => {
    const c = createDefaultConfig(product);
    const logo = product.engraving.protectedZones[0]!;
    expect(c.rotation).toBe(-90);
    expect(c.position.xMm).toBe(0);
    expect(c.position.yMm - c.widthMm / 2).toBeGreaterThan(logo.yMax);
    expect(validateEngraving(c, product)).toEqual([]);
  });

  it("bloqueia arte sobre o logotipo", () => {
    const c = { ...createDefaultConfig(product), position: { xMm: 0, yMm: 40 } };
    expect(codes(c)).toContain("PROTECTED_ZONE");
  });

  it("bloqueia arte fora da área útil", () => {
    expect(codes({ ...createDefaultConfig(product), position: { xMm: 0, yMm: 125 } })).toContain("OUT_OF_AREA");
    expect(codes({ ...createDefaultConfig(product), rotation: 0, widthMm: 110, position: { xMm: 0, yMm: 90 } })).toContain("OUT_OF_AREA");
  });

  it("acusa texto vazio, cor divergente e fonte não aprovada", () => {
    const base = createDefaultConfig(product);
    expect(codes({ ...base, text: "  " })).toContain("TEXT_EMPTY");
    expect(codes({ ...base, color: "#000000" })).toContain("COLOR_MISMATCH");
    expect(codes({ ...base, fontId: "comic-sans" })).toContain("UNKNOWN_FONT");
  });

  it("avisa (sem bloquear) letras pequenas demais para a fonte", () => {
    const issues = validateEngraving({ ...createDefaultConfig(product), fontId: "great-vibes", heightMm: 6 }, product);
    expect(issues.find((i) => i.code === "TEXT_SMALL")?.severity).toBe("warning");
  });

  it("sem gravação não exige texto", () => {
    expect(validateEngraving({ ...createDefaultConfig(product), engravingType: "none", text: "" }, product)).toEqual([]);
  });

  it("clampIntoArea traz a caixa rotacionada de volta para a área", () => {
    const c = { ...createDefaultConfig(product), position: { xMm: 0, yMm: 130 } };
    const fixed = { ...c, position: clampIntoArea(c, product) };
    expect(codes(fixed)).not.toContain("OUT_OF_AREA");
    expect(fixed.position.yMm).toBeCloseTo(product.engraving.area.yMax - c.widthMm / 2, 1);
  });

  it("posição padrão independe da variante", () => {
    expect(createDefaultConfig(product, "chocolate").position).toEqual(defaultPlacement(product).position);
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
  it("centro frontal na metade da textura; altura proporcional", () => {
    expect(mmToPx(m, 0, 0)).toEqual({ x: m.widthPx / 2, y: m.heightPx });
    expect(mmToPx(m, 0, m.textureHeightMm).y).toBeCloseTo(0);
    expect(m.heightPx / m.widthPx).toBeCloseTo(m.textureHeightMm / m.circumferenceMm, 2);
  });
  it("retângulos em mm viram retângulos positivos em px", () => {
    const r = rectToPx(m, product.engraving.area);
    expect(r.w).toBeCloseTo(100 * m.pxPerMm, 3);
    expect(r.h).toBeGreaterThan(0);
  });
});
