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

/**
 * Restaura a sessão e garante que a configuração é do modelo da rota (trocar de modelo leva o nome digitado).
 * Retorna true quando a configuração em memória já é desse modelo.
 */
export function useProductSession(productId: string): boolean {
  const hydrated = useHydrateEngraving();
  const current = useEngravingStore((s) => s.config.productId);
  useEffect(() => {
    if (hydrated) useEngravingStore.getState().loadProduct(productId);
  }, [hydrated, productId]);
  return hydrated && current === productId;
}
