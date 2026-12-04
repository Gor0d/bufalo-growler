import { describe, expect, it } from "vitest";
import { createDefaultConfig } from "@/features/engraving/defaults";
import { parseEngravingConfig } from "@/features/engraving/schema";
import { validateEngraving } from "@/features/engraving/validate";
import { ACCESSORIES, accessoriesFor, resolveAccessories } from "./accessories";
import { PRODUCT_LIST, findProduct } from "./catalog";

const inside = (inner: { xMin: number; xMax: number; yMin: number; yMax: number }, outer: typeof inner) =>
  inner.xMin >= outer.xMin && inner.xMax <= outer.xMax && inner.yMin >= outer.yMin && inner.yMax <= outer.yMax;

describe.each(PRODUCT_LIST.map((p) => [p.id, p] as const))("%s", (_id, product) => {
  const points = [...product.profiles.body, ...product.profiles.lid, ...Object.values(product.profiles).flat(2)].filter(
    (p): p is { r: number; y: number } => typeof p === "object" && p !== null && "r" in p,
  );

  it("perfil respeita altura e diâmetro publicados", () => {
    // A alça da tampa das térmicas é a parte mais alta e não é peça de revolução.
    const handleTop = product.lidHandle ? product.lidHandle.baseYMm + product.lidHandle.heightMm : 0;
    expect(Math.max(handleTop, ...points.map((p) => p.y))).toBeCloseTo(product.officialDimensions.heightMm, 0);
    expect(Math.max(...product.profiles.body.map((p) => p.r)) * 2).toBeCloseTo(product.officialDimensions.diameterMm, 0);
    for (const p of points) expect(Number.isFinite(p.r) && Number.isFinite(p.y) && p.r >= 0 && p.y >= 0).toBe(true);
  });

  it("logotipo e zonas protegidas ficam dentro da área gravável", () => {
    const { area, logoBox, protectedZones, textureHeightMm } = product.engraving;
    expect(area.yMax).toBeLessThanOrEqual(textureHeightMm);
    expect(inside(logoBox, area)).toBe(true);
    for (const z of protectedZones) expect(inside(z, area)).toBe(true);
  });

  it("configuração padrão é válida (sem erros)", () => {
    const config = createDefaultConfig(product);
    const errors = validateEngraving(config, product).filter((i) => i.severity === "error");
    expect(errors).toEqual([]);
  });

  it("variantes têm cores hexadecimais", () => {
    for (const v of product.variants) for (const c of [v.bodyColor, v.lidColor, v.logoColor]) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

describe("catálogo e acessórios", () => {
  it("ids únicos e busca por id", () => {
    expect(new Set(PRODUCT_LIST.map((p) => p.id)).size).toBe(PRODUCT_LIST.length);
    expect(findProduct("murrah-540")?.name).toMatch(/Murrah/);
    expect(findProduct("nao-existe")).toBeUndefined();
  });

  it("todo acessório aponta para produtos que existem", () => {
    for (const a of ACCESSORIES) for (const id of a.productIds) expect(findProduct(id)).toBeDefined();
  });

  it("alça só na Garça; base certa para cada térmica", () => {
    expect(accessoriesFor("garca-500").map((a) => a.kind)).toEqual(["silicone-handle"]);
    expect(accessoriesFor("harpuri-750").filter((a) => a.kind === "silicone-base").map((a) => a.id)).toEqual(["capa-harpuri"]);
    expect(accessoriesFor("buba-355").some((a) => a.id === "capa-buba-murrah")).toBe(true);
  });

  it("resolveAccessories ignora incompatíveis e cores inexistentes", () => {
    const r = resolveAccessories(
      [
        { id: "alca-silicone-garca", colorId: "preto" },
        { id: "capa-harpuri", colorId: "nao-existe" },
      ],
      "garca-500",
    );
    expect(r.map((a) => a.def.id)).toEqual(["alca-silicone-garca"]);
  });

  it("configuração salva antes dos acessórios continua válida", () => {
    const old = { ...createDefaultConfig(PRODUCT_LIST[0]!) } as Record<string, unknown>;
    delete old.accessories;
    expect(parseEngravingConfig(old)?.accessories).toEqual([]);
  });

  it("base de silicone avisa quando cobre a gravação", () => {
    const harpuri = findProduct("harpuri-750")!;
    const config = { ...createDefaultConfig(harpuri), accessories: [{ id: "capa-harpuri", colorId: null }] };
    const issues = validateEngraving(config, harpuri);
    expect(issues.some((i) => i.code === "COVERED_BY_ACCESSORY" && i.severity === "warning")).toBe(true);
    const lifted = { ...config, elements: config.elements.map((e) => ({ ...e, position: { ...e.position, yMm: 120 } })) };
    expect(validateEngraving(lifted, harpuri).some((i) => i.code === "COVERED_BY_ACCESSORY")).toBe(false);
  });
});
