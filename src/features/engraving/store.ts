"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { accessoriesFor, getAccessory } from "@/features/product/accessories";
import { DEFAULT_PRODUCT_ID, findProduct, getProduct, getVariant } from "@/features/product/catalog";
import type { ProductDefinition } from "@/features/product/types";
import {
  createDefaultConfig,
  createIconElement,
  createImageElement,
  createTextElement,
  defaultIconPlacement,
  defaultImagePlacement,
  defaultTextPlacement,
} from "./defaults";
import { getIcon } from "./icons";
import { parseEngravingConfig, sanitizeEngravingText, textLines, type EngravingConfig, type EngravingElement, type EngravingMaterial } from "./schema";
import { boundsOf, boxCorners, boxOverlapsRectPeriodic } from "./geometry";
import { artBox, clampIntoArea, surfacePeriod } from "./validate";

const HISTORY_LIMIT = 60;
/** Edições do mesmo tipo dentro desta janela viram um passo só no desfazer (ex.: arrastar um slider). */
const COALESCE_MS = 700;

export type ElementPatch = Partial<Pick<EngravingElement, "text" | "fontId" | "iconId" | "widthMm" | "heightMm" | "rotation" | "artwork">> & {
  position?: Partial<EngravingElement["position"]>;
};

export interface EngravingState {
  config: EngravingConfig;
  selectedId: string | null;
  past: EngravingConfig[];
  future: EngravingConfig[];
  /** Chave e momento da última edição, para agrupar no histórico. */
  lastEdit: { key: string; at: number } | null;
  /** Gesto contínuo (arraste na garrafa): tudo vira uma única entrada no histórico, sem depender de tempo. */
  gesture: boolean;

  select: (id: string | null) => void;
  /** Troca o modelo: começa a configuração padrão dele, levando o nome digitado e a cor (se existir no modelo). */
  loadProduct: (productId: string) => void;
  /** Liga/desliga um acessório (um por tipo) ou troca a cor dele. */
  setAccessory: (id: string, on: boolean, colorId?: string | null) => void;
  setVariant: (variantId: string) => void;
  setMaterial: (material: EngravingMaterial) => void;
  addText: () => string | null;
  addImage: (artwork: { id: string; aspect: number; invert?: boolean }) => string | null;
  addIcon: (iconId: string) => string | null;
  updateElement: (id: string, patch: ElementPatch) => void;
  /** Mantém proporção de imagens: muda a largura e recalcula a altura. */
  resizeImage: (id: string, widthMm: number) => void;
  removeElement: (id: string) => void;
  resetPlacement: (id: string) => void;
  /** Cliente aprovou a arte como está (qualquer edição posterior volta para rascunho). */
  approve: () => void;
  beginGesture: () => void;
  endGesture: () => void;
  undo: () => void;
  redo: () => void;
  reset: () => void;
}

export const STORAGE_KEY = "bufalo.engraving";

function productOf(config: EngravingConfig): ProductDefinition {
  return findProduct(config.productId) ?? getProduct(DEFAULT_PRODUCT_ID);
}

/**
 * Quando a caixa cresce sozinha (nova linha), afasta-a das zonas protegidas que ela não tocava antes,
 * para o lado em que já estava (ex.: nome à esquerda do logo cresce para a esquerda).
 */
function awayFromProtected(before: EngravingElement, next: EngravingElement, product: ProductDefinition): EngravingElement["position"] {
  const period = surfacePeriod(product);
  let position = next.position;
  for (const zone of product.engraving.protectedZones) {
    const box = artBox({ ...next, position });
    if (boxOverlapsRectPeriodic(artBox(before), zone, period) || !boxOverlapsRectPeriodic(box, zone, period)) continue;
    const b = boundsOf(boxCorners(box));
    const left = before.position.xMm < (zone.xMin + zone.xMax) / 2;
    const dx = left ? zone.xMin - 0.5 - b.xMax : zone.xMax + 0.5 - b.xMin;
    position = { ...position, xMm: Math.round((position.xMm + dx) * 10) / 10 };
  }
  return position;
}

