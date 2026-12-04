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
  category: FontCategoryId;
  note?: string;
}

export const FONT_CATEGORIES = [
  { id: "modernas", label: "Modernas" },
  { id: "cursivas", label: "Cursivas" },
  { id: "manuscritas", label: "Manuscritas" },
  { id: "classicas", label: "Clássicas" },
] as const;
export type FontCategoryId = (typeof FONT_CATEGORIES)[number]["id"];

const free = (id: string, label: string, weight: number, minHeightMm: number, category: FontCategoryId, note?: string): EngravingFont => ({
  id,
  label,
  family: label,
  weight,
  minHeightMm,
  licensed: false,
  category,
  ...(note ? { note } : {}),
});

/**
 * Fontes aprovadas (PROVISÓRIO — confirmar lista com a Búfalo Growler). Todas, exceto a Britannic, são OFL
 * (Google Fonts via Fontsource), embarcadas só no subconjunto latino e baixadas quando aparecem na tela.
 * Altura mínima: estimativa para traços finos não sumirem no laser; confirmar com a produção.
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
    category: "modernas",
    note: "Fonte padrão da Búfalo. Licenciada: prévia aproximada quando não instalada.",
  },
  free("montserrat", "Montserrat", 700, 5, "modernas"),
  free("bebas-neue", "Bebas Neue", 400, 6, "modernas"),
  free("oswald", "Oswald", 600, 5, "modernas"),
  free("anton", "Anton", 400, 5, "modernas"),
  free("righteous", "Righteous", 400, 5, "modernas"),
  free("fredoka", "Fredoka", 600, 5, "modernas"),
  free("great-vibes", "Great Vibes", 400, 9, "cursivas", "Cursiva de traço fino: use letras maiores."),
  free("pacifico", "Pacifico", 400, 6, "cursivas"),
  free("dancing-script", "Dancing Script", 700, 7, "cursivas"),
  free("satisfy", "Satisfy", 400, 8, "cursivas"),
  free("sacramento", "Sacramento", 400, 10, "cursivas", "Traço muito fino: use letras grandes."),
  free("lobster", "Lobster", 400, 6, "cursivas"),
  free("caveat", "Caveat", 700, 7, "manuscritas"),
  free("permanent-marker", "Permanent Marker", 400, 6, "manuscritas"),
  free("amatic-sc", "Amatic SC", 700, 8, "manuscritas", "Traço fino: use letras maiores."),
  free("playfair-display", "Playfair Display", 700, 6, "classicas"),
  free("cinzel", "Cinzel", 700, 6, "classicas"),
  free("abril-fatface", "Abril Fatface", 400, 6, "classicas"),
  free("courier-prime", "Courier Prime", 700, 6, "classicas"),
];

export function getFont(id: string): EngravingFont | undefined {
  return ENGRAVING_FONTS.find((f) => f.id === id);
}

export function cssFontStack(font: EngravingFont, useFallback: boolean): string {
  const primary = useFallback && font.fallbackFamily ? font.fallbackFamily : font.family;
  return `"${primary}", sans-serif`;
}
