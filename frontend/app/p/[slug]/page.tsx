import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ProductPurchase } from "@/components/cart/ProductPurchase";
import { formatCOP, getProduct } from "@/lib/api";

export default function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<p className="px-4 py-8 text-sm">Cargando producto…</p>}>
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
    <article className="mx-auto max-w-3xl px-4 pt-8 pb-28">
      <h1 className="text-3xl font-medium tracking-tight">{product.name}</h1>
      <p className="mt-4 text-2xl tabular-nums">{formatCOP(product.price)}</p>
      <p className={`mt-3 text-sm ${product.available ? "" : "text-sold"}`}>
        {product.available ? "Disponible" : "Agotado"}
      </p>
      {product.description && (
        <p className="mt-8 max-w-prose leading-7">{product.description}</p>
      )}
      <ProductPurchase
        key={product.id}
        product={{
          id: product.id,
          slug: product.slug,
          name: product.name,
          price: product.price,
          available: product.available,
        }}
      />
    </article>
  );
}
