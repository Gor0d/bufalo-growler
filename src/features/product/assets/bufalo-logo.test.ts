import { describe, expect, it } from "vitest";
import { BUFALO_BADGE } from "./bufalo-badge";
import { BUFALO_LOGO } from "./bufalo-logo";

describe.each([
  ["script (Garça)", BUFALO_LOGO],
  ["búfalo + texto (linha térmica)", BUFALO_BADGE],
])("vetor do logotipo %s", (_name, LOGO) => {
  const subpaths = LOGO.path.split("Z").filter((s) => s.trim());
  const coords = [...LOGO.path.matchAll(/[ML](-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);

  it("é um path SVG bem formado (só M/L/Z com pares de coordenadas)", () => {
    expect(LOGO.path).toMatch(/^(\s*M\d+ \d+(\s*L\d+ \d+)*Z)+\s*$/);
    expect(subpaths.length).toBeGreaterThan(3);
  });

  it("todas as coordenadas cabem no viewBox e o ocupam inteiro", () => {
    const xs = coords.map((c) => c[0]);
    const ys = coords.map((c) => c[1]);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThanOrEqual(LOGO.width);
    expect(Math.max(...ys)).toBeLessThanOrEqual(LOGO.height);
    expect(Math.max(...xs)).toBeGreaterThan(LOGO.width * 0.97);
  });
});
