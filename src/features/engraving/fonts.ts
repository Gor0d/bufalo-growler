export interface EngravingFont {
  id: string;
  label: string;
  /** Família principal (nome exato do @font-face). */
  family: string;
  /** Fallback usado quando a família principal não está disponível (fonte licenciada não embarcada). */
  fallbackFamily?: string;
  weight: number;
  /** Altura mínima recomendada (mm) para traços finos não sumirem na gravação. */
  minHeightMm: number;
  licensed: boolean;
  note?: string;
}

/**
 * Fontes aprovadas (PROVISÓRIO — confirmar lista com a Búfalo Growler).
 * Britannic Bold é a fonte padrão citada na página do produto. É licenciada (Monotype)
 * e não é embarcada no projeto: se não estiver instalada no dispositivo, a prévia usa
 * Archivo Black (OFL) como aproximação e a interface informa isso.
 */
export const ENGRAVING_FONTS: EngravingFont[] = [
  {
    id: "britannic-bold",
    label: "Britannic Bold",
    family: "Britannic Bold",
    fallbackFamily: "Archivo Black",
    weight: 400,
    minHeightMm: 5,
    licensed: true,
    note: "Fonte padrão da Búfalo. Licenciada: prévia aproximada quando não instalada.",
  },
  { id: "montserrat", label: "Montserrat", family: "Montserrat", weight: 700, minHeightMm: 5, licensed: false },
  { id: "bebas-neue", label: "Bebas Neue", family: "Bebas Neue", weight: 400, minHeightMm: 6, licensed: false },
  {
    id: "great-vibes",
    label: "Great Vibes",
    family: "Great Vibes",
    weight: 400,
    minHeightMm: 9,
    licensed: false,
    note: "Cursiva de traço fino: use letras maiores.",
  },
];

export function getFont(id: string): EngravingFont | undefined {
  return ENGRAVING_FONTS.find((f) => f.id === id);
}

export function cssFontStack(font: EngravingFont, useFallback: boolean): string {
  const primary = useFallback && font.fallbackFamily ? font.fallbackFamily : font.family;
  return `"${primary}", sans-serif`;
}
