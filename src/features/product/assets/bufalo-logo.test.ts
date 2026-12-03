import { describe, expect, it } from "vitest";
import { BUFALO_LOGO } from "./bufalo-logo";

describe("vetor do logotipo", () => {
  const subpaths = BUFALO_LOGO.path.split("Z").filter((s) => s.trim());
  const coords = [...BUFALO_LOGO.path.matchAll(/[ML](-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);

  it("é um path SVG bem formado (só M/L/Z com pares de coordenadas)", () => {
    expect(BUFALO_LOGO.path).toMatch(/^(\s*M\d+ \d+(\s*L\d+ \d+)*Z)+\s*$/);
    expect(subpaths.length).toBeGreaterThan(3);
  });

  it("todas as coordenadas cabem no viewBox e o ocupam inteiro", () => {
    const xs = coords.map((c) => c[0]);
    const ys = coords.map((c) => c[1]);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThanOrEqual(BUFALO_LOGO.width);
    expect(Math.max(...ys)).toBeLessThanOrEqual(BUFALO_LOGO.height);
    expect(Math.max(...xs)).toBeGreaterThan(BUFALO_LOGO.width * 0.97);
  });
});
