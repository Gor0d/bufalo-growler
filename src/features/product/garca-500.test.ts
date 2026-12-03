import { describe, expect, it } from "vitest";
import { GARCA_500 } from "./garca-500";
import { radiusAt } from "./profile";

const all = Object.values(GARCA_500.profiles).flat();

describe("Garça 500 — perfil procedural", () => {
  it("respeita as medidas publicadas (254 × 70 mm)", () => {
    const maxY = Math.max(...all.map((p) => p.y));
    const maxR = Math.max(...all.map((p) => p.r));
    expect(maxY).toBeCloseTo(GARCA_500.officialDimensions.heightMm, 0);
    expect(maxR * 2).toBeCloseTo(GARCA_500.officialDimensions.diameterMm, 0);
    expect(Math.min(...all.map((p) => p.y))).toBeGreaterThanOrEqual(0);
  });

  it("não tem pontos inválidos", () => {
    for (const p of all) {
      expect(Number.isFinite(p.r) && Number.isFinite(p.y)).toBe(true);
      expect(p.r).toBeGreaterThanOrEqual(0);
    }
  });

  it("corpo sobe monotonicamente da aresta do pé até o gargalo", () => {
    const body = GARCA_500.profiles.body;
    const start = body.findIndex((p) => p.y >= 5);
    for (let i = start + 1; i < body.length; i++) expect(body[i]!.y).toBeGreaterThanOrEqual(body[i - 1]!.y);
  });

  it("ombro afina até o gargalo de ~38 mm e a tampa tem ~46 mm", () => {
    expect(radiusAt(GARCA_500.profiles.body, 100)).toBeCloseTo(34.8, 0);
    expect(radiusAt(GARCA_500.profiles.body, 212)! * 2).toBeCloseTo(38.2, 0);
    expect(Math.max(...GARCA_500.profiles.lid.map((p) => p.r)) * 2).toBeCloseTo(46, 0);
  });

  it("área gravável fica na parte cilíndrica e contém a zona do logotipo", () => {
    const { area, protectedZones, textureHeightMm } = GARCA_500.engraving;
    expect(area.yMax).toBeLessThan(130); // início do ombro
    expect(area.yMax).toBeLessThan(textureHeightMm);
    for (const z of protectedZones) {
      expect(z.xMin).toBeGreaterThanOrEqual(area.xMin);
      expect(z.xMax).toBeLessThanOrEqual(area.xMax);
    }
  });

  it("todas as variantes têm cores hexadecimais", () => {
    for (const v of GARCA_500.variants) {
      for (const c of [v.bodyColor, v.lidColor, v.logoColor]) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });
});
