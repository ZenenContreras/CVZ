import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CatalogSection } from "@/components/catalog/CatalogSection";
import { CategoryFilters } from "@/components/catalog/CategoryFilters";
import { ProductGridSkeleton } from "@/components/catalog/ProductGridSkeleton";
import { getCategory, getProducts, intFrom, pageFrom, textFrom } from "@/lib/api";

type CategoryParams = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    page?: string;
    q?: string;
    subcategoria?: string;
    min_price?: string;
    max_price?: string;
  }>;
};

export default function CategoryPage({ params, searchParams }: CategoryParams) {
  return (
    <Suspense
      fallback={
        <section className="mx-auto max-w-6xl pt-10 pb-8">
          <div className="h-10 w-56 bg-line mx-4 mb-8" aria-hidden="true" />
          <ProductGridSkeleton />
        </section>
      }
    >
      <CategoryShell params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function CategoryShell({ params, searchParams }: CategoryParams) {
  const { slug } = await params;
  const category = await getCategory(slug);
  // shortcut: notFound() after Suspense keeps HTTP 200 and Next adds noindex; a real 404 status needs cacheComponents off.
  if (!category) notFound();

  const query = await searchParams;
  const path = `/c/${slug}`;

  return (
    <section className="mx-auto max-w-6xl pt-10 pb-8">
      <h1 className="px-4 pb-8 text-3xl font-medium tracking-tight sm:text-4xl">{category.name}</h1>
      <CategoryFilters
        path={path}
        subs={category.children}
        subcategoria={textFrom(query.subcategoria) || undefined}
        minPrice={intFrom(query.min_price)}
        maxPrice={intFrom(query.max_price)}
      />
      <Suspense fallback={<ProductGridSkeleton />}>
        <CategoryProducts slug={slug} category={category} searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function CategoryProducts({
  slug,
  category,
  searchParams,
}: {
  slug: string;
  category: NonNullable<Awaited<ReturnType<typeof getCategory>>>;
  searchParams: CategoryParams["searchParams"];
}) {
  const query = await searchParams;
  const q = textFrom(query.q);
  const sub = textFrom(query.subcategoria);
  const child = category.children.find((item) => item.slug === sub);
  const categorySlug = child?.slug ?? slug;
  const minPrice = intFrom(query.min_price);
  const maxPrice = intFrom(query.max_price);
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    return (
      <p className="px-4 text-sm text-sold" role="alert">
        El precio mínimo no puede ser mayor que el máximo.
      </p>
    );
  }
  const products = await getProducts({
    category: categorySlug,
    page: pageFrom(query.page),
    q,
    minPrice,
    maxPrice,
  });

  return (
    <CatalogSection
      title=""
      hideTitle
      products={products}
      path={`/c/${slug}`}
      query={{
        q: q || undefined,
        subcategoria: child ? child.slug : undefined,
        min_price: minPrice !== undefined ? String(minPrice) : undefined,
        max_price: maxPrice !== undefined ? String(maxPrice) : undefined,
      }}
    />
  );
}
