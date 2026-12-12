import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CategoryRail } from "@/components/catalog/CategoryRail";
import { Pagination } from "@/components/catalog/Pagination";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { getCategories, getCategory, getProducts, pageFrom } from "@/lib/api";

type CategoryParams = { params: Promise<{ slug: string }> };

export default function CategoryPage({
  params,
  searchParams,
}: CategoryParams & Pick<PageProps<"/">, "searchParams">) {
  return (
    <Suspense fallback={<p className="px-4 py-8 text-sm">Cargando categoría…</p>}>
      <CategoryCatalog params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function CategoryCatalog({
  params,
  searchParams,
}: CategoryParams & Pick<PageProps<"/">, "searchParams">) {
  const { slug } = await params;
  const page = pageFrom((await searchParams).page);
  const [categories, category, products] = await Promise.all([
    getCategories(),
    getCategory(slug),
    getProducts({ category: slug, page }),
  ]);
  // shortcut: notFound() after Suspense keeps HTTP 200 and Next adds noindex; a real 404 status needs cacheComponents off.
  if (!category) notFound();

  return (
    <>
      <CategoryRail categories={categories} activeSlug={slug} />
      <section className="mx-auto max-w-6xl">
        <h1 className="px-4 pt-8 pb-4 text-2xl font-medium tracking-tight">{category.name}</h1>
        <ProductGrid products={products.items} />
        <Pagination
          page={products.page}
          pageSize={products.page_size}
          total={products.total}
          path={`/c/${slug}`}
        />
      </section>
    </>
  );
}
