import { arc, dedupe } from "./profile";
import type { ProductDefinition, ProductVariant, ProfilePoint } from "./types";

/**
 * Linha térmica com tampa de alça (Buba, Murrah, Harpuri, Jafarabadi) — geometria procedural ESTIMADA.
 *
 * Fontes (ver docs/PRODUCT-TERMICAS.md):
 * - Altura e diâmetro: infográficos públicos das páginas dos produtos (consultados em 2026-12-04).
 * - Proporções das partes (anéis de inox, ombro, tampa, alça): medidas em pixels nas fotos de catálogo.
 *   A perspectiva das fotos não fecha altura × diâmetro (até 8%), então a altura é escalada pela altura
 *   oficial e os raios pelo diâmetro oficial. Erro estimado: ±2 mm nas alturas das partes.
 * Não é réplica exata.
 */

interface TermicaSpec {
  id: string;
  name: string;
  capacityMl: number;
  tagline: string;
  storePath: string;
  heightMm: number;
  diameterMm: number;
  /** Anel de inox exposto na base. */
  baseBandMm: number;
  /** Fim da parede reta pintada. */
  wallTopMm: number;
  /** Ombro arredondado até o anel do gargalo (Harpuri, Jafarabadi). Sem ombro, o anel tem o diâmetro do corpo. */
  shoulder?: { topMm: number; neckRadiusMm: number };
  /** Altura do anel de inox do gargalo. */
  neckBandMm: number;
  variantIds: string[];
}

const LID_RADIUS_MM = 37.7;
const LID_HEIGHT_MM = 13;
const LID_DOME_MM = 4.5;
const STEEL = "#c8cbce";

/** Cores amostradas das fotos de catálogo (medianas de pixels; não são Pantone/RAL). Tampa da mesma cor do corpo. */
const COLORS: Record<string, Omit<ProductVariant, "lidColor" | "logoColor" | "logoRelief">> = {
  magenta: { id: "magenta", name: "Magenta", bodyColor: "#602539", defaultEngravingFinish: "darkened" },
  ceu: { id: "ceu", name: "Céu", bodyColor: "#b0cae4", defaultEngravingFinish: "steel" },
  chocolate: { id: "chocolate", name: "Chocolate", bodyColor: "#4e2a1e", defaultEngravingFinish: "steel" },
  creme: { id: "creme", name: "Creme", bodyColor: "#eed9b2", defaultEngravingFinish: "steel" },
  nuvem: { id: "nuvem", name: "Nuvem", bodyColor: "#e8c6dd", defaultEngravingFinish: "darkened" },
  tiffany: { id: "tiffany", name: "Tiffany", bodyColor: "#36c6c4", defaultEngravingFinish: "steel" },
  preto: { id: "preto", name: "Preto", bodyColor: "#222224", defaultEngravingFinish: "steel" },
};

function variant(id: string): ProductVariant {
  const c = COLORS[id];
  if (!c) throw new Error(`Cor desconhecida: ${id}`);
  return { ...c, lidColor: c.bodyColor, logoColor: STEEL, logoRelief: false };
}

/** Perfis (mm) da garrafa: inox da base, corpo pintado, anel do gargalo, fresta e tampa. */
export function termicaProfiles(s: TermicaSpec) {
  const R = s.diameterMm / 2;
  const hb = s.baseBandMm;
  const neckR = s.shoulder?.neckRadiusMm ?? R;
  const bandStart = s.shoulder?.topMm ?? s.wallTopMm;
  const bandTop = bandStart + s.neckBandMm;
  const lidBottom = bandTop + 0.6;
  const lidTop = lidBottom + LID_HEIGHT_MM;

  const baseBand: ProfilePoint[] = dedupe([
    { r: 0, y: 1.4 },
    { r: R * 0.5, y: 1.1 },
    { r: R - 7, y: 0.3 },
    ...arc(R - 6, 6, 6, -90, 0, 10),
    { r: R, y: hb - 0.4 },
    { r: R - 0.35, y: hb },
  ]);

  const body: ProfilePoint[] = [{ r: R - 0.35, y: hb }, { r: R, y: hb + 0.5 }];
  if (s.shoulder) {
    body.push({ r: R, y: s.wallTopMm });
    // Ombro: quarto de elipse da parede até o anel (tangente vertical embaixo, horizontal em cima).
    const rise = s.shoulder.topMm - s.wallTopMm;
    for (let i = 1; i <= 14; i++) {
      const t = (i / 14) * (Math.PI / 2);
      body.push({ r: neckR + (R - neckR) * Math.cos(t), y: s.wallTopMm + rise * Math.sin(t) });
    }
    body.push({ r: neckR - 0.35, y: bandStart });
  } else {
    body.push({ r: R, y: bandStart - 0.5 }, { r: R - 0.35, y: bandStart });
  }

  const neckBand: ProfilePoint[] = dedupe([
    { r: neckR - 0.35, y: bandStart },
    { r: neckR, y: bandStart + 0.5 },
    { r: neckR, y: bandTop - 0.6 },
    ...arc(neckR - 0.6, bandTop - 0.6, 0.6, 0, 90, 3),
    { r: neckR - 3, y: bandTop },
  ]);

  const seal: ProfilePoint[] = [
    { r: LID_RADIUS_MM - 1.2, y: bandTop - 0.05 },
    { r: LID_RADIUS_MM - 1.2, y: lidBottom + 0.8 },
  ];

  const lid: ProfilePoint[] = dedupe([
    { r: LID_RADIUS_MM - 2.2, y: lidBottom },
    ...arc(LID_RADIUS_MM - 1.2, lidBottom + 1.2, 1.2, -90, 0, 4),
    { r: LID_RADIUS_MM, y: lidTop - 4 },
    ...arc(LID_RADIUS_MM - 4, lidTop - 4, 4, 0, 90, 8),
    { r: LID_RADIUS_MM * 0.55, y: lidTop + LID_DOME_MM * 0.75 },
    { r: 0, y: lidTop + LID_DOME_MM },
  ]);

  return { R, neckR, bandStart, bandTop, lidTop, profiles: { body: dedupe(body), lid, seal, steel: [baseBand, neckBand] } };
}

