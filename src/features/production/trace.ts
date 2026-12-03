/**
 * Vetorização de uma máscara binária (sem dependências, sem three).
 *
 * Segue as bordas entre pixels gravados e não gravados ("crack following"): cada pixel gravado
 * contribui com os lados que fazem fronteira com pixel vazio, sempre no mesmo sentido, e os lados
 * são encadeados em contornos fechados. Furos (miolo do "o", do "a"...) saem como contornos próprios
 * e são resolvidos com fill-rule evenodd. Depois os pontos colineares são removidos e a escada de
 * pixels é suavizada por Douglas-Peucker com tolerância sub-pixel.
 */

/** Contorno fechado: coordenadas planas [x0, y0, x1, y1, ...] em px (origem no canto superior esquerdo). */
export type Contour = number[];

export function traceBinary(ink: Uint8Array, w: number, h: number): Contour[] {
  const W1 = w + 1;
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && ink[y * w + x] !== 0;
  const out = new Map<number, number[]>();
  const add = (ax: number, ay: number, bx: number, by: number) => {
    const k = ay * W1 + ax;
    const v = by * W1 + bx;
    const list = out.get(k);
    if (list) list.push(v);
    else out.set(k, [v]);
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (ink[y * w + x] === 0) continue;
      if (!on(x, y - 1)) add(x, y, x + 1, y);
      if (!on(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!on(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (!on(x - 1, y)) add(x, y + 1, x, y);
    }
  }

  // Grafo balanceado (entradas = saídas em cada vértice): partir de um vértice sempre volta a ele.
  const contours: Contour[] = [];
  for (const [start, list] of out) {
    while (list.length > 0) {
      const pts: number[] = [];
      let cur = start;
      do {
        pts.push(cur % W1, Math.floor(cur / W1));
        const edges = out.get(cur)!;
        cur = edges.pop()!;
      } while (cur !== start);
      contours.push(removeCollinear(pts));
    }
  }
  return contours;
}

function removeCollinear(pts: number[]): number[] {
  const n = pts.length / 2;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const p = (i - 1 + n) % n;
    const q = (i + 1) % n;
    const ax = pts[i * 2]! - pts[p * 2]!;
    const ay = pts[i * 2 + 1]! - pts[p * 2 + 1]!;
    const bx = pts[q * 2]! - pts[i * 2]!;
    const by = pts[q * 2 + 1]! - pts[i * 2 + 1]!;
    if (ax * by - ay * bx !== 0) out.push(pts[i * 2]!, pts[i * 2 + 1]!);
  }
  return out;
}

function perpDistSq(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy;
  if (len === 0) return (px - ax) ** 2 + (py - ay) ** 2;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len));
  return (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2;
}

/** Douglas-Peucker num contorno fechado (iterativo, sem recursão profunda). */
export function simplifyContour(c: Contour, epsilon: number): Contour {
  const n = c.length / 2;
  if (n <= 4) return c;
  // Fecha a polilinha repetindo o primeiro ponto no fim.
  const keep = new Uint8Array(n + 1);
  keep[0] = 1;
  keep[n] = 1;
  const px = (i: number) => c[(i % n) * 2]!;
  const py = (i: number) => c[(i % n) * 2 + 1]!;
  // Divide no ponto mais distante do início para não degenerar o segmento fechado.
  let far = 1;
  let farD = -1;
  for (let i = 1; i < n; i++) {
    const d = (px(i) - px(0)) ** 2 + (py(i) - py(0)) ** 2;
    if (d > farD) {
      farD = d;
      far = i;
    }
  }
  keep[far] = 1;
  const eps2 = epsilon * epsilon;
  const stack: Array<[number, number]> = [
    [0, far],
    [far, n],
  ];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let idx = -1;
    let max = eps2;
    for (let i = a + 1; i < b; i++) {
      const d = perpDistSq(px(i), py(i), px(a), py(a), px(b), py(b));
      if (d > max) {
        max = d;
        idx = i;
      }
    }
    if (idx >= 0) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(px(i), py(i));
  return out.length >= 6 ? out : c;
}

/** Área com sinal (shoelace), em px². */
export function contourArea(c: Contour): number {
  let a = 0;
  const n = c.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    a += c[i * 2]! * c[j * 2 + 1]! - c[j * 2]! * c[i * 2 + 1]!;
  }
  return a / 2;
}

const fmt = (v: number) => (Math.round(v * 100) / 100).toString();

/** Atributo `d` de um path SVG com todos os contornos (usar fill-rule="evenodd"). */
export function contoursToPathData(contours: Contour[]): string {
  return contours
    .map((c) => {
      let d = `M${fmt(c[0]!)} ${fmt(c[1]!)}`;
      for (let i = 2; i < c.length; i += 2) d += `L${fmt(c[i]!)} ${fmt(c[i + 1]!)}`;
      return `${d}Z`;
    })
    .join("");
}
