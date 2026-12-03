import { describe, expect, it } from "vitest";
import { GARCA_500 } from "@/features/product/garca-500";
import { buildLatheGeometry } from "./lathe";

const uvHeightMm = GARCA_500.engraving.textureHeightMm;

describe("buildLatheGeometry", () => {
  const profile = GARCA_500.profiles.body;
  const geo = buildLatheGeometry(profile, { radialSegments: 64, uvHeightMm });
  const pos = geo.getAttribute("position");
  const nor = geo.getAttribute("normal");
  const uv = geo.getAttribute("uv");

  it("gera (segmentos + 1) × pontos vértices e índices completos", () => {
    expect(pos.count).toBe(65 * profile.length);
    expect(geo.getIndex()!.count).toBe(64 * (profile.length - 1) * 6);
  });

  it("UV métrico: v = y / altura da textura; u = 0,5 no centro frontal (+Z)", () => {
    for (let k = 0; k < pos.count; k++) {
      expect(uv.getY(k)).toBeCloseTo(pos.getY(k) / uvHeightMm, 5);
    }
    // Coluna i = 32 (u = 0,5): x ≈ 0, z > 0 para pontos fora do eixo.
    const j = profile.findIndex((p) => p.y > 50);
    const k = 32 * profile.length + j;
    expect(uv.getX(k)).toBeCloseTo(0.5, 6);
    expect(pos.getX(k)).toBeCloseTo(0, 6);
    expect(pos.getZ(k)).toBeGreaterThan(30);
  });

  it("u cresce para +X na face frontal (arte não fica espelhada)", () => {
    const j = profile.findIndex((p) => p.y > 50);
    const kRight = 33 * profile.length + j;
    expect(uv.getX(kRight)).toBeGreaterThan(0.5);
    expect(pos.getX(kRight)).toBeGreaterThan(0);
  });

  it("normais unitárias e apontando para fora na parede", () => {
    for (let k = 0; k < nor.count; k++) {
      expect(Math.hypot(nor.getX(k), nor.getY(k), nor.getZ(k))).toBeCloseTo(1, 4);
    }
    const j = profile.findIndex((p) => p.y > 80);
    for (let i = 0; i <= 64; i += 8) {
      const k = i * profile.length + j;
      const radial = pos.getX(k) * nor.getX(k) + pos.getZ(k) * nor.getZ(k);
      expect(radial).toBeGreaterThan(0);
    }
  });

  it("costura fecha: primeira e última coluna coincidem em posição", () => {
    const last = 64 * profile.length;
    for (let j = 0; j < profile.length; j++) {
      expect(pos.getX(last + j)).toBeCloseTo(pos.getX(j), 5);
      expect(pos.getZ(last + j)).toBeCloseTo(pos.getZ(j), 5);
    }
  });

  it("winding gera faces voltadas para fora", () => {
    const index = geo.getIndex()!;
    const j = profile.findIndex((p) => p.y > 80);
    // Primeiro triângulo da faixa j na coluna 10.
    const t = (10 * (profile.length - 1) + j) * 6;
    const [a, b, c] = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
    const v = (n: number) => [pos.getX(n), pos.getY(n), pos.getZ(n)] as const;
    const [A, B, C] = [v(a), v(b), v(c)];
    const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
    const e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const n = [e1[1]! * e2[2]! - e1[2]! * e2[1]!, e1[2]! * e2[0]! - e1[0]! * e2[2]!, e1[0]! * e2[1]! - e1[1]! * e2[0]!];
    const outward = n[0]! * A[0] + n[2]! * A[2];
    expect(outward).toBeGreaterThan(0);
  });
});
