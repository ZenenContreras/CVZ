import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogSection } from "@/components/catalog/CatalogSection";
import { ProductGridSkeleton } from "@/components/catalog/ProductGridSkeleton";
import { getProducts, pageFrom, textFrom } from "@/lib/api";

export const metadata: Metadata = {
  title: "Buscar",
  robots: { index: false, follow: true },
};

export default function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <section className="mx-auto max-w-6xl pt-10 pb-8">
          <div className="px-4 pb-8">
            <div className="h-10 w-64 bg-line" aria-hidden="true" />
          </div>
          <ProductGridSkeleton />
        </section>
      }
    >
      <SearchResults searchParams={searchParams} />
    </Suspense>
  );
}

async function SearchResults({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const query = await searchParams;
  const q = textFrom(query.q);
  if (!q) {
    return (
      <section className="mx-auto max-w-6xl px-4 pt-10 pb-8">
        <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">Buscar</h1>
        <p className="mt-4 text-sm">Escribe un código o un nombre arriba.</p>
      </section>
    );
  }

  const products = await getProducts({ q, page: pageFrom(query.page) });
  return (
    <CatalogSection
      title={`Resultados de “${q}”`}
      products={products}
      path="/buscar"
      query={{ q }}
    />
  );
}
