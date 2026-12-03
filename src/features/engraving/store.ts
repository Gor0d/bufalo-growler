"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { GARCA_500, getVariant } from "@/features/product/garca-500";
import { createDefaultConfig, defaultPlacement } from "./defaults";
import { parseEngravingConfig, sanitizeEngravingText, type EngravingConfig, type EngravingMaterial, type EngravingType } from "./schema";
import { clampIntoArea } from "./validate";

const product = GARCA_500;

export interface EngravingState {
  config: EngravingConfig;
  setVariant: (variantId: string) => void;
  setEngravingType: (type: EngravingType) => void;
  setText: (text: string) => void;
  setFont: (fontId: string) => void;
  setMaterial: (material: EngravingMaterial) => void;
  setSize: (size: { widthMm?: number; heightMm?: number }) => void;
  setPosition: (pos: { xMm?: number; yMm?: number }) => void;
  setRotation: (deg: number) => void;
  resetPlacement: () => void;
  reset: () => void;
}

/** Qualquer edição invalida uma aprovação anterior. */
function edit(config: EngravingConfig, patch: Partial<EngravingConfig>): EngravingConfig {
  return { ...config, ...patch, approvalStatus: "draft" };
}

export const STORAGE_KEY = "bufalo.engraving.garca-500";

export const useEngravingStore = create<EngravingState>()(
  persist(
    (set) => ({
      config: createDefaultConfig(product),
      setVariant: (variantId) =>
        set(({ config }) => {
          const v = getVariant(product, variantId);
          return { config: edit(config, { variantId: v.id, color: v.bodyColor, engravingMaterial: v.defaultEngravingFinish }) };
        }),
      setEngravingType: (engravingType) => set(({ config }) => ({ config: edit(config, { engravingType }) })),
      setText: (text) => set(({ config }) => ({ config: edit(config, { text: sanitizeEngravingText(text, product.engraving.limits.maxTextLength) }) })),
      setFont: (fontId) => set(({ config }) => ({ config: edit(config, { fontId }) })),
      setMaterial: (engravingMaterial) => set(({ config }) => ({ config: edit(config, { engravingMaterial }) })),
      setSize: (size) => set(({ config }) => ({ config: edit(config, size) })),
      setPosition: (pos) =>
        set(({ config }) => {
          const next = edit(config, { position: { ...config.position, ...pos } });
          return { config: { ...next, position: clampIntoArea(next, product) } };
        }),
      setRotation: (rotation) =>
        set(({ config }) => {
          const next = edit(config, { rotation: Math.max(-180, Math.min(180, rotation)) });
          return { config: { ...next, position: clampIntoArea(next, product) } };
        }),
      resetPlacement: () => set(({ config }) => ({ config: edit(config, defaultPlacement(product)) })),
      reset: () => set({ config: createDefaultConfig(product) }),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ config: s.config }),
      // Reidratação manual após o mount (useHydrateEngraving) evita divergência SSR × cliente.
      skipHydration: true,
      // Dados vindos do navegador não são confiáveis: só aceitamos o que passa no schema.
      merge: (persisted, current) => {
        const parsed = parseEngravingConfig((persisted as { config?: unknown } | undefined)?.config);
        return parsed && parsed.productId === product.id ? { ...current, config: parsed } : current;
      },
    },
  ),
);
