"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import type { Camera, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { frameDistance, sphericalToCartesian } from "./framing";
import { VIEW_PRESETS, useViewerStore, type ViewSnapshot } from "./viewerStore";

const SNAPSHOT_VIEWS = ["front", "right", "back", "left"] as const;

/**
 * Renderiza as vistas pedidas com a câmera posicionada diretamente (sem animação), recorta a garrafa
 * e devolve PNGs. A câmera volta exatamente para onde o usuário deixou.
 */
function capture(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, heightUnits: number, widthUnits: number): ViewSnapshot[] {
  const saved = { pos: camera.position.clone(), quat: camera.quaternion.clone() };
  const canvas = gl.domElement;
  const dist = frameDistance({ heightUnits, widthUnits, fovDeg: camera.fov, aspect: camera.aspect, margin: 1.08 });
  const out: ViewSnapshot[] = [];
  // Recorte central do tamanho da garrafa (com acessórios), em pixels do drawing buffer.
  const pxPerUnit = Math.min(canvas.height / (heightUnits * 1.08), canvas.width / (widthUnits * 1.08));
  const cropH = canvas.height;
  const cropW = Math.min(canvas.width, Math.round(Math.max(widthUnits * 1.12, heightUnits * 0.36) * pxPerUnit));
  const crop = document.createElement("canvas");
  crop.width = cropW;
  crop.height = cropH;
  const ctx = crop.getContext("2d")!;
  for (const id of SNAPSHOT_VIEWS) {
    const preset = VIEW_PRESETS.find((p) => p.id === id)!;
    camera.position.set(...sphericalToCartesian(dist, preset.azimuthDeg, 86, heightUnits / 2));
    camera.lookAt(0, heightUnits / 2, 0);
    camera.updateMatrixWorld();
    gl.render(scene, camera as Camera);
    ctx.clearRect(0, 0, cropW, cropH);
    ctx.drawImage(canvas, (canvas.width - cropW) / 2, 0, cropW, cropH, 0, 0, cropW, cropH);
    out.push({ id, label: preset.label, dataUrl: crop.toDataURL("image/png") });
  }
  camera.position.copy(saved.pos);
  camera.quaternion.copy(saved.quat);
  camera.updateMatrixWorld();
  gl.render(scene, camera as Camera);
  return out;
}

export function Snapshotter({ heightUnits, widthUnits }: { heightUnits: number; widthUnits: number }) {
  const request = useViewerStore((s) => s.snapshotRequest);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  useEffect(() => {
    if (request === 0) return;
    // Espera um quadro para texturas recém-alteradas subirem para a GPU.
    const handle = requestAnimationFrame(() => {
      useViewerStore.getState().setSnapshots({ request, images: capture(gl, scene, camera, heightUnits, widthUnits) });
    });
    return () => cancelAnimationFrame(handle);
  }, [request, gl, scene, camera, heightUnits, widthUnits]);
  return null;
}
