import Link from "next/link";
import { formatCOP, type Product } from "@/lib/api";
import { AddButton } from "@/components/cart/AddButton";

export function ProductCard({ product }: { product: Product }) {
  return (
    <article className="flex h-full flex-col bg-paper p-3">
      <h2 className="text-sm font-medium leading-5">
        <Link href={`/p/${product.slug}`} className="hover:underline">
          {product.name}
        </Link>
      </h2>
      <p className="mt-2 text-sm tabular-nums">{formatCOP(product.price)}</p>
      <p className={`mt-1 text-sm ${product.available ? "" : "text-sold"}`}>
        {product.available ? "Disponible" : "Agotado"}
      </p>
      <div className="mt-auto pt-4">
        <AddButton product={product} />
      </div>
    </article>
  );
}
