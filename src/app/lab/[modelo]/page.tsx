import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductLab } from "@/features/lab/ProductLab";
import { PRODUCT_LIST, findProduct } from "@/features/product/catalog";

export const dynamicParams = false;

export function generateStaticParams() {
  return PRODUCT_LIST.map((p) => ({ modelo: p.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ modelo: string }> }): Promise<Metadata> {
  const product = findProduct((await params).modelo);
  return { title: product ? `${product.name} — prova técnica` : "Laboratório" };
}

export default async function LabPage({ params }: { params: Promise<{ modelo: string }> }) {
  const product = findProduct((await params).modelo);
  if (!product) notFound();
  return (
    <main>
      <ProductLab productId={product.id} />
    </main>
  );
}
