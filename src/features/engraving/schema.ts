import { z } from "zod";

export const ENGRAVING_SCHEMA_VERSION = 2 as const;

export const elementTypeSchema = z.enum(["text", "image", "icon"]);
export const engravingMaterialSchema = z.enum(["steel", "darkened"]);
export const approvalStatusSchema = z.enum(["draft", "in_review", "approved", "rejected"]);

/** Parâmetros da conversão monocromática de uma arte enviada (a imagem original nunca é alterada). */
export const artworkSettingsSchema = z.object({
  /** Limiar de luminância (0–255): abaixo dele o pixel vira gravação. */
  threshold: z.number().int().min(1).max(254),
  /** Contraste aplicado antes do limiar (−100 a 100). */
  contrast: z.number().min(-100).max(100),
  /** Inverte: o que é claro vira gravação (logos claros sobre fundo escuro). */
  invert: z.boolean(),
});

const finiteMm = z.number().finite();

/**
 * Um elemento gravado (nome/frase ou imagem). Coordenadas no plano desenvolvido da superfície (mm):
 *  - position.xMm: arco a partir do centro frontal (logotipo Búfalo), positivo para a direita; periódico na volta.
 *  - position.yMm: altura do centro da arte a partir da base.
 *  - widthMm/heightMm: caixa da arte antes da rotação; a arte é ajustada dentro dela preservando proporções.
 *  - rotation: graus, horário positivo (como CSS). −90 = texto lido de baixo para cima.
 */
export const engravingElementSchema = z.object({
  id: z.string().min(1).max(64),
  engravingType: elementTypeSchema,
  text: z.string().max(64),
  fontId: z.string().min(1),
  artworkId: z.string().min(1).max(64).nullable(),
  /** Ícone da galeria (engravingType "icon"). Opcional para aceitar configurações salvas antes dos ícones. */
  iconId: z.string().min(1).max(64).nullable().default(null),
  artwork: artworkSettingsSchema,
  widthMm: finiteMm.positive().max(250),
  heightMm: finiteMm.positive().max(250),
  position: z.object({ xMm: finiteMm, yMm: finiteMm }),
  rotation: finiteMm.min(-180).max(180),
});

/** Acessório escolhido (alça, base, tampa extra) e a cor dele. */
export const accessorySelectionSchema = z.object({
  id: z.string().min(1).max(64),
  colorId: z.string().min(1).max(64).nullable(),
});

/** Configuração de personalização — contrato entre editor, viewer, ficha técnica e persistência. */
export const engravingConfigSchema = z.object({
  schemaVersion: z.literal(ENGRAVING_SCHEMA_VERSION),
  productId: z.string().min(1),
  variantId: z.string().min(1),
  color: z.string().regex(/^#[0-9a-f]{6}$/i, "Cor deve ser hexadecimal #rrggbb"),
  /** Acabamento do laser: um só por garrafa. */
  engravingMaterial: engravingMaterialSchema,
  approvalStatus: approvalStatusSchema,
  elements: z.array(engravingElementSchema).max(8),
  /** Opcional para aceitar configurações salvas antes dos acessórios. */
  accessories: z.array(accessorySelectionSchema).max(6).default([]),
});

export type EngravingConfig = z.infer<typeof engravingConfigSchema>;
export type EngravingElement = z.infer<typeof engravingElementSchema>;
export type AccessorySelection = z.infer<typeof accessorySelectionSchema>;
export type ElementType = z.infer<typeof elementTypeSchema>;
export type ArtworkSettings = z.infer<typeof artworkSettingsSchema>;
export type EngravingMaterial = z.infer<typeof engravingMaterialSchema>;
export type ApprovalStatus = z.infer<typeof approvalStatusSchema>;

export const DEFAULT_ARTWORK_SETTINGS: ArtworkSettings = { threshold: 128, contrast: 0, invert: false };

/** Formato do Sprint 01 (um único elemento), aceito apenas para migração. */
const legacyV1Schema = z.object({
  schemaVersion: z.literal(1),
  productId: z.string().min(1),
  variantId: z.string().min(1),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  engravingType: z.enum(["none", "text", "image"]),
  text: z.string().max(64),
  fontId: z.string().min(1),
  artworkId: z.string().min(1).nullable(),
  widthMm: finiteMm.positive().max(250),
  heightMm: finiteMm.positive().max(250),
  position: z.object({ xMm: finiteMm, yMm: finiteMm }),
  rotation: finiteMm.min(-180).max(180),
  engravingMaterial: engravingMaterialSchema,
  approvalStatus: approvalStatusSchema,
});

export function migrateV1(v1: z.infer<typeof legacyV1Schema>): EngravingConfig {
  const elements: EngravingElement[] =
    v1.engravingType === "none"
      ? []
      : [
          {
            id: "el-1",
            engravingType: v1.engravingType,
            text: v1.text,
            fontId: v1.fontId,
            artworkId: v1.artworkId,
            iconId: null,
            artwork: DEFAULT_ARTWORK_SETTINGS,
            widthMm: v1.widthMm,
            heightMm: v1.heightMm,
            position: v1.position,
            rotation: v1.rotation,
          },
        ];
  return {
    schemaVersion: ENGRAVING_SCHEMA_VERSION,
    productId: v1.productId,
    variantId: v1.variantId,
    color: v1.color,
    engravingMaterial: v1.engravingMaterial,
    approvalStatus: "draft",
    elements,
    accessories: [],
  };
}

/**
 * Remove caracteres de controle e espaços repetidos; mantém letras acentuadas, números, pontuação comum
 * e quebras de linha (no máximo `maxLines` linhas). O limite de caracteres conta as quebras.
 */
export function sanitizeEngravingText(input: string, maxLength: number, maxLines = 1): string {
  const lines = input
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) =>
      l
        .replace(/[^\p{L}\p{N} .,'&!?@#+\-:/()]/gu, "")
        .replace(/\s+/g, " ")
        .trimStart(),
    );
  const cleaned = lines.slice(0, Math.max(1, maxLines)).join("\n").replace(/^\n+/, "");
  return Array.from(cleaned).slice(0, maxLength).join("");
}

/** Linhas do texto, sem as vazias. */
export function textLines(text: string): string[] {
  return text.split("\n").filter((l) => l.trim().length > 0);
}

/** Aceita a versão atual ou migra a anterior; qualquer outra coisa é descartada. */
export function parseEngravingConfig(value: unknown): EngravingConfig | null {
  const current = engravingConfigSchema.safeParse(value);
  if (current.success) return current.data;
  const legacy = legacyV1Schema.safeParse(value);
  return legacy.success ? migrateV1(legacy.data) : null;
}
