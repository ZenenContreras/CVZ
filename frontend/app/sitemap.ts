import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { getCategories, getProducts, type Category } from "@/lib/api";
import { storeUrl } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // El build de Docker no tiene API; sin esto Next prerenderiza el sitemap y el build cae.
  await connection();
  return catalogSitemap();
}

async function catalogSitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");

  const urls: MetadataRoute.Sitemap = [{ url: storeUrl("/") }];
  for (const slug of categorySlugs(await getCategories())) {
    urls.push({ url: storeUrl(`/c/${slug}`) });
  }

  // shortcut: OFFSET de a 100; si el catálogo pasa de un millón de filas, generateSitemaps.
  for (let page = 1; page <= 10000; page++) {
    const batch = await getProducts({ page, pageSize: 100 });
    for (const product of batch.items) {
      urls.push({ url: storeUrl(`/p/${product.slug}`) });
    }
    if (batch.items.length === 0 || page * batch.page_size >= batch.total) break;
  }
  return urls;
}

function categorySlugs(categories: Category[]): string[] {
  const slugs: string[] = [];
  for (const category of categories) {
    slugs.push(category.slug);
    slugs.push(...categorySlugs(category.children ?? []));
  }
  return slugs;
}
