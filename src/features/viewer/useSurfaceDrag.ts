"use client";

import type { ThreeEvent } from "@react-three/fiber";
import { useThree } from "@react-three/fiber";
import { useRef } from "react";
import { pointInBox, wrapCoordinate, type OrientedBox } from "@/features/engraving/geometry";

/** Interação do viewer com artes posicionadas na superfície (independente do editor). */
export interface SurfaceInteraction {
  items: Array<{ id: string; box: OrientedBox }>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onMove: (id: string, position: { xMm: number; yMm: number }) => void;
  /** Início e fim do arraste (o editor agrupa o gesto inteiro numa entrada de desfazer). */
  onDragStart?: () => void;
  onDragEnd?: () => void;
}

type ControlsLike = { enabled: boolean } | null;

// Mutação fora do componente (regras do React Compiler).
function setControlsEnabled(controls: unknown, enabled: boolean) {
  const c = controls as ControlsLike;
  if (c) c.enabled = enabled;
}

function setCursor(el: HTMLElement, cursor: string) {
  el.style.cursor = cursor;
}

/**
 * Clique numa arte seleciona; arrastar move a arte sobre a superfície curva (UV → mm).
 * Durante o arraste a órbita fica desligada; fora das artes, arrastar continua girando a garrafa.
 */
export function useSurfaceDrag(interaction: SurfaceInteraction | undefined, circumferenceMm: number, textureHeightMm: number) {
  const controls = useThree((s) => s.controls);
  const dom = useThree((s) => s.gl.domElement);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);

  const toMm = (uv: { x: number; y: number }) => ({ x: (uv.x - 0.5) * circumferenceMm, y: uv.y * textureHeightMm });

  const hitTest = (p: { x: number; y: number }) => {
    if (!interaction) return null;
    const hits = interaction.items.filter((it) => pointInBox(p, it.box, circumferenceMm));
    return hits.find((h) => h.id === interaction.selectedId) ?? hits[hits.length - 1] ?? null;
  };

  if (!interaction) return {};

  return {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      if (!e.uv || e.button !== 0) return;
      const p = toMm(e.uv);
      const hit = hitTest(p);
      if (!hit) return;
      e.stopPropagation();
      interaction.onSelect(hit.id);
      interaction.onDragStart?.();
      drag.current = { id: hit.id, dx: wrapCoordinate(hit.box.cx - p.x, circumferenceMm), dy: hit.box.cy - p.y };
      setControlsEnabled(controls, false);
      setCursor(dom, "grabbing");
      const end = () => {
        drag.current = null;
        interaction.onDragEnd?.();
        setControlsEnabled(controls, true);
        setCursor(dom, "");
      };
      window.addEventListener("pointerup", end, { once: true });
      window.addEventListener("pointercancel", end, { once: true });
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      if (!e.uv) return;
      const p = toMm(e.uv);
      const d = drag.current;
      if (d) {
        e.stopPropagation();
        interaction.onMove(d.id, { xMm: wrapCoordinate(p.x + d.dx, circumferenceMm), yMm: p.y + d.dy });
        return;
      }
      setCursor(dom, hitTest(p) ? "grab" : "");
    },
    onPointerOut: () => {
      if (!drag.current) setCursor(dom, "");
    },
  };
}
