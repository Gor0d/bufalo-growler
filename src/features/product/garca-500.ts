import { arc, dedupe, smoothThrough } from "./profile";
import type { ProductDefinition, ProfilePoint } from "./types";

/**
 * Garça 500 ml — geometria procedural ESTIMADA.
 *
 * Fontes (ver docs/PRODUCT-GARCA-500.md):
 * - Altura 25,4 cm e diâmetro 7 cm: infográfico público da página do produto.
 * - Silhueta (gargalo, ombro, tampa): medida em pixels das fotos públicas de catálogo
 *   e escalada pelo diâmetro oficial. Erro estimado: ±1,5 mm no ombro, ±1 mm na tampa.
 * Não é réplica exata. Substituível por GLB profissional via `geometry.kind = "glb"`.
 */

// Silhueta do ombro medida nas fotos (r, y em mm). Passa exatamente por estes pontos.
const SHOULDER_SAMPLES: ProfilePoint[] = [
  { r: 35.0, y: 130 },
  { r: 34.75, y: 136 },
  { r: 34.1, y: 144 },
  { r: 33.1, y: 152 },
  { r: 31.8, y: 160 },
  { r: 30.1, y: 168 },
  { r: 28.3, y: 177 },
  { r: 26.1, y: 185 },
  { r: 23.7, y: 193 },
  { r: 21.2, y: 200 },
  { r: 19.7, y: 205 },
  { r: 19.15, y: 209 },
  { r: 19.1, y: 214 },
];

/** Parede do corpo: leve conicidade observada nas fotos (34,4 mm na base → 35,0 mm no topo). */
function wall(): ProfilePoint[] {
  const pts: ProfilePoint[] = [];
  for (let y = 5; y < 130; y += 5) pts.push({ r: 34.4 + (0.6 * (y - 5)) / 125, y });
  return pts;
}

const bodyProfile = dedupe([
  // Fundo levemente côncavo (ponto central mais alto), do eixo até o pé.
  { r: 0, y: 1.6 },
  { r: 10, y: 1.45 },
  { r: 20, y: 0.95 },
  { r: 26, y: 0.35 },
  // Aresta arredondada do pé (raio 5 mm).
  ...arc(29.4, 5, 5, -90, 0, 10),
  ...wall(),
  ...smoothThrough(SHOULDER_SAMPLES, 6),
  { r: 19.1, y: 215 },
]);

// Boca em aço inox: borda arredondada que o anel de vedação cobre parcialmente.
const mouthProfile = dedupe([
  { r: 19.1, y: 214.9 },
  { r: 19.2, y: 215.3 },
  { r: 19.2, y: 216.4 },
  ...arc(18.4, 216.4, 0.8, 0, 90, 4),
  { r: 17.2, y: 217.2 },
  { r: 16.6, y: 216.6 },
  { r: 16.6, y: 210 },
]);

const sealProfile = dedupe([
  { r: 19.0, y: 215.6 },
  { r: 19.55, y: 215.8 },
  { r: 19.75, y: 217.05 },
  { r: 19.55, y: 218.3 },
  { r: 19.0, y: 218.5 },
]);

const lidProfile = dedupe([
  { r: 19.0, y: 218.5 },
  { r: 22.4, y: 218.5 },
  ...arc(22.4, 219.1, 0.6, -90, 0, 4),
  { r: 23.0, y: 230 },
  ...arc(13, 243.6, 10, 0, 90, 16),
  { r: 6, y: 253.9 },
  { r: 0, y: 254.0 },
]);

/** Raio de referência da parte cilíndrica e a volta completa correspondente (≈ 218,7 mm). */
const REFERENCE_RADIUS_MM = 34.8;
const HALF_TURN_MM = Math.PI * REFERENCE_RADIUS_MM;

export const GARCA_500: ProductDefinition = {
  id: "garca-500",
  name: "Garça 500 ml",
  capacityMl: 500,
  officialDimensions: {
    heightMm: 254,
    diameterMm: 70,
    source: "Infográfico público da página do produto (loja.bufalogrowler.com.br/garrafa-garca-500ml), consultado em 2026-12-03.",
  },
  geometry: {
    kind: "procedural",
    accuracy: "estimated",
    notes: "Perfil de revolução estimado a partir de fotos; não é réplica exata.",
  },
  profiles: { body: bodyProfile, mouth: mouthProfile, seal: sealProfile, lid: lidProfile },
  variants: [
    { id: "magenta", name: "Magenta", bodyColor: "#5e2039", lidColor: "#9ec3ef", logoColor: "#9ec3ef", defaultEngravingFinish: "darkened", logoRelief: false },
    { id: "ceu", name: "Céu", bodyColor: "#aec8e6", lidColor: "#6a1f46", logoColor: "#6a1f46", defaultEngravingFinish: "steel", logoRelief: false },
    { id: "nuvem", name: "Nuvem", bodyColor: "#ebbfd2", lidColor: "#2b1813", logoColor: "#2b1813", defaultEngravingFinish: "darkened", logoRelief: true },
    { id: "creme", name: "Creme", bodyColor: "#ebdfb6", lidColor: "#2a1813", logoColor: "#2a1813", defaultEngravingFinish: "steel", logoRelief: true },
    { id: "tiffany", name: "Tiffany", bodyColor: "#00a09e", lidColor: "#dab5cf", logoColor: "#dab5cf", defaultEngravingFinish: "steel", logoRelief: true },
    { id: "chocolate", name: "Chocolate", bodyColor: "#533733", lidColor: "#f2cfe8", logoColor: "#f2cfe8", defaultEngravingFinish: "steel", logoRelief: true },
  ],
  defaultVariantId: "tiffany",
  engraving: {
    textureHeightMm: 140,
    referenceRadiusMm: REFERENCE_RADIUS_MM,
    // Volta inteira na parte cilíndrica: o ombro (>130 mm) e a aresta do pé (<5 mm) ficam fora.
    area: { xMin: -HALF_TURN_MM, xMax: HALF_TURN_MM, yMin: 8, yMax: 126 },
    wrapX: true,
    logoBox: { xMin: -23, xMax: 23, yMin: 26, yMax: 46 },
    protectedZones: [{ id: "logo", label: "Logotipo Búfalo Growler", xMin: -26, xMax: 26, yMin: 23, yMax: 49 }],
    limits: { minTextHeightMm: 5, maxTextLength: 24, minBoxMm: 5, maxElements: 4 },
  },
  defaultFontId: "britannic-bold",
};

export const PRODUCTS: Record<string, ProductDefinition> = { [GARCA_500.id]: GARCA_500 };

export function getProduct(id: string): ProductDefinition {
  const p = PRODUCTS[id];
  if (!p) throw new Error(`Produto desconhecido: ${id}`);
  return p;
}

export function getVariant(product: ProductDefinition, variantId: string) {
  return product.variants.find((v) => v.id === variantId) ?? product.variants.find((v) => v.id === product.defaultVariantId)!;
}
