import { describe, expect, it } from "vitest";
import { contourArea, contoursToPathData, simplifyContour, traceBinary } from "./trace";

function grid(rows: string[]) {
  const h = rows.length;
  const w = rows[0]!.length;
  const ink = new Uint8Array(w * h);
  rows.forEach((r, y) => [...r].forEach((ch, x) => (ink[y * w + x] = ch === "#" ? 1 : 0)));
  return { ink, w, h };
}

/** Área total com evenodd: contornos externos e furos têm sentidos opostos. */
const netArea = (cs: number[][]) => Math.abs(cs.reduce((s, c) => s + contourArea(c), 0));

describe("vetorização da máscara", () => {
  it("quadrado vira um contorno de 4 cantos", () => {
    const { ink, w, h } = grid(["....", ".##.", ".##.", "...."]);
    const cs = traceBinary(ink, w, h);
    expect(cs).toHaveLength(1);
    expect(cs[0]!.length / 2).toBe(4);
    expect(netArea(cs)).toBe(4);
  });

  it("anel gera contorno externo e furo, com a área exata", () => {
    const { ink, w, h } = grid(["#####", "#...#", "#...#", "#...#", "#####"]);
    const cs = traceBinary(ink, w, h);
    expect(cs).toHaveLength(2);
    expect(netArea(cs)).toBe(25 - 9);
  });

  it("pixels tocando só na diagonal continuam fechados e com a área certa", () => {
    const { ink, w, h } = grid(["#..", ".#.", "..#"]);
    const cs = traceBinary(ink, w, h);
    expect(netArea(cs)).toBe(3);
    for (const c of cs) expect(c.length % 2).toBe(0);
  });

  it("simplificação suaviza a escada sem mudar a forma além da tolerância", () => {
    // Triângulo em escada (diagonal de 40 px).
    const rows = Array.from({ length: 40 }, (_, y) => "#".repeat(y + 1).padEnd(40, "."));
    const { ink, w, h } = grid(rows);
    const [c] = traceBinary(ink, w, h);
    const s = simplifyContour(c!, 0.75);
    expect(s.length).toBeLessThan(c!.length / 4);
    expect(Math.abs(Math.abs(contourArea(s)) - Math.abs(contourArea(c!)))).toBeLessThan(40);
  });

  it("gera path SVG fechado", () => {
    const { ink, w, h } = grid(["##", "##"]);
    const d = contoursToPathData(traceBinary(ink, w, h));
    expect(d).toMatch(/^M\d+ \d+(L\d+ \d+)+Z$/);
  });
});

describe("emenda do arquivo de produção", () => {
  it("mantém a emenda atrás quando há folga", async () => {
    const { chooseSeamColumn } = await import("./productionFiles");
    const cols = new Array(100).fill(0);
    for (let i = 40; i < 60; i++) cols[i] = 5;
    expect(chooseSeamColumn(cols, 10)).toBe(0);
  });
  it("move a emenda para o maior vazio quando uma arte cruza atrás", async () => {
    const { chooseSeamColumn } = await import("./productionFiles");
    const cols = new Array(100).fill(0);
    for (let i = 0; i < 8; i++) cols[i] = 3; // arte cruzando a emenda (colunas 92..7)
    for (let i = 92; i < 100; i++) cols[i] = 3;
    for (let i = 45; i < 55; i++) cols[i] = 3; // nome na frente
    const seam = chooseSeamColumn(cols, 10);
    expect(cols[seam]).toBe(0);
    expect(seam === 26 || seam === 27 || seam === 73 || seam === 74).toBe(true);
  });
  it("grava 300 dpi no cabeçalho JFIF", async () => {
    const { setJpegDpi } = await import("./productionFiles");
    const head = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
    const out = setJpegDpi(head, 300);
    expect([out[13], (out[14]! << 8) | out[15]!, (out[16]! << 8) | out[17]!]).toEqual([1, 300, 300]);
  });
});
