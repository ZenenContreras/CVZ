import { Suspense } from "react";
import { notFound } from "next/navigation";
import { BackButton } from "@/components/catalog/BackButton";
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

  const min = product.min_qty > 1 ? product.min_qty : 0;

  return (
    <article className="mx-auto max-w-3xl px-4 pt-6 pb-28">
      <BackButton />
      {product.image ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- the file is served by the API */}
          <img src={product.image} alt="" className="mt-6 aspect-square w-full object-cover" />
        </>
      ) : null}
      <h1 className="mt-8 text-4xl font-medium tracking-tight">{product.name}</h1>
      {product.code ? <p className="mt-3 text-sm tabular-nums">Código {product.code}</p> : null}
      <p className="mt-4 text-3xl tabular-nums">{formatCOP(product.price)}</p>
      {product.price_6 != null ? (
        <p className="mt-2 text-sm tabular-nums">6 unidades {formatCOP(product.price_6)}</p>
      ) : null}
      {product.price_12 != null ? (
        <p className="mt-2 text-sm tabular-nums">12 unidades {formatCOP(product.price_12)}</p>
      ) : null}
      {min > 0 ? <p className="mt-3 text-sm">Mínimo {min} unidades</p> : null}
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
          min_qty: product.min_qty,
          price_6: product.price_6,
          price_12: product.price_12,
        }}
      />
    </article>
  );
}
