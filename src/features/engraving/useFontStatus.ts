"use client";

import { getFont } from "./fonts";
import type { LoadedFont } from "./fontLoader";
import { useLoadedFont } from "./useEngravingSurface";

/** Estado de carregamento da fonte (compartilha o cache com o renderer). */
export function useFontStatus(fontId: string): LoadedFont | null {
  return useLoadedFont(getFont(fontId));
}
