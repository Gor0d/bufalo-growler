"use client";

import { useEffect, useState } from "react";
import { useEngravingStore } from "./store";

/**
 * Restaura a configuração salva no navegador depois do primeiro render (servidor e cliente
 * começam iguais, sem divergência de hidratação). Retorna true quando concluído.
 * No servidor não há localStorage e o zustand não anexa a API `persist`.
 */
export function useHydrateEngraving(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const api = useEngravingStore.persist;
    if (!api) return;
    let alive = true;
    void Promise.resolve(api.hasHydrated() ? undefined : api.rehydrate()).then(() => alive && setHydrated(true));
    return () => {
      alive = false;
    };
  }, []);
  return hydrated;
}
