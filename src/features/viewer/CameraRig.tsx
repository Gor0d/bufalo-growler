"use client";

import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { PerspectiveCamera, Spherical, Vector3 } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { frameDistance, sphericalToCartesian } from "./framing";
import { VIEW_PRESETS, useViewerStore } from "./viewerStore";
import { prefersReducedMotion } from "./webgl";

interface Goal {
  azimuth: number;
  polar: number;
  distance: number;
  targetY: number;
}

interface Animation {
  from: Goal;
  to: Goal;
  t: number;
}

export interface CameraRigProps {
  heightUnits: number;
  widthUnits: number;
  /** Altura (unidades de cena) do centro da gravação, para a vista de detalhe. */
  engravingCenterY: number;
  /** Volta completa (mm), para converter um ponto da superfície em azimute. */
  circumferenceMm: number;
}

const DURATION_S = 0.75;

function currentGoal(camera: PerspectiveCamera, target: Vector3): Goal {
  const s = new Spherical().setFromVector3(camera.position.clone().sub(target));
  return { azimuth: s.theta, polar: s.phi, distance: s.radius, targetY: target.y };
}

function shortestAngle(from: number, to: number): number {
  let d = (to - from) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return from + d;
}

const ease = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Órbita 360° (mouse/toque), zoom limitado, enquadramento responsivo e vistas predefinidas.
 * Transições respeitam prefers-reduced-motion (aplicadas instantaneamente).
 */
export function CameraRig({ heightUnits, widthUnits, engravingCenterY, circumferenceMm }: CameraRigProps) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const controls = useRef<OrbitControlsImpl>(null);
  const anim = useRef<Animation | null>(null);
  const view = useViewerStore((s) => s.view);
  const viewRequest = useViewerStore((s) => s.viewRequest);
  const nudge = useViewerStore((s) => s.nudge);
  const focus = useViewerStore((s) => s.focus);

  const baseDistance = useMemo(
    () => frameDistance({ heightUnits, widthUnits, fovDeg: camera.fov, aspect: size.width / Math.max(1, size.height) }),
    [heightUnits, widthUnits, camera.fov, size.width, size.height],
  );

  const apply = (goal: Goal) => {
    const c = controls.current;
    const [x, y, z] = sphericalToCartesian(goal.distance, (goal.azimuth * 180) / Math.PI, (goal.polar * 180) / Math.PI, goal.targetY);
    camera.position.set(x, y, z);
    if (c) {
      c.target.set(0, goal.targetY, 0);
      c.update();
    } else {
      camera.lookAt(0, goal.targetY, 0);
    }
  };

  const startTransition = (to: Goal) => {
    const c = controls.current;
    const from = currentGoal(camera, c ? c.target : new Vector3(0, to.targetY, 0));
    to = { ...to, azimuth: shortestAngle(from.azimuth, to.azimuth) };
    if (prefersReducedMotion()) {
      anim.current = null;
      apply(to);
    } else {
      anim.current = { from, to, t: 0 };
    }
    invalidate();
  };

  // Vista predefinida (e reenquadramento quando o viewport muda de proporção).
  useEffect(() => {
    const preset = VIEW_PRESETS.find((p) => p.id === view) ?? VIEW_PRESETS[0]!;
    startTransition({
      azimuth: (preset.azimuthDeg * Math.PI) / 180,
      polar: (preset.polarDeg * Math.PI) / 180,
      distance: baseDistance * preset.distanceFactor,
      targetY: preset.target === "engraving" ? engravingCenterY : heightUnits * preset.target,
    });
    // startTransition é estável o suficiente; reagimos apenas a pedidos de vista e enquadramento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, viewRequest, baseDistance, engravingCenterY, heightUnits]);

  // Teclado: ajustes relativos à posição atual.
  useEffect(() => {
    if (!nudge || !controls.current) return;
    const g = currentGoal(camera, controls.current.target);
    const minPolar = controls.current.minPolarAngle;
    const maxPolar = controls.current.maxPolarAngle;
    startTransition({
      azimuth: g.azimuth + (nudge.azimuthDeg * Math.PI) / 180,
      polar: Math.min(maxPolar, Math.max(minPolar, g.polar + (nudge.polarDeg * Math.PI) / 180)),
      distance: Math.min(baseDistance * 1.6, Math.max(baseDistance * 0.38, g.distance * nudge.zoom)),
      targetY: g.targetY,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nudge]);

  // Foco num ponto da superfície: gira até ele mantendo distância e altura do alvo.
  useEffect(() => {
    if (!focus || !controls.current) return;
    const g = currentGoal(camera, controls.current.target);
    startTransition({
      azimuth: (focus.xMm / circumferenceMm) * 2 * Math.PI,
      polar: Math.min(g.polar, (86 * Math.PI) / 180),
      distance: g.distance,
      targetY: g.targetY,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  useFrame((_, dt) => {
    const a = anim.current;
    if (!a) return;
    a.t = Math.min(1, a.t + dt / DURATION_S);
    const k = ease(a.t);
    apply({
      azimuth: a.from.azimuth + (a.to.azimuth - a.from.azimuth) * k,
      polar: a.from.polar + (a.to.polar - a.from.polar) * k,
      distance: a.from.distance + (a.to.distance - a.from.distance) * k,
      targetY: a.from.targetY + (a.to.targetY - a.from.targetY) * k,
    });
    if (a.t >= 1) anim.current = null;
    invalidate();
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.09}
      rotateSpeed={0.75}
      zoomSpeed={0.8}
      minDistance={baseDistance * 0.38}
      maxDistance={baseDistance * 1.6}
      minPolarAngle={0.35}
      maxPolarAngle={1.66}
      onStart={() => {
        anim.current = null;
        useViewerStore.getState().setInteracting(true);
      }}
      onEnd={() => useViewerStore.getState().setInteracting(false)}
    />
  );
}
