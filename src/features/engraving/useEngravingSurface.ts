"use client";

import { useEffect, useMemo, useState } from "react";
import type { ProductDefinition } from "@/features/product/types";
import { getFont, type EngravingFont } from "./fonts";
import { loadEngravingFont, type LoadedFont } from "./fontLoader";
import { drawEngravingMask, drawGuides, drawLogoMask } from "./renderer";
import type { EngravingConfig } from "./schema";
import { createSurfaceMapping, type SurfaceMapping } from "./surface";
import { hasBlockingIssues, validateEngraving } from "./validate";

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
  font: LoadedFont | null;
}

function makeCanvas(m: SurfaceMapping): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = m.widthPx;
  c.height = m.heightPx;
  return c;
}

const LOGO_FONT: EngravingFont = { id: "logo-script", label: "Logo", family: "Great Vibes", weight: 400, minHeightMm: 0, licensed: false };

export function useLoadedFont(font: EngravingFont | undefined): LoadedFont | null {
  const [loaded, setLoaded] = useState<LoadedFont | null>(null);
  useEffect(() => {
    if (!font) return;
    let alive = true;
    void loadEngravingFont(font).then((f) => alive && setLoaded(f));
    return () => {
      alive = false;
    };
  }, [font]);
  return font && loaded?.fontId === font.id ? loaded : null;
}

/**
 * Mantém as máscaras (gravação, logotipo, guias) sincronizadas com a configuração.
 * Redesenho coalescido por frame: digitar rápido não gera trabalho redundante.
 */
export function useEngravingSurface(product: ProductDefinition, config: EngravingConfig): EngravingSurfaceState {
  const mapping = useMemo(() => createSurfaceMapping(product.engraving), [product]);
  // Canvases existem só no navegador; no servidor o viewer mostra o esqueleto.
  const surface = useMemo<EngravingSurface | null>(
    () => (typeof document === "undefined" ? null : { mapping, mask: makeCanvas(mapping), logo: makeCanvas(mapping), guides: makeCanvas(mapping) }),
    [mapping],
  );
  const [version, setVersion] = useState(0);
  const font = useLoadedFont(getFont(config.fontId));
  const logoFont = useLoadedFont(LOGO_FONT);

  useEffect(() => {
    if (!surface) return;
    const handle = requestAnimationFrame(() => {
      const maskCtx = surface.mask.getContext("2d");
      const logoCtx = surface.logo.getContext("2d");
      const guidesCtx = surface.guides.getContext("2d");
      if (!maskCtx || !logoCtx || !guidesCtx) return;
      drawLogoMask(logoCtx, surface.mapping, product.engraving, logoFont?.css ?? null);
      drawEngravingMask(maskCtx, surface.mapping, product.engraving, config, { fontCss: font?.css ?? null });
      drawGuides(guidesCtx, surface.mapping, product.engraving, config, hasBlockingIssues(validateEngraving(config, product)));
      setVersion((v) => v + 1);
    });
    return () => cancelAnimationFrame(handle);
  }, [surface, config, font, logoFont, product]);

  return { surface, version, font };
}
