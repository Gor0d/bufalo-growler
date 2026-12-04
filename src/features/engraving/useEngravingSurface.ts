"use client";

import { useEffect, useMemo, useState } from "react";
import type { ArtworkMasks } from "@/features/artwork/useArtworkMasks";
import type { ProductDefinition } from "@/features/product/types";
import { getFont, type EngravingFont } from "./fonts";
import { loadEngravingFont, type LoadedFont } from "./fontLoader";
import { drawEngravingMask, drawGuides, drawLogoMask } from "./renderer";
import type { EngravingConfig } from "./schema";
import { createSurfaceMapping, type SurfaceMapping } from "./surface";
import { validateEngraving } from "./validate";

export interface EngravingSurface {
  mapping: SurfaceMapping;
  mask: HTMLCanvasElement;
  logo: HTMLCanvasElement;
  guides: HTMLCanvasElement;
}

export interface EngravingSurfaceState {
  surface: EngravingSurface | null;
  /** Incrementa a cada redesenho; consumidores marcam texturas como sujas. */
  version: number;
}

function makeCanvas(m: SurfaceMapping): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = m.widthPx;
  c.height = m.heightPx;
  return c;
}

export function useLoadedFont(font: EngravingFont | undefined): LoadedFont | null {
  const fonts = useLoadedFonts(font ? [font.id] : []);
  return font ? (fonts.get(font.id) ?? null) : null;
}

/** Carrega as fontes pedidas; devolve as já prontas (cache compartilhado com o renderer). */
export function useLoadedFonts(fontIds: string[]): Map<string, LoadedFont> {
  const key = [...new Set(fontIds)].sort().join(",");
  const [loaded, setLoaded] = useState<Map<string, LoadedFont>>(() => new Map());
  useEffect(() => {
    if (!key) return;
    let alive = true;
    for (const id of key.split(",")) {
      const def = getFont(id);
      if (!def) continue;
      void loadEngravingFont(def).then((f) => {
        if (alive) setLoaded((prev) => (prev.get(id) === f ? prev : new Map(prev).set(id, f)));
      });
    }
    return () => {
      alive = false;
    };
  }, [key]);
  return loaded;
}

/**
 * Mantém as máscaras (gravação, logotipo, guias) sincronizadas com a configuração.
 * Redesenho coalescido por frame: digitar ou arrastar rápido não gera trabalho redundante.
 */
export function useEngravingSurface(
  product: ProductDefinition,
  config: EngravingConfig,
  artworks: ArtworkMasks,
  selectedId: string | null,
  /** Largura da textura (px) para a volta inteira: menor em aparelhos modestos. */
  widthPx = 2048,
): EngravingSurfaceState {
  const mapping = useMemo(() => createSurfaceMapping(product.engraving, widthPx), [product, widthPx]);
  // Canvases existem só no navegador; no servidor o viewer mostra o esqueleto.
  // O logotipo não muda: é desenhado uma vez, antes de a textura subir para a GPU.
  const surface = useMemo<EngravingSurface | null>(() => {
    if (typeof document === "undefined") return null;
    const logo = makeCanvas(mapping);
    const ctx = logo.getContext("2d");
    if (ctx) drawLogoMask(ctx, mapping, product.engraving);
    return { mapping, mask: makeCanvas(mapping), logo, guides: makeCanvas(mapping) };
  }, [mapping, product]);
  const [version, setVersion] = useState(0);
  const fonts = useLoadedFonts(config.elements.filter((e) => e.engravingType === "text").map((e) => e.fontId));

  useEffect(() => {
    if (!surface) return;
    const handle = requestAnimationFrame(() => {
      const maskCtx = surface.mask.getContext("2d");
      const guidesCtx = surface.guides.getContext("2d");
      if (!maskCtx || !guidesCtx) return;
      drawEngravingMask(maskCtx, surface.mapping, product.engraving, config, {
        fontCss: (id) => fonts.get(id)?.css ?? null,
        artworks: artworks.byElement,
      });
      const issues = validateEngraving(config, product, { hasArtwork: artworks.hasArtwork });
      const invalidIds = new Set(issues.filter((i) => i.severity === "error" && i.elementId).map((i) => i.elementId!));
      drawGuides(guidesCtx, surface.mapping, product.engraving, config, { invalidIds, selectedId });
      setVersion((v) => v + 1);
    });
    return () => cancelAnimationFrame(handle);
  }, [surface, config, fonts, artworks, selectedId, product]);

  return { surface, version };
}
