import { Suspense } from "react";
import Link from "next/link";
import { Hero } from "@/components/catalog/Hero";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { CatalogSection } from "@/components/catalog/CatalogSection";
import { getCategories, getProducts, pageFrom, textFrom, type Category } from "@/lib/api";

export default function Home({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  return (
    <>
      <Hero />
      <Suspense fallback={<p className="px-4 py-10 text-sm">Cargando productos…</p>}>
        <HomeBody searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function HomeBody({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const query = await searchParams;
  const q = textFrom(query.q);
  if (q) {
    const products = await getProducts({ q, page: pageFrom(query.page) });
    return (
      <CatalogSection
        title={`Resultados de “${q}”`}
        products={products}
        path="/"
        query={{ q }}
      />
    );
  }

  const categories = await getCategories();
  const blocks = await Promise.all(
    categories.map(async (category) => ({
      category,
      products: await getProducts({ category: category.slug, pageSize: 4 }),
    })),
  );
  const filled = blocks.filter((block) => block.products.total > 0);

  return (
    <div id="departamentos" className="mx-auto max-w-6xl">
      {filled.length === 0 ? (
        <p className="px-4 py-16 text-sm">Los departamentos todavía no tienen productos.</p>
      ) : (
        filled.map(({ category, products }) => (
          <Department key={category.id} category={category} products={products.items} total={products.total} />
        ))
      )}
    </div>
  );
}

function Department({
  category,
  products,
  total,
}: {
  category: Category;
  products: Awaited<ReturnType<typeof getProducts>>["items"];
  total: number;
}) {
  return (
    <section className="border-t border-line py-12 sm:py-16">
      <div className="mb-8 flex items-end justify-between gap-4 px-4">
        <h2 className="text-3xl font-medium tracking-tight sm:text-4xl">{category.name}</h2>
        <Link href={`/c/${category.slug}`} className="shrink-0 text-sm underline underline-offset-4">
          {total > 0 ? `Ver todo (${total})` : "Ver todo"}
        </Link>
      </div>
      <ProductGrid products={products} />
    </section>
  );
}
