"use client";

import { DEFAULT_PRODUCT_ID, findProduct, getProduct } from "@/features/product/catalog";
import type { ProductDefinition } from "@/features/product/types";
import { useEngravingStore } from "./store";

/** Produto da configuração em edição. */
export function useProduct(): ProductDefinition {
  const id = useEngravingStore((s) => s.config.productId);
  return findProduct(id) ?? getProduct(DEFAULT_PRODUCT_ID);
}
