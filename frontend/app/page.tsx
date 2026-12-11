import { Suspense } from "react";
import { CategoryTree } from "@/components/catalog/CategoryTree";
import { Pagination } from "@/components/catalog/Pagination";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { getCategories, getProducts, pageFrom } from "@/lib/api";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-5xl px-4 py-8">Cargando catálogo…</p>}>
      <HomeCatalog searchParams={searchParams} />
    </Suspense>
  );
}

async function HomeCatalog({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const page = pageFrom((await searchParams).page);
  const [categories, products] = await Promise.all([
    getCategories(),
    getProducts({ page }),
  ]);

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-8 md:grid-cols-[16rem_1fr]">
      <nav aria-label="Categorías">
        <h1 className="mb-3 text-xl font-semibold">Catálogo</h1>
        <CategoryTree categories={categories} />
      </nav>
      <section>
        <ProductGrid products={products.items} />
        <Pagination page={products.page} pageSize={products.page_size} total={products.total} />
      </section>
    </div>
  );
}
