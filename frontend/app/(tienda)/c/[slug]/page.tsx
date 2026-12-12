import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CatalogSection } from "@/components/catalog/CatalogSection";
import { getCategory, getProducts, pageFrom, textFrom } from "@/lib/api";

type CategoryParams = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; q?: string }>;
};

export default function CategoryPage({ params, searchParams }: CategoryParams) {
  return (
    <Suspense fallback={<p className="px-4 py-10 text-sm">Cargando productos…</p>}>
      <CategoryCatalog params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function CategoryCatalog({ params, searchParams }: CategoryParams) {
  const { slug } = await params;
  const query = await searchParams;
  const q = textFrom(query.q);
  const [category, products] = await Promise.all([
    getCategory(slug),
    getProducts({ category: slug, page: pageFrom(query.page), q }),
  ]);
  // shortcut: notFound() after Suspense keeps HTTP 200 and Next adds noindex; a real 404 status needs cacheComponents off.
  if (!category) notFound();

  return (
    <CatalogSection
      title={category.name}
      products={products}
      path={`/c/${slug}`}
      query={q ? { q } : undefined}
    />
  );
}
