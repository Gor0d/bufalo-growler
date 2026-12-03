import type { ProfilePoint } from "./types";

/** Pontos de um arco (centro cx, cy; raio; ângulos em graus), inclusive nas pontas. */
export function arc(cx: number, cy: number, radius: number, fromDeg: number, toDeg: number, steps: number): ProfilePoint[] {
  const pts: ProfilePoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = ((fromDeg + ((toDeg - fromDeg) * i) / steps) * Math.PI) / 180;
    pts.push({ r: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) });
  }
  return pts;
}

/** Catmull-Rom centrípeta: curva suave que passa exatamente pelos pontos medidos. */
export function smoothThrough(points: ProfilePoint[], stepsPerSegment: number): ProfilePoint[] {
  if (points.length < 2) return [...points];
  const out: ProfilePoint[] = [];
  const get = (i: number): ProfilePoint => points[Math.max(0, Math.min(points.length - 1, i))]!;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    for (let s = 0; s < stepsPerSegment; s++) {
      const t = s / stepsPerSegment;
      out.push(catmullRom(p0, p1, p2, p3, t));
    }
  }
  out.push(points[points.length - 1]!);
  return out;
}

function catmullRom(p0: ProfilePoint, p1: ProfilePoint, p2: ProfilePoint, p3: ProfilePoint, t: number): ProfilePoint {
  const alpha = 0.5;
  const d = (a: ProfilePoint, b: ProfilePoint) => Math.max(1e-6, Math.hypot(b.r - a.r, b.y - a.y) ** alpha);
  const t0 = 0;
  const t1 = t0 + d(p0, p1);
  const t2 = t1 + d(p1, p2);
  const t3 = t2 + d(p2, p3);
  const tt = t1 + (t2 - t1) * t;
  const lerp = (a: ProfilePoint, b: ProfilePoint, ta: number, tb: number): ProfilePoint => {
    const w = tb - ta === 0 ? 0 : (tt - ta) / (tb - ta);
    return { r: a.r + (b.r - a.r) * w, y: a.y + (b.y - a.y) * w };
  };
  const a1 = lerp(p0, p1, t0, t1);
  const a2 = lerp(p1, p2, t1, t2);
  const a3 = lerp(p2, p3, t2, t3);
  const b1 = lerp(a1, a2, t0, t2);
  const b2 = lerp(a2, a3, t1, t3);
  return lerp(b1, b2, t1, t2);
}

/** Remove pontos consecutivos coincidentes (evita normais degeneradas). */
export function dedupe(points: ProfilePoint[], epsilon = 1e-4): ProfilePoint[] {
  const out: ProfilePoint[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(p.r - last.r, p.y - last.y) > epsilon) out.push(p);
  }
  return out;
}

/** Raio do perfil numa altura y (primeira interseção, perfis monotônicos em y no trecho consultado). */
export function radiusAt(profile: ProfilePoint[], y: number): number | null {
  for (let i = 0; i < profile.length - 1; i++) {
    const a = profile[i]!;
    const b = profile[i + 1]!;
    const lo = Math.min(a.y, b.y);
    const hi = Math.max(a.y, b.y);
    if (y >= lo && y <= hi && hi > lo) {
      const w = (y - a.y) / (b.y - a.y);
      return a.r + (b.r - a.r) * w;
    }
  }
  return null;
}
