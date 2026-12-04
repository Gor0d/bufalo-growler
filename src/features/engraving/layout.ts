/** Métricas de tinta (bounding box real) de um texto medido em `referenceSize` px. */
export interface InkMetrics {
  referenceSize: number;
  /** Largura da tinta (actualBoundingBoxLeft + actualBoundingBoxRight). */
  width: number;
  /** Acima da baseline. */
  ascent: number;
  /** Abaixo da baseline. */
  descent: number;
  /** Deslocamento horizontal do centro da tinta em relação ao ponto de ancoragem (textAlign = center). */
  centerOffsetX: number;
}

export interface FittedText {
  fontSize: number;
  /** Onde ancorar (textAlign center / baseline alphabetic) relativo ao centro da caixa, para centralizar a tinta. */
  anchorX: number;
  anchorY: number;
  inkWidth: number;
  inkHeight: number;
}

/**
 * Ajusta o texto dentro da caixa preservando proporções: escala única (sem esticar),
 * limitada pela largura ou pela altura — a que for mais restritiva.
 */
export function fitTextToBox(m: InkMetrics, boxWidth: number, boxHeight: number): FittedText {
  const inkH = m.ascent + m.descent;
  if (m.width <= 0 || inkH <= 0 || boxWidth <= 0 || boxHeight <= 0) {
    return { fontSize: 0, anchorX: 0, anchorY: 0, inkWidth: 0, inkHeight: 0 };
  }
  const scale = Math.min(boxWidth / m.width, boxHeight / inkH);
  const fontSize = m.referenceSize * scale;
  return {
    fontSize,
    anchorX: -m.centerOffsetX * scale,
    // Baseline posicionada para que o meio da tinta caia no centro da caixa.
    anchorY: ((m.ascent - m.descent) / 2) * scale,
    inkWidth: m.width * scale,
    inkHeight: inkH * scale,
  };
}

/** Distância entre linhas de base, em múltiplos do tamanho da fonte. */
export const LINE_SPACING = 1.12;

export interface FittedBlock {
  fontSize: number;
  /** Ponto de ancoragem de cada linha (textAlign center / baseline alphabetic), relativo ao centro da caixa. */
  lines: Array<{ x: number; y: number }>;
  inkWidth: number;
  inkHeight: number;
}

/**
 * Várias linhas centralizadas, com uma única escala (todas do mesmo tamanho), ajustadas à caixa sem esticar.
 * Com uma linha só, dá o mesmo resultado que `fitTextToBox`.
 */
export function fitTextBlock(lines: InkMetrics[], boxWidth: number, boxHeight: number, spacing = LINE_SPACING): FittedBlock {
  const empty: FittedBlock = { fontSize: 0, lines: [], inkWidth: 0, inkHeight: 0 };
  const first = lines[0];
  if (!first || boxWidth <= 0 || boxHeight <= 0) return empty;
  const ref = first.referenceSize;
  const baselines = lines.map((_, i) => i * ref * spacing);
  const top = Math.min(...lines.map((m, i) => baselines[i]! - m.ascent));
  const bottom = Math.max(...lines.map((m, i) => baselines[i]! + m.descent));
  const width = Math.max(...lines.map((m) => m.width));
  const height = bottom - top;
  if (width <= 0 || height <= 0) return empty;
  const scale = Math.min(boxWidth / width, boxHeight / height);
  const mid = (top + bottom) / 2;
  return {
    fontSize: ref * scale,
    lines: lines.map((m, i) => ({ x: -m.centerOffsetX * scale, y: (baselines[i]! - mid) * scale })),
    inkWidth: width * scale,
    inkHeight: height * scale,
  };
}
