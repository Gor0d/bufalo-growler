/** Converte arco (mm) em graus ao redor da garrafa, com 0° no logotipo Búfalo. */
export function arcToDegrees(xMm: number, circumferenceMm: number): number {
  return Math.round((xMm / circumferenceMm) * 360);
}

export function degreesToArc(deg: number, circumferenceMm: number): number {
  return (deg / 360) * circumferenceMm;
}

/** Nome do lado da garrafa para um ângulo (0° = frente, onde fica o logotipo). */
export function sideLabel(deg: number): string {
  const a = Math.abs(deg);
  if (a <= 30) return "frente";
  if (a >= 150) return "costas";
  return deg > 0 ? "lateral direita" : "lateral esquerda";
}
