import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Hero } from "@/components/catalog/Hero";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { ProductGridSkeleton } from "@/components/catalog/ProductGridSkeleton";
import { getCategories, getProducts, textFrom, type Category } from "@/lib/api";

export default function Home({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  return (
    <>
      <Hero />
      <Suspense fallback={<HomeSkeleton />}>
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
    const params = new URLSearchParams({ q });
    if (query.page) params.set("page", Array.isArray(query.page) ? query.page[0] : query.page);
    redirect(`/buscar?${params.toString()}`);
  }

  const categories = await getCategories();
  if (categories.length === 0) {
    return (
      <div id="categorias" className="mx-auto max-w-6xl px-4 py-16">
        <p className="text-sm">Las categorías todavía no tienen productos.</p>
      </div>
    );
  }

  return (
    <div id="categorias" className="mx-auto max-w-6xl">
      {categories.map((category) => (
        <Department key={category.id} category={category} />
      ))}
    </div>
  );
}

function Department({ category }: { category: Category }) {
  return (
    <section className="border-t border-line py-12 sm:py-16">
      <div className="mb-8 flex items-end justify-between gap-4 px-4">
        <h2 className="text-3xl font-medium tracking-tight sm:text-4xl">{category.name}</h2>
        <Link href={`/c/${category.slug}`} className="shrink-0 text-sm underline underline-offset-4">
          Ver todo
        </Link>
      </div>
      <Suspense fallback={<ProductGridSkeleton count={4} />}>
        <DepartmentProducts slug={category.slug} />
      </Suspense>
    </section>
  );
}

async function DepartmentProducts({ slug }: { slug: string }) {
  const products = await getProducts({ category: slug, pageSize: 4 });
  if (products.total === 0) {
    return <p className="px-4 text-sm">Esta categoría todavía no tiene productos.</p>;
  }
  return <ProductGrid products={products.items} />;
}

function HomeSkeleton() {
  return (
    <div id="categorias" className="mx-auto max-w-6xl">
      <section className="border-t border-line py-12 sm:py-16">
        <div className="mb-8 h-10 w-48 bg-line mx-4" aria-hidden="true" />
        <ProductGridSkeleton count={4} />
      </section>
    </div>
  );
}
