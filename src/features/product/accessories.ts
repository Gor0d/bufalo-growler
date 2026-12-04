/**
 * Acessórios da loja compatíveis com os modelos do protótipo. Dados públicos consultados em 2026-12-04
 * (nomes, compatibilidade, medidas, cores e preço de referência). Cores amostradas de fotos: aproximadas.
 * Preços servem só de referência na simulação; a loja é a fonte de verdade.
 */

export type AccessoryKind = "silicone-handle" | "silicone-base" | "lid";

export interface AccessoryColor {
  id: string;
  name: string;
  hex: string;
}

export interface AccessoryDef {
  id: string;
  kind: AccessoryKind;
  name: string;
  description: string;
  productIds: string[];
  colors: AccessoryColor[];
  /** Preço de referência (R$) na página da loja. */
  priceBrl: number;
  storePath: string;
  /** Aparece no visualizador 3D. */
  preview3d: boolean;
  dimensions?: { heightMm?: number; diameterMm?: number };
}

export const KIND_LABEL: Record<AccessoryKind, string> = {
  "silicone-handle": "Alça",
  "silicone-base": "Base de silicone",
  lid: "Tampa extra",
};

const c = (id: string, name: string, hex: string): AccessoryColor => ({ id, name, hex });

const SILICONE = {
  areia: c("areia", "Areia", "#cfc3b4"),
  branco: c("branco", "Branco", "#efeee9"),
  chocolate: c("chocolate", "Chocolate", "#56301f"),
  creme: c("creme", "Creme", "#efdcb6"),
  ceu: c("ceu", "Céu", "#a5ccea"),
  nuvem: c("nuvem", "Nuvem", "#ebb9d1"),
  petroleo: c("petroleo", "Petróleo", "#1f4e5a"),
  pitaya: c("pitaya", "Pitaya", "#c23a77"),
  preto: c("preto", "Preto", "#2b2b2e"),
  tiffany: c("tiffany", "Tiffany", "#36c6c4"),
};
const S = SILICONE;
const TERMICAS = ["buba-355", "murrah-540", "harpuri-750", "jafarabadi-1l"];

export const ACCESSORIES: AccessoryDef[] = [
  {
    id: "alca-silicone-garca",
    kind: "silicone-handle",
    name: "Alça de silicone",
    description: "Anel que abraça o gargalo e laço para carregar ou pendurar. Silicone flexível.",
    productIds: ["garca-500"],
    colors: [S.areia, S.preto, c("rosa", "Rosa", "#f08bac")],
    priceBrl: 25,
    storePath: "/alca-silicone-garrafa-garca",
    preview3d: true,
    dimensions: { diameterMm: 33 },
  },
  {
    id: "capa-buba-murrah",
    kind: "silicone-base",
    name: "Base de silicone",
    description: "Protege o fundo e evita escorregar. Logo Búfalo Growler em relevo.",
    productIds: ["buba-355", "murrah-540"],
    colors: [S.areia, S.branco, S.chocolate, S.creme, S.ceu, S.nuvem, S.petroleo, S.pitaya, S.preto, S.tiffany],
    priceBrl: 35,
    storePath: "/capa-buba-e-murrah",
    preview3d: true,
    dimensions: { heightMm: 40, diameterMm: 77 },
  },
  {
    id: "capa-harpuri",
    kind: "silicone-base",
    name: "Base de silicone",
    description: "Protege o fundo e evita escorregar. Logo Búfalo Growler em relevo.",
    productIds: ["harpuri-750"],
    colors: [S.areia, S.chocolate, S.creme, S.ceu, S.nuvem, S.petroleo, S.pitaya, S.preto, S.tiffany],
    priceBrl: 40,
    storePath: "/capa-harpuri-750ml",
    preview3d: true,
    dimensions: { heightMm: 40, diameterMm: 90 },
  },
  {
    id: "capa-jafarabadi",
    kind: "silicone-base",
    name: "Base de silicone",
    description: "Protege o fundo e evita escorregar. Logo Búfalo Growler em relevo.",
    productIds: ["jafarabadi-1l"],
    colors: [S.areia, S.chocolate, S.creme, S.ceu, S.nuvem, S.petroleo, S.pitaya, S.preto, S.tiffany],
    priceBrl: 40,
    storePath: "/capa-jafarabadi-1l",
    preview3d: true,
    dimensions: { heightMm: 40, diameterMm: 94 },
  },
  {
    id: "tampa-esporte-bico",
    kind: "lid",
    name: "Tampa Esporte com Bico",
    description: "Bico com canudo para beber sem desenroscar. Só para bebidas frias.",
    productIds: TERMICAS,
    colors: [
      c("chocolate", "Chocolate", "#56301f"),
      c("creme", "Creme", "#efdcb6"),
      c("ceu", "Céu", "#b0cae4"),
      c("magenta", "Magenta", "#602539"),
      c("mirtilo", "Mirtilo", "#4a4a8c"),
      c("nuvem", "Nuvem", "#e8c6dd"),
      S.petroleo,
      c("pistache", "Pistache", "#b5cf96"),
      S.preto,
      S.tiffany,
    ],
    priceBrl: 60,
    storePath: "/tampa-esporte-com-bico",
    preview3d: false,
  },
  {
    id: "tampa-easydrink",
    kind: "lid",
    name: "Tampa EasyDrink",
    description: "Desenrosca só o bocal de alto fluxo; alça flexível com rebites de inox. Só para bebidas frias.",
    productIds: TERMICAS,
    colors: [c("nuvem", "Nuvem", "#e8c6dd"), S.petroleo, S.preto],
    priceBrl: 50,
    storePath: "/tampa-easydrink",
    preview3d: false,
  },
  {
    id: "tampa-hotdrink",
    kind: "lid",
    name: "Tampa HotDrink",
    description: "À prova de vazamento, feita para bebidas quentes.",
    productIds: TERMICAS,
    colors: [],
    priceBrl: 50,
    storePath: "/tampa-hotdrink",
    preview3d: false,
  },
];

export function getAccessory(id: string): AccessoryDef | undefined {
  return ACCESSORIES.find((a) => a.id === id);
}

export function accessoriesFor(productId: string): AccessoryDef[] {
  return ACCESSORIES.filter((a) => a.productIds.includes(productId));
}

export interface SelectedAccessory {
  def: AccessoryDef;
  color: AccessoryColor | null;
}

/** Resolve a seleção salva, descartando o que não existe ou não serve no produto. */
export function resolveAccessories(selection: Array<{ id: string; colorId: string | null }>, productId: string): SelectedAccessory[] {
  const out: SelectedAccessory[] = [];
  for (const s of selection) {
    const def = getAccessory(s.id);
    if (!def || !def.productIds.includes(productId)) continue;
    const color = def.colors.find((col) => col.id === s.colorId) ?? def.colors[0] ?? null;
    out.push({ def, color });
  }
  return out;
}

export const formatBrl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
