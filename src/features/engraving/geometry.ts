import type { SurfaceRect } from "@/features/product/types";

export interface Vec2 {
  x: number;
  y: number;
}

export interface OrientedBox {
  cx: number;
  cy: number;
  width: number;
  height: number;
  /** Graus, horário positivo (convenção de tela), no plano com y para cima. */
  rotationDeg: number;
}

/** Cantos da caixa rotacionada no plano da superfície (y para cima). */
export function boxCorners(b: OrientedBox): Vec2[] {
  // Horário na tela com y para cima = ângulo matemático negativo.
  const t = (-b.rotationDeg * Math.PI) / 180;
  const c = Math.cos(t);
  const s = Math.sin(t);
  const hw = b.width / 2;
  const hh = b.height / 2;
  const local: Vec2[] = [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ];
  return local.map((p) => ({ x: b.cx + p.x * c - p.y * s, y: b.cy + p.x * s + p.y * c }));
}

export function boundsOf(points: Vec2[]): SurfaceRect {
  let xMin = Infinity;
  let xMax = -Infinity;
  let yMin = Infinity;
  let yMax = -Infinity;
  for (const p of points) {
    xMin = Math.min(xMin, p.x);
    xMax = Math.max(xMax, p.x);
    yMin = Math.min(yMin, p.y);
    yMax = Math.max(yMax, p.y);
  }
  return { xMin, xMax, yMin, yMax };
}

export function rectContainsPoints(r: SurfaceRect, pts: Vec2[], epsilon = 1e-6): boolean {
  return pts.every((p) => p.x >= r.xMin - epsilon && p.x <= r.xMax + epsilon && p.y >= r.yMin - epsilon && p.y <= r.yMax + epsilon);
}

function rectPolygon(r: SurfaceRect): Vec2[] {
  return [
    { x: r.xMin, y: r.yMin },
    { x: r.xMax, y: r.yMin },
    { x: r.xMax, y: r.yMax },
    { x: r.xMin, y: r.yMax },
  ];
}

/** Teste de eixos separadores (SAT) entre dois polígonos convexos. Toque na borda não conta como sobreposição. */
export function convexPolygonsOverlap(a: Vec2[], b: Vec2[]): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p1 = poly[i]!;
      const p2 = poly[(i + 1) % poly.length]!;
      const axis = { x: p1.y - p2.y, y: p2.x - p1.x };
      const [minA, maxA] = project(a, axis);
      const [minB, maxB] = project(b, axis);
      if (maxA <= minB + 1e-9 || maxB <= minA + 1e-9) return false;
    }
  }
  return true;
}

function project(poly: Vec2[], axis: Vec2): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const p of poly) {
    const d = p.x * axis.x + p.y * axis.y;
    min = Math.min(min, d);
    max = Math.max(max, d);
  }
  return [min, max];
}

export function boxOverlapsRect(box: OrientedBox, rect: SurfaceRect): boolean {
  return convexPolygonsOverlap(boxCorners(box), rectPolygon(rect));
}

/** Normaliza x para o intervalo [−period/2, period/2). */
export function wrapCoordinate(x: number, period: number): number {
  return ((((x + period / 2) % period) + period) % period) - period / 2;
}

/** Deslocamentos a testar para uma superfície periódica (a caixa pode cruzar a costura). */
export function periodicShifts(period: number | null): number[] {
  return period ? [-period, 0, period] : [0];
}

export function shiftBox(b: OrientedBox, dx: number): OrientedBox {
  return { ...b, cx: b.cx + dx };
}

/** Sobreposição considerando a periodicidade em x. */
export function boxesOverlapPeriodic(a: OrientedBox, b: OrientedBox, period: number | null): boolean {
  return periodicShifts(period).some((dx) => convexPolygonsOverlap(boxCorners(a), boxCorners(shiftBox(b, dx))));
}

export function boxOverlapsRectPeriodic(box: OrientedBox, rect: SurfaceRect, period: number | null): boolean {
  return periodicShifts(period).some((dx) => boxOverlapsRect(shiftBox(box, dx), rect));
}

/** Ponto (mm) dentro da caixa rotacionada, com periodicidade em x. */
export function pointInBox(p: Vec2, b: OrientedBox, period: number | null): boolean {
  const dxRaw = p.x - b.cx;
  const dx = period ? wrapCoordinate(dxRaw, period) : dxRaw;
  const dy = p.y - b.cy;
  // Desfaz a rotação (horário positivo na tela, y para cima).
  const t = (b.rotationDeg * Math.PI) / 180;
  const lx = dx * Math.cos(t) - dy * Math.sin(t);
  const ly = dx * Math.sin(t) + dy * Math.cos(t);
  return Math.abs(lx) <= b.width / 2 && Math.abs(ly) <= b.height / 2;
}
