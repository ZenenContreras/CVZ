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
          <img src={product.image} alt="" className="aspect-square w-full object-cover" />
        </Link>
      ) : null}
      <div className="flex flex-1 flex-col gap-2">
        {product.code ? (
          <p className="text-sm tabular-nums">
            {product.code}
            {product.variant ? ` · ${product.variant}` : ""}
          </p>
        ) : null}
        <h2 className="text-base font-medium leading-6">
          <Link href={`/p/${product.slug}`} className="hover:underline">
            {product.name}
          </Link>
        </h2>
        <p className="text-base tabular-nums">{formatCOP(product.price)} c/u</p>
        {product.price_6 != null ? (
          <p className="text-sm tabular-nums">6 unidades {formatCOP(product.price_6)} c/u</p>
        ) : null}
        {product.price_12 != null ? (
          <p className="text-sm tabular-nums">12 unidades {formatCOP(product.price_12)} c/u</p>
        ) : null}
        {min > 0 ? (
          <p className="text-sm tabular-nums">
            Mínimo {min} unidades: {formatCOP(product.price)} c/u
          </p>
        ) : null}
        <p className={`text-sm ${product.available ? "" : "text-sold"}`}>
          {product.available ? "Disponible" : "Agotado"}
        </p>
        <div className="mt-auto pt-3">
          <AddButton product={product} />
        </div>
      </div>
    </article>
  );
}
