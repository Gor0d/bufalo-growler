"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import { NeutralToneMapping } from "three";
import type { EngravingMaterial } from "@/features/engraving/schema";
import type { EngravingSurface } from "@/features/engraving/useEngravingSurface";
import type { SelectedAccessory } from "@/features/product/accessories";
import type { ProductDefinition, ProductVariant } from "@/features/product/types";
import { BottleModel, productHalfWidthMm } from "./BottleModel";
import { CameraRig } from "./CameraRig";
import { SCENE_SCALE } from "./framing";
import type { QualityProfile } from "./quality";
import { Snapshotter } from "./Snapshotter";
import { Studio } from "./Studio";
import type { SurfaceInteraction } from "./useSurfaceDrag";
import { useViewerStore } from "./viewerStore";

export interface ViewerCanvasProps {
  product: ProductDefinition;
  variant: ProductVariant;
  surface: EngravingSurface;
  surfaceVersion: number;
  engravingMaterial: EngravingMaterial;
  engravingCenterYMm: number;
  showGuides: boolean;
  accessories: SelectedAccessory[];
  quality: QualityProfile;
  interaction?: SurfaceInteraction;
  onContextLost: () => void;
}

/**
 * Vigia de desempenho: só enquanto a pessoa gira a garrafa (quadros seguidos), mede o intervalo entre quadros.
 * Se a mediana passar de ~45 ms (menos de 22 fps), baixa a resolução do canvas para 1×. Uma vez só.
 */
function FrameBudget() {
  const setDpr = useThree((s) => s.setDpr);
  const samples = useRef<number[]>([]);
  const done = useRef(false);
  useFrame((_, dt) => {
    if (done.current || !useViewerStore.getState().interacting || dt <= 0 || dt > 0.5) return;
    samples.current.push(dt);
    if (samples.current.length < 40) return;
    const sorted = [...samples.current].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)]!;
    samples.current = [];
    if (median > 0.045) {
      done.current = true;
      setDpr(1);
      useViewerStore.getState().setDowngraded(true);
    }
  });
  return null;
}

/** Cena 3D. Carregada sob demanda (next/dynamic) e renderizada apenas quando algo muda (frameloop="demand"). */
export default function ViewerCanvas(props: ViewerCanvasProps) {
  const { product, quality } = props;
  const heightUnits = product.officialDimensions.heightMm * SCENE_SCALE;
  const widthUnits = productHalfWidthMm(product, props.accessories) * 2 * SCENE_SCALE;
  return (
    <Canvas
      frameloop="demand"
      dpr={quality.dpr}
      camera={{ fov: 26, near: 0.05, far: 60, position: [0, heightUnits / 2, 7] }}
      // Sem preserveDrawingBuffer: as capturas leem o canvas no mesmo quadro em que renderizam.
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = NeutralToneMapping;
        gl.toneMappingExposure = 1.0;
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          props.onContextLost();
        });
      }}
      data-testid="viewer-canvas"
    >
      <Studio envResolution={quality.envResolution} shadowResolution={quality.shadowResolution} />
      <BottleModel
        product={product}
        variant={props.variant}
        surface={props.surface}
        surfaceVersion={props.surfaceVersion}
        engravingMaterial={props.engravingMaterial}
        showGuides={props.showGuides}
        accessories={props.accessories}
        quality={quality}
        interaction={props.interaction}
      />
      <CameraRig
        heightUnits={heightUnits}
        widthUnits={widthUnits}
        engravingCenterY={props.engravingCenterYMm * SCENE_SCALE}
        circumferenceMm={props.surface.mapping.circumferenceMm}
      />
      <Snapshotter heightUnits={heightUnits} widthUnits={widthUnits} />
      {quality.tier === "alta" && <FrameBudget />}
    </Canvas>
  );
}