export function createTermica(s: TermicaSpec): ProductDefinition {
  const { R, lidTop, profiles } = termicaProfiles(s);
  const hb = s.baseBandMm;
  const halfTurn = Math.PI * R;
  const areaTop = s.shoulder ? s.wallTopMm - 1 : s.wallTopMm - 3;
  const handleBase = lidTop + LID_DOME_MM * 0.4;
  return {
    id: s.id,
    name: s.name,
    capacityMl: s.capacityMl,
    tagline: s.tagline,
    family: "termica",
    storePath: s.storePath,
    officialDimensions: {
      heightMm: s.heightMm,
      diameterMm: s.diameterMm,
      source: `Infográfico público da página do produto (loja.bufalogrowler.com.br${s.storePath}), consultado em 2026-12-04.`,
    },
    geometry: { kind: "procedural", accuracy: "estimated", notes: "Perfil de revolução estimado a partir de fotos; não é réplica exata." },
    profiles,
    lidHandle: {
      baseYMm: handleBase,
      widthMm: LID_RADIUS_MM * 2 * 0.88,
      heightMm: s.heightMm - handleBase,
      depthMm: 11,
      postMm: 11,
      barMm: 8,
      cornerRadiusMm: 13,
    },
    variants: s.variantIds.map(variant),
    defaultVariantId: s.variantIds.includes("tiffany") ? "tiffany" : s.variantIds[0]!,
    engraving: {
      textureHeightMm: s.wallTopMm,
      referenceRadiusMm: R,
      area: { xMin: -halfTurn, xMax: halfTurn, yMin: hb + 3, yMax: areaTop },
      wrapX: true,
      // Marca gravada no aço, na frente, logo acima do anel da base (fotos de catálogo: ≈ 40 × 31 mm).
      logoBox: { xMin: -20, xMax: 20, yMin: hb + 7, yMax: hb + 38 },
      protectedZones: [{ id: "logo", label: "Logotipo Búfalo Growler", xMin: -23, xMax: 23, yMin: hb + 4, yMax: hb + 41 }],
      logoMark: "badge",
      logoEtched: true,
      defaultName: "left-of-logo",
      limits: { minTextHeightMm: 5, maxTextLength: 40, maxTextLines: 3, minBoxMm: 5, maxElements: 4 },
    },
    defaultFontId: "britannic-bold",
  };
}

export const BUBA_355 = createTermica({
  id: "buba-355",
  name: "Buba 355 ml",
  capacityMl: 355,
  tagline: "Compacta, tampa com alça",
  storePath: "/garrafa-buba-355ml-",
  heightMm: 187,
  diameterMm: 75,
  baseBandMm: 16,
  wallTopMm: 126.8,
  neckBandMm: 12.9,
  variantIds: ["magenta", "ceu", "creme", "nuvem", "tiffany", "preto"],
});

export const MURRAH_540 = createTermica({
  id: "murrah-540",
  name: "Murrah 540 ml",
  capacityMl: 540,
  tagline: "Alta e reta, tampa com alça",
  storePath: "/garrafa-murrah-540ml",
  heightMm: 257,
  diameterMm: 75,
  baseBandMm: 18,
  wallTopMm: 192,
  neckBandMm: 11.5,
  variantIds: ["magenta", "ceu", "chocolate", "creme", "nuvem", "tiffany", "preto"],
});

export const HARPURI_750 = createTermica({
  id: "harpuri-750",
  name: "Harpuri 750 ml",
  capacityMl: 750,
  tagline: "Boca larga com ombro, tampa com alça",
  storePath: "/garrafa-harpuri-750ml-",
  heightMm: 260,
  diameterMm: 87,
  baseBandMm: 18,
  wallTopMm: 186,
  shoulder: { topMm: 200, neckRadiusMm: 37.9 },
  neckBandMm: 12.3,
  variantIds: ["magenta", "ceu", "chocolate", "creme", "nuvem", "tiffany", "preto"],
});

export const JAFARABADI_1L = createTermica({
  id: "jafarabadi-1l",
  name: "Jafarabadi 1 L",
  capacityMl: 1000,
  tagline: "A maior da linha, tampa com alça",
  storePath: "/garrafa-jafarabadi-1l-",
  heightMm: 275,
  diameterMm: 93,
  baseBandMm: 19,
  wallTopMm: 194,
  shoulder: { topMm: 207, neckRadiusMm: 37.9 },
  neckBandMm: 17,
  variantIds: ["magenta", "ceu", "chocolate", "creme", "nuvem", "tiffany", "preto"],
});
