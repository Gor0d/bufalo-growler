import { z } from "zod";

export const ENGRAVING_SCHEMA_VERSION = 1 as const;

export const engravingTypeSchema = z.enum(["none", "text", "image"]);
export const engravingMaterialSchema = z.enum(["steel", "darkened"]);
export const approvalStatusSchema = z.enum(["draft", "in_review", "approved", "rejected"]);

/**
 * Configuração de personalização — contrato entre editor, viewer, ficha técnica e persistência.
 * Coordenadas no plano desenvolvido da superfície (mm):
 *  - position.xMm: arco a partir do centro frontal (logotipo), positivo para a direita.
 *  - position.yMm: altura do centro da arte a partir da base.
 *  - widthMm/heightMm: caixa da arte antes da rotação.
 *  - rotation: graus, horário positivo (como CSS). -90 = texto lido de baixo para cima.
 */
export const engravingConfigSchema = z.object({
  schemaVersion: z.literal(ENGRAVING_SCHEMA_VERSION),
  productId: z.string().min(1),
  variantId: z.string().min(1),
  color: z.string().regex(/^#[0-9a-f]{6}$/i, "Cor deve ser hexadecimal #rrggbb"),
  engravingType: engravingTypeSchema,
  text: z.string().max(64),
  fontId: z.string().min(1),
  artworkId: z.string().min(1).nullable(),
  widthMm: z.number().finite().positive().max(250),
  heightMm: z.number().finite().positive().max(250),
  position: z.object({ xMm: z.number().finite(), yMm: z.number().finite() }),
  rotation: z.number().finite().min(-180).max(180),
  engravingMaterial: engravingMaterialSchema,
  approvalStatus: approvalStatusSchema,
});

export type EngravingConfig = z.infer<typeof engravingConfigSchema>;
export type EngravingType = z.infer<typeof engravingTypeSchema>;
export type EngravingMaterial = z.infer<typeof engravingMaterialSchema>;
export type ApprovalStatus = z.infer<typeof approvalStatusSchema>;

/** Remove caracteres de controle e espaços repetidos; mantém letras acentuadas, números e pontuação comum. */
export function sanitizeEngravingText(input: string, maxLength: number): string {
  const cleaned = input
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} .,'&!?@#+\-:/()]/gu, "")
    .replace(/\s+/g, " ")
    .trimStart();
  return Array.from(cleaned).slice(0, maxLength).join("");
}

export function parseEngravingConfig(value: unknown): EngravingConfig | null {
  const result = engravingConfigSchema.safeParse(value);
  return result.success ? result.data : null;
}
