"use client";

import { create } from "zustand";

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

interface ViewerState {
  view: ViewId;
  /** Incrementa para reaplicar a mesma vista depois que o usuário girou manualmente. */
  viewRequest: number;
  showGuides: boolean;
  showHandle: boolean;
  /** Ajuste relativo vindo do teclado (graus e fator de zoom). */
  nudge: { id: number; azimuthDeg: number; polarDeg: number; zoom: number } | null;
  /** Gira a câmera para olhar um ponto da superfície (mm no plano desenvolvido). */
  focus: { id: number; xMm: number; yMm: number } | null;
  setView: (view: ViewId) => void;
  focusOn: (xMm: number, yMm: number) => void;
  requestNudge: (n: { azimuthDeg?: number; polarDeg?: number; zoom?: number }) => void;
  setShowGuides: (v: boolean) => void;
  setShowHandle: (v: boolean) => void;
}

export const useViewerStore = create<ViewerState>()((set) => ({
  view: "front",
  viewRequest: 0,
  showGuides: false,
  showHandle: false,
  nudge: null,
  focus: null,
  focusOn: (xMm, yMm) => set((s) => ({ focus: { id: (s.focus?.id ?? 0) + 1, xMm, yMm } })),
  setView: (view) => set((s) => ({ view, viewRequest: s.viewRequest + 1 })),
  requestNudge: (n) =>
    set((s) => ({ nudge: { id: (s.nudge?.id ?? 0) + 1, azimuthDeg: n.azimuthDeg ?? 0, polarDeg: n.polarDeg ?? 0, zoom: n.zoom ?? 1 } })),
  setShowGuides: (showGuides) => set({ showGuides }),
  setShowHandle: (showHandle) => set({ showHandle }),
}));
