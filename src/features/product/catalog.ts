import { GARCA_500 } from "./garca-500";
import { BUBA_355, HARPURI_750, JAFARABADI_1L, MURRAH_540 } from "./termica";
import type { ProductDefinition, ProductVariant } from "./types";

/** Modelos disponíveis no protótipo, na ordem em que aparecem para o cliente. */
export const PRODUCT_LIST: ProductDefinition[] = [GARCA_500, BUBA_355, MURRAH_540, HARPURI_750, JAFARABADI_1L];

export const PRODUCTS: Record<string, ProductDefinition> = Object.fromEntries(PRODUCT_LIST.map((p) => [p.id, p]));

export const DEFAULT_PRODUCT_ID = GARCA_500.id;

export function findProduct(id: string | null | undefined): ProductDefinition | undefined {
  return id ? PRODUCTS[id] : undefined;
}

export function getProduct(id: string): ProductDefinition {
  const p = PRODUCTS[id];
  if (!p) throw new Error(`Produto desconhecido: ${id}`);
  return p;
}

export function getVariant(product: ProductDefinition, variantId: string): ProductVariant {
  return product.variants.find((v) => v.id === variantId) ?? product.variants.find((v) => v.id === product.defaultVariantId)!;
}

export const STORE_ORIGIN = "https://loja.bufalogrowler.com.br";
