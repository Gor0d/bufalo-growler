"use client";

import { Canvas } from "@react-three/fiber";
import { NeutralToneMapping } from "three";
import type { EngravingMaterial } from "@/features/engraving/schema";
import type { EngravingSurface } from "@/features/engraving/useEngravingSurface";
import type { ProductDefinition, ProductVariant } from "@/features/product/types";
import { CameraRig } from "./CameraRig";
import { SCENE_SCALE } from "./framing";
import { GarcaModel } from "./GarcaModel";
import { Snapshotter } from "./Snapshotter";
import { Studio } from "./Studio";
import type { SurfaceInteraction } from "./useSurfaceDrag";

export interface ViewerCanvasProps {
  product: ProductDefinition;
  variant: ProductVariant;
  surface: EngravingSurface;
  surfaceVersion: number;
  engravingMaterial: EngravingMaterial;
  engravingCenterYMm: number;
  showGuides: boolean;
  showHandle: boolean;
  interaction?: SurfaceInteraction;
  onContextLost: () => void;
}

/** Cena 3D. Carregada sob demanda (next/dynamic) e renderizada apenas quando algo muda (frameloop="demand"). */
export default function ViewerCanvas(props: ViewerCanvasProps) {
  const { product } = props;
  const heightUnits = product.officialDimensions.heightMm * SCENE_SCALE;
  const widthUnits = product.officialDimensions.diameterMm * SCENE_SCALE;
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ fov: 26, near: 0.05, far: 60, position: [0, heightUnits / 2, 7] }}
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: "high-performance" }}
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
      <Studio />
      <GarcaModel
        product={product}
        variant={props.variant}
        surface={props.surface}
        surfaceVersion={props.surfaceVersion}
        engravingMaterial={props.engravingMaterial}
        showGuides={props.showGuides}
        showHandle={props.showHandle}
        interaction={props.interaction}
      />
      <CameraRig
        heightUnits={heightUnits}
        widthUnits={widthUnits}
        engravingCenterY={props.engravingCenterYMm * SCENE_SCALE}
        circumferenceMm={props.surface.mapping.circumferenceMm}
      />
      <Snapshotter heightUnits={heightUnits} widthUnits={widthUnits} />
    </Canvas>
  );
}
