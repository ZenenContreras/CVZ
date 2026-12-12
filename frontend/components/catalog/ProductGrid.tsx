import type { Product } from "@/lib/api";
import { ProductCard } from "@/components/catalog/ProductCard";

export function ProductGrid({ products }: { products: Product[] }) {
  if (products.length === 0) {
    return <p className="px-4 py-8 text-sm">No hay productos.</p>;
  }
  return (
    <ul className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
      {products.map((product) => (
        <li key={product.id} className="-mt-px -ml-px border border-line bg-paper">
          <ProductCard product={product} />
        </li>
      ))}
    </ul>
  );
}
