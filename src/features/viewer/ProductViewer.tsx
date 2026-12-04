"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useMemo, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import type { ArtworkMasks } from "@/features/artwork/useArtworkMasks";
import type { EngravingConfig } from "@/features/engraving/schema";
import { useEngravingSurface } from "@/features/engraving/useEngravingSurface";
import { resolveAccessories } from "@/features/product/accessories";
import { getVariant } from "@/features/product/catalog";
import type { ProductDefinition } from "@/features/product/types";
import { Fallback2D } from "./Fallback2D";
import { QUALITY, decideQuality, probeDevice, qualityOverride, type QualityDecision } from "./quality";
import { VIEW_PRESETS, useViewerStore } from "./viewerStore";
import type { SurfaceInteraction } from "./useSurfaceDrag";
import { detectWebGL } from "./webgl";

const ViewerCanvas = dynamic(() => import("./ViewerCanvas"), {
  ssr: false,
  loading: () => <ViewerSkeleton />,
});

function ViewerSkeleton() {
  return (
    <div className="flex h-full w-full items-center justify-center" aria-hidden>
      <div className="h-[62%] w-[17%] min-w-16 animate-pulse rounded-t-[40%] rounded-b-xl bg-ink/5 motion-reduce:animate-none" />
    </div>
  );
}

type Support = "pending" | "webgl" | "none";
let cachedSupport: Support | null = null;
function readSupport(): Support {
  if (cachedSupport) return cachedSupport;
  const forced2d = new URLSearchParams(window.location.search).get("render") === "2d";
  cachedSupport = !forced2d && detectWebGL() ? "webgl" : "none";
  return cachedSupport;
}

let cachedQuality: QualityDecision | null = null;
/** Decide uma vez por carregamento (sinais do aparelho + ?qualidade=). */
function readQuality(): QualityDecision {
  cachedQuality ??= decideQuality(probeDevice(), qualityOverride());
  return cachedQuality;
}
const noopSubscribe = () => () => {};

class CanvasErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: unknown) {
    console.warn("[viewer] falha no WebGL, usando prévia 2D", error);
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export interface ProductViewerProps {
  product: ProductDefinition;
  config: EngravingConfig;
  artworks: ArtworkMasks;
  selectedId: string | null;
  /** Permite selecionar e arrastar artes direto no 3D. */
  interaction?: SurfaceInteraction;
  className?: string;
}

/**
 * Viewer reutilizável de garrafas: 3D quando há WebGL, prévia 2D fiel (mesmo perfil e mesma
 * máscara de gravação) quando não há, ou quando o contexto WebGL é perdido.
 */
export function ProductViewer({ product, config, artworks, selectedId, interaction, className }: ProductViewerProps) {
  const support = useSyncExternalStore(noopSubscribe, readSupport, () => "pending" as Support);
  const decision = useViewerStore((s) => s.quality);
  const quality = QUALITY[decision?.tier ?? "alta"];
  const [contextLost, setContextLost] = useState(false);
  const { surface, version } = useEngravingSurface(product, config, artworks, selectedId, quality.maskWidthPx);
  const accessories = useMemo(() => resolveAccessories(config.accessories, product.id), [config.accessories, product.id]);

  useEffect(() => {
    if (support === "webgl" && !useViewerStore.getState().quality) useViewerStore.getState().setQuality(readQuality());
  }, [support]);
  const selected = config.elements.find((e) => e.id === selectedId) ?? config.elements[0];
  const showGuides = useViewerStore((s) => s.showGuides);
  const setView = useViewerStore((s) => s.setView);
  const requestNudge = useViewerStore((s) => s.requestNudge);
  const variant = getVariant(product, config.variantId);

  const fallback = (reason: string) => (
    <Fallback2D
      product={product}
      variant={variant}
      surface={surface}
      surfaceVersion={version}
      engravingMaterial={config.engravingMaterial}
      accessories={accessories}
      centerXMm={selected?.position.xMm ?? 0}
      reason={reason}
    />
  );

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const map: Record<string, () => void> = {
      ArrowLeft: () => requestNudge({ azimuthDeg: -20 }),
      ArrowRight: () => requestNudge({ azimuthDeg: 20 }),
      ArrowUp: () => requestNudge({ polarDeg: -10 }),
      ArrowDown: () => requestNudge({ polarDeg: 10 }),
      "+": () => requestNudge({ zoom: 0.85 }),
      "=": () => requestNudge({ zoom: 0.85 }),
      "-": () => requestNudge({ zoom: 1.18 }),
    };
    const digit = Number(e.key);
    const action = map[e.key] ?? (digit >= 1 && digit <= VIEW_PRESETS.length ? () => setView(VIEW_PRESETS[digit - 1]!.id) : undefined);
    if (action) {
      e.preventDefault();
      action();
    }
  };

  let content: ReactNode;
  if (support === "pending" || !surface || (support === "webgl" && !decision)) content = <ViewerSkeleton />;
  else if (support === "none") content = fallback("Prévia 2D: este navegador não oferece WebGL.");
  else if (contextLost) content = fallback("Prévia 2D: o contexto gráfico foi perdido.");
  else
    content = (
      <CanvasErrorBoundary fallback={fallback("Prévia 2D: o 3D não pôde ser iniciado.")}>
        <ViewerCanvas
          product={product}
          variant={variant}
          surface={surface}
          surfaceVersion={version}
          engravingMaterial={config.engravingMaterial}
          engravingCenterYMm={selected?.position.yMm ?? product.officialDimensions.heightMm / 3}
          showGuides={showGuides}
          accessories={accessories}
          quality={quality}
          interaction={interaction}
          onContextLost={() => setContextLost(true)}
        />
      </CanvasErrorBoundary>
    );

  return (
    <div
      className={`relative outline-none focus-visible:ring-2 focus-visible:ring-ink/40 ${className ?? ""}`}
      tabIndex={0}
      role="group"
      aria-roledescription="visualizador 3D"
      aria-label={`${product.name}, cor ${variant.name}`}
      aria-describedby="viewer-help"
      onKeyDown={onKeyDown}
      data-testid="product-viewer"
      data-render-mode={support === "webgl" && !contextLost ? "3d" : support === "pending" ? "pending" : "2d"}
      data-quality={support === "webgl" ? quality.tier : undefined}
    >
      {content}
      <p id="viewer-help" className="sr-only">
        Arraste a garrafa para girar e arraste uma gravação para movê-la. Use a roda do mouse ou o gesto de pinça para aproximar. Pelo teclado: setas giram, mais e menos
        aproximam, números de 1 a {VIEW_PRESETS.length} escolhem vistas.
      </p>
    </div>
  );
}
