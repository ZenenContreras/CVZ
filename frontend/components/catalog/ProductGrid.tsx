import type { Product } from "@/lib/api";
import { ProductCard } from "@/components/catalog/ProductCard";

export function ProductGrid({ products, empty = "No hay productos." }: { products: Product[]; empty?: string }) {
  if (products.length === 0) {
    return <p className="px-4 text-sm">{empty}</p>;
  }
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-10 px-4 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
      {products.map((product) => (
        <li key={product.id} className="min-w-0">
          <ProductCard product={product} />
        </li>
      ))}
    </ul>
  );
}
