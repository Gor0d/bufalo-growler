import type { EngravingMaterial } from "./schema";

/**
 * Aparência da superfície gravada (sem dependência de three, para não puxar o motor 3D no carregamento inicial).
 * "steel": pintura removida, aço exposto. "darkened": aço oxidado/queimado pelo laser.
 */
export const ENGRAVING_FINISHES: Record<EngravingMaterial, { color: string; roughness: number; metalness: number; label: string }> = {
  steel: { color: "#dfe1e3", roughness: 0.24, metalness: 1, label: "Aço exposto" },
  darkened: { color: "#3a302c", roughness: 0.62, metalness: 0.35, label: "Escurecido" },
};
