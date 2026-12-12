import type { ProductPage } from "@/lib/api";
import { Pagination } from "@/components/catalog/Pagination";
import { ProductGrid } from "@/components/catalog/ProductGrid";

export function CatalogSection({
  title,
  products,
  path,
  query,
  hideTitle = false,
}: {
  title: string;
  products: ProductPage;
  path: string;
  query?: Record<string, string | undefined>;
  hideTitle?: boolean;
}) {
  return (
    <section className={hideTitle ? undefined : "mx-auto max-w-6xl pt-10 pb-8"}>
      {!hideTitle ? (
        <h1 className="px-4 pb-8 text-3xl font-medium tracking-tight sm:text-4xl">{title}</h1>
      ) : null}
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
