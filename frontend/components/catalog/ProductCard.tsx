import Link from "next/link";
import { formatCOP, type Product } from "@/lib/api";
import { AddButton } from "@/components/cart/AddButton";

export function ProductCard({ product }: { product: Product }) {
  const min = product.min_qty > 1 ? product.min_qty : 0;
  return (
    <article className="flex h-full flex-col">
      {product.image ? (
        <Link href={`/p/${product.slug}`} className="mb-4 block bg-paper">
          {/* eslint-disable-next-line @next/next/no-img-element -- the file is served by the API */}
          <img src={product.image} alt={product.name} loading="lazy" className="aspect-square w-full object-cover" />
        </Link>
      ) : null}
      <div className="flex flex-1 flex-col gap-2">
        {product.code || min > 0 ? (
          <p className="flex items-baseline justify-between gap-3 text-sm tabular-nums">
            <span>{product.code || null}</span>
            {min > 0 ? <span>Min {min} u</span> : null}
          </p>
        ) : null}
        <h2 className="text-base font-medium leading-6">
          <Link href={`/p/${product.slug}`} className="hover:underline">
            {product.name}
          </Link>
        </h2>
        <p className="text-base tabular-nums">{formatCOP(product.price)} c/u</p>
        {product.price_6 != null ? (
          <p className="text-sm tabular-nums">6 u {formatCOP(product.price_6)} c/u</p>
        ) : null}
        {product.price_12 != null ? (
          <p className="text-sm tabular-nums">12 u {formatCOP(product.price_12)} c/u</p>
        ) : null}
        <div className="mt-auto pt-3">
          {product.has_variants ? (
            <Link
              href={`/p/${product.slug}`}
              className="flex h-11 w-full items-center justify-center border border-ink bg-ink text-sm text-paper"
            >
              Elegir Opciones
            </Link>
          ) : (
            <AddButton product={{ ...product, mix: true }} />
          )}
        </div>
      </div>
    </article>
  );
}
