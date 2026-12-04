import { beforeEach, describe, expect, it } from "vitest";
import { findProduct } from "@/features/product/catalog";
import { GARCA_500 } from "@/features/product/garca-500";
import { createDefaultConfig } from "./defaults";
import { ENGRAVING_FONTS, FONT_CATEGORIES } from "./fonts";
import { ENGRAVING_ICONS, ICON_CATEGORIES, getIcon } from "./icons";
import { fitTextBlock, fitTextToBox, type InkMetrics } from "./layout";
import { parseEngravingConfig, sanitizeEngravingText, textLines } from "./schema";
import { useEngravingStore } from "./store";
import { validateEngraving } from "./validate";

const line = (width: number, ascent = 140, descent = 40, centerOffsetX = 0): InkMetrics => ({ referenceSize: 200, width, ascent, descent, centerOffsetX });

describe("texto em várias linhas", () => {
  it("sanitiza mantendo quebras e limitando linhas", () => {
    expect(sanitizeEngravingText("Ana\r\n12/05/2026", 40, 3)).toBe("Ana\n12/05/2026");
    expect(sanitizeEngravingText("a\nb\nc\nd", 40, 3)).toBe("a\nb\nc");
    expect(sanitizeEngravingText("\n\nAna", 40, 3)).toBe("Ana");
    expect(sanitizeEngravingText("Ana\nBia", 40)).toBe("Ana");
    expect(textLines("Ana\n\nBia\n")).toEqual(["Ana", "Bia"]);
  });

  it("uma linha dá o mesmo ajuste que fitTextToBox", () => {
    const m = line(600, 150, 50, 12);
    const single = fitTextToBox(m, 300, 80);
    const block = fitTextBlock([m], 300, 80);
    expect(block.fontSize).toBeCloseTo(single.fontSize);
    expect(block.lines[0]!.x).toBeCloseTo(single.anchorX);
    expect(block.lines[0]!.y).toBeCloseTo(single.anchorY);
  });

  it("várias linhas cabem na caixa, com o mesmo tamanho, centralizadas", () => {
    const fit = fitTextBlock([line(800), line(400)], 200, 120);
    expect(fit.inkWidth).toBeLessThanOrEqual(200 + 1e-9);
    expect(fit.inkHeight).toBeLessThanOrEqual(120 + 1e-9);
    expect(fit.lines).toHaveLength(2);
    expect(fit.lines[1]!.y).toBeGreaterThan(fit.lines[0]!.y);
    expect(fitTextBlock([], 10, 10).fontSize).toBe(0);
  });
});

describe("fontes e ícones", () => {
  it("fontes com id único e categoria conhecida", () => {
    expect(new Set(ENGRAVING_FONTS.map((f) => f.id)).size).toBe(ENGRAVING_FONTS.length);
    const cats = new Set<string>(FONT_CATEGORIES.map((c) => c.id));
    for (const f of ENGRAVING_FONTS) expect(cats.has(f.category)).toBe(true);
    expect(ENGRAVING_FONTS.length).toBeGreaterThanOrEqual(20);
  });

  it("ícones com id único, categoria conhecida e só comandos de caminho", () => {
    expect(new Set(ENGRAVING_ICONS.map((i) => i.id)).size).toBe(ENGRAVING_ICONS.length);
    const cats = new Set<string>(ICON_CATEGORIES.map((c) => c.id));
    for (const i of ENGRAVING_ICONS) {
      expect(cats.has(i.category)).toBe(true);
      expect(i.path).toMatch(/^M[MmLlHhVvCcSsQqTtAaZz0-9,.\- ]+$/);
    }
    for (const c of ICON_CATEGORIES) expect(ENGRAVING_ICONS.some((i) => i.category === c.id)).toBe(true);
    expect(getIcon("nao-existe")).toBeUndefined();
  });

  it("configuração salva antes dos ícones continua válida", () => {
    const config = createDefaultConfig(GARCA_500) as unknown as { elements: Array<Record<string, unknown>> };
    for (const el of config.elements) delete el.iconId;
    expect(parseEngravingConfig(config)?.elements[0]?.iconId).toBeNull();
  });
});

describe("store — ícones e linhas", () => {
  const s = () => useEngravingStore.getState();
  beforeEach(() => {
    s().reset();
    useEngravingStore.setState({ past: [], future: [], lastEdit: null, gesture: false });
  });

  it("adiciona ícone válido em lugar livre e recusa ícone desconhecido", () => {
    expect(s().addIcon("nao-existe")).toBeNull();
    const id = s().addIcon("heart")!;
    const el = s().config.elements.find((e) => e.id === id)!;
    expect(el.engravingType).toBe("icon");
    expect(el.widthMm).toBe(el.heightMm);
    expect(validateEngraving(s().config, GARCA_500).filter((i) => i.severity === "error")).toEqual([]);
    s().updateElement(id, { iconId: "nao-existe" });
    expect(s().config.elements.find((e) => e.id === id)!.iconId).toBe("heart");
    s().updateElement(id, { iconId: "coffee" });
    expect(s().config.elements.find((e) => e.id === id)!.iconId).toBe("coffee");
  });

  it("nova linha aumenta a caixa para as letras não encolherem", () => {
    const id = s().config.elements[0]!.id;
    const h = s().config.elements[0]!.heightMm;
    s().updateElement(id, { text: "Marina\n2026" });
    expect(s().config.elements[0]!.heightMm).toBeCloseTo(h * 2, 1);
    s().updateElement(id, { text: "Marina" });
    expect(s().config.elements[0]!.heightMm).toBeCloseTo(h, 1);
  });

  it("na térmica, a segunda linha cresce para longe do logo", () => {
    s().loadProduct("murrah-540");
    const id = s().config.elements[0]!.id;
    s().updateElement(id, { text: "Marina\n12.05.2026" });
    const product = findProduct("murrah-540")!;
    expect(validateEngraving(s().config, product).filter((i) => i.severity === "error")).toEqual([]);
  });
});
