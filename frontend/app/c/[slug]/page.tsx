import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CategoryTree } from "@/components/catalog/CategoryTree";
import { Pagination } from "@/components/catalog/Pagination";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { getCategory, getProducts, pageFrom } from "@/lib/api";

type CategoryParams = { params: Promise<{ slug: string }> };

export default function CategoryPage({
  params,
  searchParams,
}: CategoryParams & Pick<PageProps<"/">, "searchParams">) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-5xl px-4 py-8">Cargando categoría…</p>}>
      <CategoryCatalog params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function CategoryCatalog({
  params,
  searchParams,
}: CategoryParams & Pick<PageProps<"/">, "searchParams">) {
  const { slug } = await params;
  const category = await getCategory(slug);
  // shortcut: notFound() after Suspense keeps HTTP 200 and Next adds noindex; a real 404 status needs cacheComponents off.
  if (!category) notFound();
  const products = await getProducts({
    category: slug,
    page: pageFrom((await searchParams).page),
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-semibold">{category.name}</h1>
      {category.children.length > 0 && (
        <nav aria-label="Subcategorías" className="mt-4">
          <CategoryTree categories={category.children} />
        </nav>
      )}
      <div className="mt-8">
        <ProductGrid products={products.items} />
        <Pagination
          page={products.page}
          pageSize={products.page_size}
          total={products.total}
          path={`/c/${slug}`}
        />
      </div>
    </div>
  );
}
