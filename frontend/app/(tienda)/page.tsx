import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Hero } from "@/components/catalog/Hero";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { ProductGridSkeleton } from "@/components/catalog/ProductGridSkeleton";
import { getCategories, getProducts, textFrom, type Category } from "@/lib/api";
import { SITE_NAME, storeUrl } from "@/lib/seo";

export const metadata: Metadata = {
  alternates: { canonical: storeUrl("/") },
};

const storeJsonLd = {
  "@context": "https://schema.org",
  "@type": "HardwareStore",
  name: SITE_NAME,
  url: storeUrl("/"),
  telephone: "+57 310 780 0741",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Carrera 7 #18B-23, Galería",
    addressLocality: "Valledupar",
    addressRegion: "Cesar",
    addressCountry: "CO",
  },
  openingHoursSpecification: {
    "@type": "OpeningHoursSpecification",
    dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    opens: "08:00",
    closes: "16:40",
  },
  sameAs: ["https://www.instagram.com/cvz_s.a.s/"],
};

export default function Home({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(storeJsonLd) }} />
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
    <div className="mx-auto max-w-6xl">
      <section id="categorias" className="border-t border-line px-4 py-12 sm:py-16">
        <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-4 lg:gap-x-6">
          {categories.map((category) => (
            <li key={category.id}>
              <Link href={`/c/${category.slug}`} className="block">
                {category.image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- the file is served by the API
                  <img src={category.image} alt={category.name} loading="lazy" className="aspect-square w-full object-cover" />
                ) : (
                  <span className="block aspect-square w-full bg-line" aria-hidden="true" />
                )}
                <span className="mt-3 block text-center text-base font-medium">{category.name}</span>
                <span className="mt-1 block text-center text-sm text-ink/50">
                  ({category.product_count} {category.product_count === 1 ? "producto" : "productos"})
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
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
    <div className="mx-auto max-w-6xl">
      <section id="categorias" className="border-t border-line px-4 py-12 sm:py-16">
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-hidden="true">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i} className="aspect-square bg-line" />
          ))}
        </ul>
      </section>
    </div>
  );
}
