import { Suspense } from "react";
import { CategoryRail } from "@/components/catalog/CategoryRail";
import { Pagination } from "@/components/catalog/Pagination";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { getCategories, getProducts, pageFrom } from "@/lib/api";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<p className="px-4 py-8 text-sm">Cargando catálogo…</p>}>
      <HomeCatalog searchParams={searchParams} />
    </Suspense>
  );
}

async function HomeCatalog({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const page = pageFrom((await searchParams).page);
  const [categories, products] = await Promise.all([getCategories(), getProducts({ page })]);

  return (
    <>
      <CategoryRail categories={categories} />
      <section className="mx-auto max-w-6xl">
        <h1 className="px-4 pt-8 pb-4 text-2xl font-medium tracking-tight">Catálogo</h1>
        <ProductGrid products={products.items} />
        <Pagination page={products.page} pageSize={products.page_size} total={products.total} />
      </section>
    </>
  );
}
