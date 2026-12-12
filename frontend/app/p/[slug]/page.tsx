import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackButton } from "@/components/catalog/BackButton";
import { AddButton } from "@/components/cart/AddButton";
import { formatCOP, getProduct } from "@/lib/api";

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

  const min = product.min_qty > 1 ? product.min_qty : 0;
  const variants = product.variants ?? [];

  return (
    <article className="mx-auto max-w-6xl px-4 pt-6 pb-8">
      <BackButton />
      <div
        className={`mt-6 grid gap-8 md:items-start ${
          product.image
            ? "md:grid-cols-[minmax(0,20rem)_1fr] lg:grid-cols-[minmax(0,24rem)_1fr]"
            : ""
        }`}
      >
        {product.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- the file is served by the API
          <img
            src={product.image}
            alt=""
            className="aspect-square w-full object-cover md:max-w-sm"
          />
        ) : null}
        <div>
          <h1 className="text-4xl font-medium tracking-tight">{product.name}</h1>
          {product.code ? (
            <p className="mt-3 text-sm tabular-nums">
              Código {product.code}
              {product.variant ? ` · ${product.variant}` : ""}
            </p>
          ) : null}
          <p className="mt-4 text-3xl tabular-nums">{formatCOP(product.price)} c/u</p>
          {product.price_6 != null ? (
            <p className="mt-2 text-sm tabular-nums">6 unidades {formatCOP(product.price_6)} c/u</p>
          ) : null}
          {product.price_12 != null ? (
            <p className="mt-2 text-sm tabular-nums">12 unidades {formatCOP(product.price_12)} c/u</p>
          ) : null}
          {min > 0 ? (
            <p className="mt-3 text-sm tabular-nums">
              Mínimo {min} unidades: {formatCOP(product.price)} c/u
            </p>
          ) : null}
          <p className={`mt-3 text-sm ${product.available ? "" : "text-sold"}`}>
            {product.available ? "Disponible" : "Agotado"}
          </p>
          {variants.length > 1 ? (
            <div className="mt-6">
              <p className="text-sm font-medium">Variación</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {variants.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/p/${item.slug}`}
                      aria-current={item.id === product.id ? "page" : undefined}
                      className={`inline-flex h-11 items-center border px-4 text-sm ${
                        item.id === product.id ? "border-ink" : "border-line"
                      }`}
                    >
                      {item.variant || item.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="mt-6 max-w-md">
            <AddButton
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
                image: product.image,
                code: product.code,
                variant: product.variant,
              }}
            />
          </div>
          {product.description ? (
            <p className="mt-8 max-w-prose leading-7">{product.description}</p>
          ) : null}
        </div>
      </div>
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
