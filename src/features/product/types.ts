/** Ponto de perfil de revolução, em milímetros: r = raio, y = altura a partir da base. */
export interface ProfilePoint {
  r: number;
  y: number;
}

/** Retângulo no plano desenvolvido da superfície (mm). x = arco a partir do centro frontal, y = altura. */
export interface SurfaceRect {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export type EngravingFinish = "steel" | "darkened";

export interface ProductVariant {
  id: string;
  name: string;
  /** Cor da pintura eletrostática (sRGB). Amostrada de fotos públicas — não é referência Pantone/RAL. */
  bodyColor: string;
  /** Cor da tampa de PP. */
  lidColor: string;
  /** Cor de impressão do logotipo original. */
  logoColor: string;
  /** Acabamento padrão da gravação nessa cor (cores rosadas/avermelhadas tendem a escurecer). */
  defaultEngravingFinish: EngravingFinish;
  /** Logotipo em alto relevo (acabamento novo) ou apenas impresso. */
  logoRelief: boolean;
}

export interface MeshProfiles {
  /** Corpo pintado: base, parede, ombro e gargalo. Recebe a gravação. */
  body: ProfilePoint[];
  /** Boca em aço inox exposto (rosca/borda), visível sob o anel de vedação. */
  mouth: ProfilePoint[];
  /** Anel de vedação de silicone. */
  seal: ProfilePoint[];
  /** Tampa enroscável de PP. */
  lid: ProfilePoint[];
}

export interface EngravingSpec {
  /** Altura (mm) coberta pela textura de gravação, a partir da base. Acima disso a máscara é vazia. */
  textureHeightMm: number;
  /** Raio de referência para conversão arco(mm) ↔ ângulo. */
  referenceRadiusMm: number;
  /** Área útil gravável no plano desenvolvido. */
  area: SurfaceRect;
  /** A área dá a volta inteira: x é periódico (a arte pode cruzar a costura traseira). */
  wrapX: boolean;
  /** Áreas protegidas (logotipo original + margem). Nenhuma arte pode tocá-las. */
  protectedZones: Array<SurfaceRect & { id: string; label: string }>;
  /** Caixa do logotipo original (sem margem), usada para desenhá-lo. */
  logoBox: SurfaceRect;
  limits: {
    minTextHeightMm: number;
    maxTextLength: number;
    minBoxMm: number;
    maxElements: number;
  };
}

export interface ProductDefinition {
  id: string;
  name: string;
  capacityMl: number;
  /** Medidas publicadas pelo fabricante. */
  officialDimensions: { heightMm: number; diameterMm: number; source: string };
  /** Estado da geometria: procedural estimada até chegar CAD/GLB autorizado. */
  geometry:
    | { kind: "procedural"; accuracy: "estimated"; notes: string }
    | { kind: "glb"; url: string; meshNames: Record<"body" | "lid" | "seal" | "mouth", string> };
  profiles: MeshProfiles;
  variants: ProductVariant[];
  defaultVariantId: string;
  engraving: EngravingSpec;
  defaultFontId: string;
}
