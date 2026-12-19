import { Suspense } from "react";
import { notFound } from "next/navigation";
import { BackButton } from "@/components/catalog/BackButton";
import { ProductSkeleton } from "@/components/catalog/ProductSkeleton";
import { ProductBuy } from "@/components/cart/ProductBuy";
import { getProduct } from "@/lib/api";
import { productMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; variacion: string }>;
}) {
  return productMetadata((await params).slug);
}

export default function VariantPage({
  params,
}: {
  params: Promise<{ slug: string; variacion: string }>;
}) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <VariantDetail params={params} />
    </Suspense>
  );
}

async function VariantDetail({ params }: { params: Promise<{ slug: string; variacion: string }> }) {
  const { slug, variacion } = await params;
  const product = await getProduct(slug);
  // shortcut: notFound() after Suspense keeps HTTP 200 and Next adds noindex; a real 404 status needs cacheComponents off.
  if (!product) notFound();

  return (
    <article className="mx-auto max-w-6xl px-4 pt-6 pb-8">
      <BackButton />
      <ProductBuy product={product} variacion={variacion} />
    </article>
  );
}
