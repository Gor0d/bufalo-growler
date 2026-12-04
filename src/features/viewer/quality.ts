/**
 * Perfis de qualidade do 3D. "alta" é a cena completa; "leve" é para totens de quiosque e celulares
 * antigos: menos pixels, material mais barato, texturas menores e menos polígonos — mesma gravação,
 * mesmas medidas, mesmos arquivos de produção (gerados à parte, em 300 dpi).
 */
export type QualityTier = "alta" | "leve";

export interface QualityProfile {
  tier: QualityTier;
  /** Faixa de devicePixelRatio do canvas. */
  dpr: [number, number];
  /** Largura da textura de gravação (volta inteira). */
  maskWidthPx: number;
  /** MeshPhysicalMaterial (brilho aveludado da pintura) ou MeshStandardMaterial. */
  physical: boolean;
  /** Fator sobre os segmentos radiais das peças de revolução. */
  segments: number;
  shadowResolution: number;
  envResolution: number;
}

export const QUALITY: Record<QualityTier, QualityProfile> = {
  alta: { tier: "alta", dpr: [1, 2], maskWidthPx: 2048, physical: true, segments: 1, shadowResolution: 512, envResolution: 256 },
  leve: { tier: "leve", dpr: [1, 1.5], maskWidthPx: 1024, physical: false, segments: 0.6, shadowResolution: 256, envResolution: 64 },
};

/** O que dá para saber do aparelho sem custo (injetável nos testes). */
export interface DeviceProbe {
  renderer: string | null;
  /** O navegador recusou um contexto com failIfMajorPerformanceCaveat (sem aceleração real). */
  majorPerformanceCaveat: boolean;
  maxTextureSize: number | null;
  deviceMemoryGb: number | null;
  cpuCores: number | null;
  saveData: boolean;
}

export interface QualityDecision {
  tier: QualityTier;
  reasons: string[];
  forced: boolean;
}

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;
/** GPUs antigas comuns em totens e celulares de entrada (lista conservadora). */
const OLD_GPU =
  /mali-(4\d\d|t[6-8]\d\d)|adreno \(tm\) [3-5]\d\d|powervr sgx|intel\(r\) hd graphics(?! [5-6]\d\d\b)|intel\(r\) g4\d|geforce (g|gt |gts )?\d{3}\b|radeon hd [2-7]\d{3}/i;

export function decideQuality(probe: DeviceProbe, override: string | null = null): QualityDecision {
  if (override === "alta" || override === "leve") return { tier: override, reasons: ["escolhido no endereço"], forced: true };
  const reasons: string[] = [];
  if (probe.majorPerformanceCaveat || (probe.renderer && SOFTWARE.test(probe.renderer))) reasons.push("sem aceleração gráfica");
  if (probe.renderer && OLD_GPU.test(probe.renderer)) reasons.push("placa de vídeo antiga");
  if (probe.deviceMemoryGb !== null && probe.deviceMemoryGb <= 3) reasons.push("pouca memória");
  if (probe.cpuCores !== null && probe.cpuCores <= 2) reasons.push("poucos núcleos");
  if (probe.maxTextureSize !== null && probe.maxTextureSize < 8192) reasons.push("limite de textura baixo");
  if (probe.saveData) reasons.push("economia de dados ligada");
  return { tier: reasons.length ? "leve" : "alta", reasons, forced: false };
}

/** Lê os sinais do aparelho. Só no navegador; cria e descarta dois contextos WebGL pequenos. */
export function probeDevice(): DeviceProbe {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const probe: DeviceProbe = {
    renderer: null,
    majorPerformanceCaveat: false,
    maxTextureSize: null,
    deviceMemoryGb: typeof nav.deviceMemory === "number" ? nav.deviceMemory : null,
    cpuCores: typeof nav.hardwareConcurrency === "number" ? nav.hardwareConcurrency : null,
    saveData: Boolean(nav.connection?.saveData),
  };
  try {
    const gl = document.createElement("canvas").getContext("webgl2") ?? document.createElement("canvas").getContext("webgl");
    if (gl) {
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      probe.renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
      probe.maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || null;
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      const strict = document.createElement("canvas").getContext("webgl", { failIfMajorPerformanceCaveat: true });
      probe.majorPerformanceCaveat = !strict;
      strict?.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {
    // Sem WebGL: o viewer cai na prévia 2D antes de chegar aqui.
  }
  return probe;
}

/** ?qualidade=leve|alta, lembrado na sessão (útil para configurar um totem uma vez). */
export function qualityOverride(): string | null {
  try {
    const q = new URLSearchParams(window.location.search).get("qualidade");
    if (q === "leve" || q === "alta") sessionStorage.setItem("bufalo.qualidade", q);
    else if (q === "auto") sessionStorage.removeItem("bufalo.qualidade");
    return sessionStorage.getItem("bufalo.qualidade");
  } catch {
    return null;
  }
}
