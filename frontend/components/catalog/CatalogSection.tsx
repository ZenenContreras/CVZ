import type { ProductPage } from "@/lib/api";
import { Pagination } from "@/components/catalog/Pagination";
import { ProductGrid } from "@/components/catalog/ProductGrid";

export function CatalogSection({
  title,
  products,
  path,
  query,
}: {
  title: string;
  products: ProductPage;
  path: string;
  query?: Record<string, string | undefined>;
}) {
  return (
    <section className="mx-auto max-w-6xl pt-10 pb-8">
      <h1 className="px-4 pb-8 text-3xl font-medium tracking-tight sm:text-4xl">{title}</h1>
      <ProductGrid products={products.items} />
      <Pagination
        page={products.page}
        pageSize={products.page_size}
        total={products.total}
        path={path}
        query={query}
      />
    </section>
  );
}
