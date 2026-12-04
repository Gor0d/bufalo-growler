import { CatmullRomCurve3, ExtrudeGeometry, Shape, TorusGeometry, TubeGeometry, Vector3, type BufferGeometry } from "three";
import { arc, dedupe } from "@/features/product/profile";
import type { LidHandleSpec, ProfilePoint } from "@/features/product/types";

/**
 * Peças que não são de revolução ou que dependem de acessórios. Tudo em mm, no mesmo sistema da garrafa
 * (y a partir da base, +Z = frente).
 */

/** Alça rígida da tampa da linha térmica: arco em U invertido, hastes embutidas na tampa. */
export function lidHandleGeometry(h: LidHandleSpec, curveSegments = 10): BufferGeometry {
  const W = h.widthMm / 2;
  const top = h.heightMm;
  const bottom = -3;
  const r = Math.min(h.cornerRadiusMm, W - 1, top / 2);
  const ri = Math.max(2, r - h.postMm * 0.7);
  const xi = W - h.postMm;
  const yi = top - h.barMm;
  const s = new Shape();
  s.moveTo(-W, bottom);
  s.lineTo(-W, top - r);
  s.quadraticCurveTo(-W, top, -W + r, top);
  s.lineTo(W - r, top);
  s.quadraticCurveTo(W, top, W, top - r);
  s.lineTo(W, bottom);
  s.lineTo(xi, bottom);
  s.lineTo(xi, yi - ri);
  s.quadraticCurveTo(xi, yi, xi - ri, yi);
  s.lineTo(-xi + ri, yi);
  s.quadraticCurveTo(-xi, yi, -xi, yi - ri);
  s.lineTo(-xi, bottom);
  s.closePath();
  const bevel = Math.min(1.6, h.depthMm / 5);
  const g = new ExtrudeGeometry(s, {
    depth: h.depthMm - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments,
  });
  g.translate(0, h.baseYMm, -(h.depthMm - bevel * 2) / 2);
  g.computeVertexNormals();
  return g;
}

/**
 * Alça de silicone da Garça (referência: fotos da loja): anel justo no gargalo e um laço chato
 * que sai pela lateral. O laço fica no plano XY e é achatado em Z pelo componente (fita, não cordão).
 */
export function siliconeHandleGeometries(neck: { yMm: number; radiusMm: number }, segments = 1) {
  const ringTube = 1.4;
  const ring = new TorusGeometry(neck.radiusMm + ringTube * 0.85, ringTube, 10, Math.round(72 * segments));
  ring.rotateX(Math.PI / 2);
  ring.scale(1, 1.7, 1);
  ring.translate(0, neck.yMm, 0);

  // Laço em gota: estreito no anel, largo na ponta. Sai em 25° acima da horizontal.
  const L = 80;
  const angle = (25 * Math.PI) / 180;
  const d = { x: Math.cos(angle), y: Math.sin(angle) };
  const n = { x: -Math.sin(angle), y: Math.cos(angle) };
  const x0 = neck.radiusMm + ringTube * 1.6;
  const at = (t: number, off: number) => new Vector3(x0 + d.x * t + n.x * off, neck.yMm + d.y * t + n.y * off, 0);
  const capR = 8.5;
  const half = [
    [3, 2.4],
    [12, 4.6],
    [26, 7.4],
    [44, 8.5],
    [L - capR, capR],
  ] as const;
  const pts: Vector3[] = half.map(([t, off]) => at(t, off));
  for (let i = 1; i < 8; i++) {
    const a = Math.PI / 2 - (i / 8) * Math.PI;
    pts.push(at(L - capR + Math.cos(a) * capR, Math.sin(a) * capR));
  }
  for (let i = half.length - 1; i >= 0; i--) pts.push(at(half[i]![0], -half[i]![1]));
  const curve = new CatmullRomCurve3(pts, true, "centripetal");
  const loop = new TubeGeometry(curve, Math.round(140 * segments), 1.2, 8, true);
  return { ring, loop, reachMm: x0 + L };
}

/** Base de silicone: copo baixo que abraça o fundo. Paredes de 1,8 mm, borda arredondada. */
export function siliconeBaseProfile(innerRadiusMm: number, heightMm = 40, wallMm = 1.8, floorMm = 1.6): ProfilePoint[] {
  const R = innerRadiusMm + wallMm;
  const y0 = -floorMm;
  return dedupe([
    { r: 0, y: y0 },
    { r: R - 5, y: y0 },
    ...arc(R - 5, y0 + 5, 5, -90, 0, 8),
    { r: R, y: heightMm - floorMm - wallMm / 2 },
    ...arc(R - wallMm / 2, heightMm - floorMm - wallMm / 2, wallMm / 2, 0, 180, 6),
    { r: innerRadiusMm, y: heightMm - floorMm - 4 },
    { r: innerRadiusMm, y: 2 },
  ]);
}
