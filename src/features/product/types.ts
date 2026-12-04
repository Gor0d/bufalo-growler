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
  /** Cor do logotipo original (impresso) ou do aço exposto (gravado). */
  logoColor: string;
  /** Acabamento padrão da gravação nessa cor (cores rosadas/avermelhadas tendem a escurecer). */
  defaultEngravingFinish: EngravingFinish;
  /** Logotipo em alto relevo (acabamento novo) ou apenas impresso. */
  logoRelief: boolean;
}

export interface MeshProfiles {
  /** Corpo pintado. Recebe a gravação. */
  body: ProfilePoint[];
  /** Tampa de PP. */
  lid: ProfilePoint[];
  /** Boca em aço inox exposto (rosca/borda), visível sob o anel de vedação. */
  mouth?: ProfilePoint[];
  /** Anel de vedação de silicone (ou a fresta escura entre corpo e tampa). */
  seal?: ProfilePoint[];
  /** Outras partes em inox exposto, como os anéis da base e do gargalo. */
  steel?: ProfilePoint[][];
}

/** Alça rígida da tampa (vista de frente: moldura de cantos arredondados). Medidas em mm. */
export interface LidHandleSpec {
  /** Altura da base da alça (topo da tampa). */
  baseYMm: number;
  widthMm: number;
  heightMm: number;
  /** Espessura no sentido frente-trás. */
  depthMm: number;
  /** Largura das hastes laterais e da barra superior. */
  postMm: number;
  barMm: number;
  cornerRadiusMm: number;
}

/** Marca original aplicada no corpo: script (Garça) ou búfalo com "BÚFALO GROWLER" (linha térmica). */
export type BrandMarkId = "script" | "badge";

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
  logoMark: BrandMarkId;
  /** Logotipo gravado no aço (aparece metálico) em vez de impresso. */
  logoEtched: boolean;
  /** Posição padrão do nome publicada pela loja para o modelo. */
  defaultName: "above-logo" | "left-of-logo";
  limits: {
    minTextHeightMm: number;
    maxTextLength: number;
    /** Linhas por texto (Enter quebra a linha). */
    maxTextLines: number;
    minBoxMm: number;
    maxElements: number;
  };
}

export interface ProductDefinition {
  id: string;
  name: string;
  capacityMl: number;
  /** Linha curta para listas e cabeçalhos. */
  tagline: string;
  family: "garca" | "termica";
  /** Página pública do produto (fonte das medidas). */
  storePath: string;
  /** Medidas publicadas pelo fabricante. */
  officialDimensions: { heightMm: number; diameterMm: number; source: string };
  /** Estado da geometria: procedural estimada até chegar CAD/GLB autorizado. */
  geometry:
    | { kind: "procedural"; accuracy: "estimated"; notes: string }
    | { kind: "glb"; url: string; meshNames: Record<"body" | "lid" | "seal" | "mouth", string> };
  profiles: MeshProfiles;
  lidHandle?: LidHandleSpec;
  /** Gargalo exposto (onde acessórios de anel encaixam). */
  neck?: { yMm: number; radiusMm: number };
  variants: ProductVariant[];
  defaultVariantId: string;
  engraving: EngravingSpec;
  defaultFontId: string;
}