function applyPatch(el: EngravingElement, patch: ElementPatch, product: ProductDefinition): EngravingElement {
  const next: EngravingElement = {
    ...el,
    ...patch,
    position: { ...el.position, ...patch.position },
    artwork: { ...el.artwork, ...patch.artwork },
  };
  if (patch.text !== undefined) {
    next.text = sanitizeEngravingText(patch.text, product.engraving.limits.maxTextLength, product.engraving.limits.maxTextLines);
    // Nova linha: a caixa cresce na mesma proporção para as letras não encolherem (e encolhe ao apagar a linha).
    const before = Math.max(1, textLines(el.text).length);
    const after = Math.max(1, textLines(next.text).length);
    if (patch.heightMm === undefined && after !== before) {
      next.heightMm = Math.round(Math.min(60, (el.heightMm * after) / before) * 10) / 10;
      next.position = awayFromProtected(el, next, product);
    }
  }
  if (patch.iconId !== undefined && !getIcon(patch.iconId)) next.iconId = el.iconId;
  if (patch.rotation !== undefined) next.rotation = Math.max(-180, Math.min(180, patch.rotation));
  return { ...next, position: clampIntoArea(next, product) };
}

export const useEngravingStore = create<EngravingState>()(
  persist(
    (set, get) => {
      /** Aplica uma edição registrando histórico; qualquer edição volta a aprovação para rascunho. */
      const commit = (next: EngravingConfig, key: string, extra: Partial<EngravingState> = {}) => {
        const { config, past, lastEdit, gesture } = get();
        const now = Date.now();
        const coalesce = lastEdit && lastEdit.key === key && (gesture || now - lastEdit.at < COALESCE_MS);
        set({
          config: { ...next, approvalStatus: "draft" },
          past: coalesce ? past : [...past, config].slice(-HISTORY_LIMIT),
          future: [],
          lastEdit: { key, at: now },
          ...extra,
        });
      };
      const product = () => productOf(get().config);
      const mapElement = (id: string, fn: (el: EngravingElement) => EngravingElement) => {
        const { config } = get();
        return { ...config, elements: config.elements.map((e) => (e.id === id ? fn(e) : e)) };
      };
      const canAdd = () => get().config.elements.length < product().engraving.limits.maxElements;

      return {
        config: createDefaultConfig(getProduct(DEFAULT_PRODUCT_ID)),
        selectedId: "el-name",
        past: [],
        future: [],
        lastEdit: null,
        gesture: false,

        approve: () => set((s) => ({ config: { ...s.config, approvalStatus: "approved" }, lastEdit: null })),
        beginGesture: () => set({ gesture: true, lastEdit: null }),
        endGesture: () => set({ gesture: false, lastEdit: null }),
        select: (selectedId) => set({ selectedId, lastEdit: null }),
        loadProduct: (productId) => {
          const next = findProduct(productId);
          const { config } = get();
          if (!next || config.productId === next.id) return;
          const base = createDefaultConfig(next, next.variants.some((v) => v.id === config.variantId) ? config.variantId : undefined);
          const name = config.elements.find((e) => e.engravingType === "text" && e.text.trim())?.text;
          const elements = base.elements.map((e, i) => (i === 0 && name ? { ...e, text: name } : e));
          const keep = new Set(accessoriesFor(next.id).map((a) => a.id));
          set({
            config: { ...base, elements, accessories: config.accessories.filter((a) => keep.has(a.id)) },
            selectedId: elements[0]?.id ?? null,
            past: [],
            future: [],
            lastEdit: null,
          });
        },
        setAccessory: (id, on, colorId) => {
          const def = getAccessory(id);
          const { config } = get();
          if (!def || !def.productIds.includes(config.productId)) return;
          // Um acessório por tipo: escolher outra tampa troca a anterior.
          const others = config.accessories.filter((a) => a.id !== id && getAccessory(a.id)?.kind !== def.kind);
          const current = config.accessories.find((a) => a.id === id);
          const color = colorId !== undefined ? colorId : (current?.colorId ?? def.colors[0]?.id ?? null);
          commit({ ...config, accessories: on ? [...others, { id, colorId: color }] : config.accessories.filter((a) => a.id !== id) }, `accessory:${id}`);
        },
        setVariant: (variantId) => {
          const v = getVariant(product(), variantId);
          commit({ ...get().config, variantId: v.id, color: v.bodyColor, engravingMaterial: v.defaultEngravingFinish }, "variant");
        },
        setMaterial: (engravingMaterial) => commit({ ...get().config, engravingMaterial }, "material"),
        addText: () => {
          if (!canAdd()) return null;
          const el = createTextElement(product(), get().config.elements);
          commit({ ...get().config, elements: [...get().config.elements, el] }, `add:${el.id}`, { selectedId: el.id });
          return el.id;
        },
        addImage: (artwork) => {
          if (!canAdd()) return null;
          const el = createImageElement(product(), artwork, get().config.elements);
          commit({ ...get().config, elements: [...get().config.elements, el] }, `add:${el.id}`, { selectedId: el.id });
          return el.id;
        },
        addIcon: (iconId) => {
          if (!canAdd() || !getIcon(iconId)) return null;
          const el = createIconElement(product(), iconId, get().config.elements);
          commit({ ...get().config, elements: [...get().config.elements, el] }, `add:${el.id}`, { selectedId: el.id });
          return el.id;
        },
        updateElement: (id, patch) => {
          const key = `${id}:${Object.keys(patch).sort().join(",")}`;
          commit(mapElement(id, (el) => applyPatch(el, patch, product())), key);
        },
        resizeImage: (id, widthMm) => {
          const el = get().config.elements.find((e) => e.id === id);
          if (!el) return;
          const aspect = el.heightMm / el.widthMm;
          commit(mapElement(id, (e) => applyPatch(e, { widthMm, heightMm: Math.round(widthMm * aspect * 10) / 10 }, product())), `${id}:size`);
        },
        removeElement: (id) => {
          const { config, selectedId } = get();
          const elements = config.elements.filter((e) => e.id !== id);
          commit({ ...config, elements }, `remove:${id}`, { selectedId: selectedId === id ? (elements[0]?.id ?? null) : selectedId });
        },
        resetPlacement: (id) => {
          const el = get().config.elements.find((e) => e.id === id);
          if (!el) return;
          const placement =
            el.engravingType === "text"
              ? defaultTextPlacement(product())
              : el.engravingType === "icon"
                ? defaultIconPlacement(product())
                : defaultImagePlacement(product(), el.heightMm / el.widthMm);
          commit(mapElement(id, (e) => ({ ...e, ...placement })), `reset:${id}`);
        },
        undo: () => {
          const { past, config, future } = get();
          const prev = past[past.length - 1];
          if (!prev) return;
          const selectedId = prev.elements.some((e) => e.id === get().selectedId) ? get().selectedId : (prev.elements[0]?.id ?? null);
          set({ config: prev, past: past.slice(0, -1), future: [config, ...future], lastEdit: null, selectedId });
        },
        redo: () => {
          const { past, config, future } = get();
          const next = future[0];
          if (!next) return;
          const selectedId = next.elements.some((e) => e.id === get().selectedId) ? get().selectedId : (next.elements[0]?.id ?? null);
          set({ config: next, past: [...past, config], future: future.slice(1), lastEdit: null, selectedId });
        },
        reset: () => {
          const config = createDefaultConfig(product());
          commit(config, "reset", { selectedId: config.elements[0]?.id ?? null });
        },
      };
    },
    {
      name: STORAGE_KEY,
      version: 2,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ config: s.config }),
      // Reidratação manual após o mount (useHydrateEngraving) evita divergência SSR × cliente.
      skipHydration: true,
      // Dados vindos do navegador não são confiáveis: só aceitamos o que passa no schema (v1 é migrada).
      migrate: (persisted) => persisted as { config: EngravingConfig },
      merge: (persisted, current) => {
        const parsed = parseEngravingConfig((persisted as { config?: unknown } | undefined)?.config);
        if (!parsed || !findProduct(parsed.productId)) return current;
        return { ...current, config: parsed, selectedId: parsed.elements[0]?.id ?? null };
      },
    },
  ),
);
