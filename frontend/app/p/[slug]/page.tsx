import { Suspense } from "react";
import { notFound } from "next/navigation";
import { formatCOP, getProduct } from "@/lib/api";

export default function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-5xl px-4 py-8">Cargando producto…</p>}>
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
    <article className="mx-auto max-w-3xl px-4 py-8">
      <div aria-hidden className="mb-6 h-40 rounded-lg bg-stone-200" />
      <h1 className="text-2xl font-semibold">{product.name}</h1>
      <p className="mt-2 text-xl text-stone-800">{formatCOP(product.price)}</p>
      <p className="mt-2 text-stone-600">
        {product.stock > 0 ? `Disponibles: ${product.stock}` : "Agotado"}
      </p>
      <p className="mt-6 max-w-prose leading-7">{product.description}</p>
    </article>
  );
}
