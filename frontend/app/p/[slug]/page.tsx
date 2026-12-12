import { Suspense } from "react";
import { notFound } from "next/navigation";
import { BackButton } from "@/components/catalog/BackButton";
import { ProductBuy } from "@/components/cart/ProductBuy";
import { getProduct } from "@/lib/api";

export default function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductDetail params={params} />
    </Suspense>
  );
}

async function ProductDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  // shortcut: notFound() after Suspense keeps HTTP 200 and Next adds noindex; a real 404 status needs cacheComponents off.
  if (!product) notFound();

  return (
    <article className="mx-auto max-w-6xl px-4 pt-6 pb-8">
      <BackButton />
      <ProductBuy product={product} />
    </article>
  );
}

function ProductSkeleton() {
  return (
    <article className="mx-auto max-w-6xl px-4 pt-6 pb-8" aria-busy="true">
      <div className="h-11 w-24 bg-line" aria-hidden="true" />
      <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,20rem)_1fr] md:items-start lg:grid-cols-[minmax(0,24rem)_1fr]">
        <div className="aspect-square w-full bg-line md:max-w-sm" aria-hidden="true" />
        <div>
          <div className="h-10 w-3/4 bg-line" aria-hidden="true" />
          <div className="mt-4 h-5 w-32 bg-line" aria-hidden="true" />
          <div className="mt-6 h-9 w-40 bg-line" aria-hidden="true" />
          <div className="mt-8 h-24 w-full max-w-prose bg-line" aria-hidden="true" />
          <span className="sr-only">Cargando producto</span>
        </div>
      </div>
    </article>
  );
}
