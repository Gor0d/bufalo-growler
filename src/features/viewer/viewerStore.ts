"use client";

import { create } from "zustand";
import type { QualityDecision } from "./quality";

export type ViewId = "front" | "back" | "left" | "right" | "top" | "detail";

export interface ViewPreset {
  id: ViewId;
  label: string;
  /** Azimute em graus (0 = frente, onde fica o logotipo e a gravação). */
  azimuthDeg: number;
  /** Ângulo polar em graus (90 = horizonte). */
  polarDeg: number;
  /** Multiplicador da distância de enquadramento. */
  distanceFactor: number;
  /** Altura do alvo como fração da altura da garrafa, ou "engraving" para o centro da arte. */
  target: number | "engraving";
}

export const VIEW_PRESETS: ViewPreset[] = [
  { id: "front", label: "Frente", azimuthDeg: 0, polarDeg: 84, distanceFactor: 1, target: 0.5 },
  { id: "right", label: "Direita", azimuthDeg: 90, polarDeg: 84, distanceFactor: 1, target: 0.5 },
  { id: "back", label: "Costas", azimuthDeg: 180, polarDeg: 84, distanceFactor: 1, target: 0.5 },
  { id: "left", label: "Esquerda", azimuthDeg: -90, polarDeg: 84, distanceFactor: 1, target: 0.5 },
  { id: "top", label: "3/4 superior", azimuthDeg: 32, polarDeg: 58, distanceFactor: 1.05, target: 0.5 },
  { id: "detail", label: "Detalhe", azimuthDeg: 0, polarDeg: 88, distanceFactor: 0.56, target: "engraving" },
];

export interface ViewSnapshot {
  id: ViewId;
  label: string;
  dataUrl: string;
}

interface ViewerState {
  view: ViewId;
  /** Incrementa para reaplicar a mesma vista depois que o usuário girou manualmente. */
  viewRequest: number;
  showGuides: boolean;
  /** Nível de qualidade escolhido para este aparelho (null antes de detectar). */
  quality: QualityDecision | null;
  /** O vigia de quadros baixou a resolução durante o uso. */
  downgraded: boolean;
  /** A pessoa está girando a garrafa (quadros contínuos). */
  interacting: boolean;
  /** Ajuste relativo vindo do teclado (graus e fator de zoom). */
  nudge: { id: number; azimuthDeg: number; polarDeg: number; zoom: number } | null;
  /** Gira a câmera para olhar um ponto da superfície (mm no plano desenvolvido). */
  focus: { id: number; xMm: number; yMm: number } | null;
  /** Pedido de capturas das vistas (revisão e ficha técnica). */
  snapshotRequest: number;
  snapshots: { request: number; images: ViewSnapshot[] } | null;
  requestSnapshots: () => void;
  setSnapshots: (s: { request: number; images: ViewSnapshot[] }) => void;
  setView: (view: ViewId) => void;
  focusOn: (xMm: number, yMm: number) => void;
  requestNudge: (n: { azimuthDeg?: number; polarDeg?: number; zoom?: number }) => void;
  setShowGuides: (v: boolean) => void;
  setQuality: (q: QualityDecision) => void;
  setDowngraded: (v: boolean) => void;
  setInteracting: (v: boolean) => void;
}

export const useViewerStore = create<ViewerState>()((set) => ({
  view: "front",
  viewRequest: 0,
  showGuides: false,
  quality: null,
  downgraded: false,
  interacting: false,
  nudge: null,
  focus: null,
  snapshotRequest: 0,
  snapshots: null,
  requestSnapshots: () => set((s) => ({ snapshotRequest: s.snapshotRequest + 1 })),
  setSnapshots: (snapshots) => set({ snapshots }),
  focusOn: (xMm, yMm) => set((s) => ({ focus: { id: (s.focus?.id ?? 0) + 1, xMm, yMm } })),
  setView: (view) => set((s) => ({ view, viewRequest: s.viewRequest + 1 })),
  requestNudge: (n) =>
    set((s) => ({ nudge: { id: (s.nudge?.id ?? 0) + 1, azimuthDeg: n.azimuthDeg ?? 0, polarDeg: n.polarDeg ?? 0, zoom: n.zoom ?? 1 } })),
  setShowGuides: (showGuides) => set({ showGuides }),
  setQuality: (quality) => set({ quality }),
  setDowngraded: (downgraded) => set({ downgraded }),
  setInteracting: (interacting) => set({ interacting }),
}));
