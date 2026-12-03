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
