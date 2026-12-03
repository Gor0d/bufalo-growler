/** Escala da cena: modelo em mm, cena em unidades de 100 mm (garrafa ≈ 2,54 unidades). */
export const SCENE_SCALE = 0.01;

/**
 * Distância da câmera para a garrafa caber no viewport com margem,
 * considerando o lado limitante (altura em telas largas, largura em telas estreitas).
 */
export function frameDistance(opts: { heightUnits: number; widthUnits: number; fovDeg: number; aspect: number; margin?: number }): number {
  const margin = opts.margin ?? 1.18;
  const t = Math.tan((opts.fovDeg * Math.PI) / 360);
  const byHeight = ((opts.heightUnits / 2) * margin) / t;
  const byWidth = ((opts.widthUnits / 2) * margin) / (t * Math.max(0.1, opts.aspect));
  return Math.max(byHeight, byWidth);
}

/** Posição da câmera em coordenadas esféricas ao redor do alvo. */
export function sphericalToCartesian(distance: number, azimuthDeg: number, polarDeg: number, targetY: number): [number, number, number] {
  const az = (azimuthDeg * Math.PI) / 180;
  const po = (polarDeg * Math.PI) / 180;
  return [distance * Math.sin(po) * Math.sin(az), targetY + distance * Math.cos(po), distance * Math.sin(po) * Math.cos(az)];
}
