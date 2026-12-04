import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PersonalizeJourney } from "@/features/journey/PersonalizeJourney";
import { PRODUCT_LIST, findProduct } from "@/features/product/catalog";

export const dynamicParams = false;

export function generateStaticParams() {
  return PRODUCT_LIST.map((p) => ({ modelo: p.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ modelo: string }> }): Promise<Metadata> {
  const product = findProduct((await params).modelo);
  return { title: product ? `Personalize sua ${product.name}` : "Personalizar" };
}

export default async function PersonalizarPage({ params }: { params: Promise<{ modelo: string }> }) {
  const product = findProduct((await params).modelo);
  if (!product) notFound();
  return (
    <main>
      <PersonalizeJourney productId={product.id} />
    </main>
  );
}
