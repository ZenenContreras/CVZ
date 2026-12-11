import Link from "next/link";
import { formatCOP, type Product } from "@/lib/api";

export function ProductCard({ product }: { product: Product }) {
  return (
    <article className="flex h-full flex-col rounded-lg border border-stone-200 bg-white p-4">
      <div aria-hidden className="mb-3 h-24 rounded bg-stone-200" />
      <h2 className="font-semibold">
        <Link
          href={`/p/${product.slug}`}
          className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
        >
          {product.name}
        </Link>
      </h2>
      <p className="mt-1 text-stone-700">{formatCOP(product.price)}</p>
      <p className="mt-2 text-sm text-stone-600">
        {product.stock > 0 ? `Disponibles: ${product.stock}` : "Agotado"}
      </p>
    </article>
  );
}
