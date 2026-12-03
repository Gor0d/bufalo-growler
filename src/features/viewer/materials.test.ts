import { ShaderChunk } from "three";
import { describe, expect, it } from "vitest";
import { buildBumpParsChunk } from "./materials";
import { frameDistance, sphericalToCartesian } from "./framing";

describe("extensão de shader", () => {
  it("substitui as 3 amostras de altura do bump da versão instalada do three", () => {
    const out = buildBumpParsChunk(ShaderChunk.bumpmap_pars_fragment);
    expect(out.match(/bgHeight\( vBumpMapUv/g)).toHaveLength(3);
    expect(out).not.toMatch(/texture2D\(\s*bumpMap,\s*vBumpMapUv[^)]*\)\.x/);
    expect(out).toContain("float bgHeight( vec2 uv )");
  });

  it("falha alto se o chunk mudar (proteção contra upgrade silencioso)", () => {
    expect(() => buildBumpParsChunk("void main() {}")).toThrow();
  });
});

describe("enquadramento", () => {
  it("tela estreita afasta a câmera para caber a largura", () => {
    const wide = frameDistance({ heightUnits: 2.54, widthUnits: 0.7, fovDeg: 26, aspect: 1.6 });
    const narrow = frameDistance({ heightUnits: 2.54, widthUnits: 0.7, fovDeg: 26, aspect: 0.1 });
    expect(narrow).toBeGreaterThan(wide);
  });
  it("coordenadas esféricas: azimute 0 fica em +Z", () => {
    const [x, y, z] = sphericalToCartesian(5, 0, 90, 1);
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(1);
    expect(z).toBeCloseTo(5);
  });
});
