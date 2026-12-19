"use client";

import { useEffect, useState } from "react";
import { AddButton } from "@/components/cart/AddButton";
import type { Product, ProductVariant } from "@/lib/api";
import { formatCOP, variantSlug } from "@/lib/order";

export function ProductBuy({ product, variacion }: { product: Product; variacion?: string }) {
  const variants = product.variants ?? [];
  const pick = variants.find((item) => item.available && variantSlug(item.name) === variacion);
  const first = variants.find((item) => item.available) ?? null;
  const [selected, setSelected] = useState<ProductVariant | null>(pick ?? first);
  const image = selected?.image || product.image;
  const mix = variants.filter((item) => item.available).length > 1;
  const canAdd = product.available && (variants.length === 0 || Boolean(selected?.available));
  const min = product.min_qty > 1 ? product.min_qty : 0;
  useEffect(() => {
    const id = requestAnimationFrame(() => window.scrollTo(0, 0));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div
      className={`mt-6 grid gap-8 md:items-start ${
        image ? "md:grid-cols-[minmax(0,20rem)_1fr] lg:grid-cols-[minmax(0,24rem)_1fr]" : ""
      }`}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- the file is served by the API
        <img src={image} alt={product.name} className="aspect-square w-full object-cover md:max-w-sm" />
      ) : null}
      <div>
        <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">{product.name}</h1>
        {product.code || min > 0 ? (
          <p className="mt-3 flex items-baseline justify-between gap-4 text-sm tabular-nums">
            <span>{product.code ? `Código ${product.code}` : null}</span>
            {min > 0 ? <span>Min {min} u</span> : null}
          </p>
        ) : null}
        <p className="mt-4 text-3xl tabular-nums">{formatCOP(product.price)} c/u</p>
        {product.price_6 != null ? (
          <p className="mt-2 text-sm tabular-nums">6 unidades {formatCOP(product.price_6)} c/u</p>
        ) : null}
        {product.price_12 != null ? (
          <p className="mt-2 text-sm tabular-nums">12 unidades {formatCOP(product.price_12)} c/u</p>
        ) : null}
        <p className={`mt-3 text-sm ${product.available ? "" : "text-sold"}`}>
          {product.available ? "Disponible" : "Agotado"}
        </p>
        {variants.length > 0 ? (
          <div className="mt-6">
            <p className="text-sm font-medium">{product.variant_label?.trim() || "Variación"}</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {variants.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={selected?.id === item.id}
                    disabled={!item.available}
                    className={`inline-flex h-11 items-center border px-4 text-sm disabled:text-sold ${
                      selected?.id === item.id ? "border-ink" : "border-line"
                    }`}
                    onClick={() => {
                      if (!item.available) return;
                      setSelected(item);
                    }}
                  >
                    {item.available ? item.name : `${item.name} · Agotado`}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="mt-6 max-w-md">
          <AddButton
            key={`${product.id}-${selected?.id ?? 0}`}
            product={{
              id: product.id,
              slug: product.slug,
              name: product.name,
              price: product.price,
              available: canAdd,
              min_qty: product.min_qty,
              price_6: product.price_6,
              price_12: product.price_12,
              image: image || undefined,
              code: product.code,
              variant: selected?.name,
              variant_id: selected?.id,
              mix,
            }}
          />
        </div>
        {product.description ? (
          <p className="mt-8 max-w-prose leading-7">{product.description}</p>
        ) : null}
      </div>
    </div>
  );
}
