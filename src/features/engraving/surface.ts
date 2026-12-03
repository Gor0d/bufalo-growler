import type { EngravingSpec, SurfaceRect } from "@/features/product/types";

/**
 * Relação entre o plano desenvolvido da superfície (mm) e a textura de gravação (px).
 * A textura cobre a volta inteira (u 0→1) e a altura 0→textureHeightMm (v 0→1),
 * casando com o UV métrico da geometria (ver viewer/geometry/lathe.ts).
 */
export interface SurfaceMapping {
  widthPx: number;
  heightPx: number;
  /** px por mm (isotrópico). */
  pxPerMm: number;
  circumferenceMm: number;
  textureHeightMm: number;
}

export function createSurfaceMapping(spec: EngravingSpec, widthPx = 2048): SurfaceMapping {
  const circumferenceMm = 2 * Math.PI * spec.referenceRadiusMm;
  const pxPerMm = widthPx / circumferenceMm;
  return {
    widthPx,
    heightPx: Math.round(spec.textureHeightMm * pxPerMm),
    pxPerMm,
    circumferenceMm,
    textureHeightMm: spec.textureHeightMm,
  };
}

/** mm (x a partir do centro frontal, y a partir da base) → px no canvas (origem no topo-esquerdo). */
export function mmToPx(m: SurfaceMapping, xMm: number, yMm: number): { x: number; y: number } {
  return {
    x: (m.circumferenceMm / 2 + xMm) * m.pxPerMm,
    y: (m.textureHeightMm - yMm) * (m.heightPx / m.textureHeightMm),
  };
}

export function rectToPx(m: SurfaceMapping, r: SurfaceRect): { x: number; y: number; w: number; h: number } {
  const tl = mmToPx(m, r.xMin, r.yMax);
  const br = mmToPx(m, r.xMax, r.yMin);
  return { x: tl.x, y: tl.y, w: br.x - tl.x, h: br.y - tl.y };
}

/** Ângulo (rad) em torno do eixo correspondente a um arco xMm, com 0 no centro frontal. */
export function arcToAngle(m: SurfaceMapping, xMm: number): number {
  return (xMm / m.circumferenceMm) * 2 * Math.PI;
}
