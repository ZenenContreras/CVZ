import type { Metadata } from "next";
import { getCategory, getProduct } from "@/lib/api";

export const SITE_NAME = "Cacharrería y Variedades Zuluaga";
export const SITE_ORIGIN = "https://cacharreriazuluaga.com";

export function storeUrl(path: string) {
  return path === "/" ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${path}`;
}

export function clip(text: string, max = 160) {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1).trimEnd()}…`;
}

const missing: Metadata = { robots: { index: false, follow: true } };

export async function categoryMetadata(slug: string): Promise<Metadata> {
  const category = await getCategory(slug);
  if (!category) return missing;
  return {
    title: `${category.name} en Valledupar`,
    description: `Productos de ${category.name} en ${SITE_NAME}, Valledupar.`,
    alternates: { canonical: storeUrl(`/c/${category.slug}`) },
  };
}

export async function productMetadata(slug: string): Promise<Metadata> {
  const product = await getProduct(slug);
  if (!product) return missing;
  return {
    title: { absolute: `${product.name} · ${SITE_NAME}` },
    description: clip(product.description) || `${product.name} en ${SITE_NAME}, Valledupar.`,
    alternates: { canonical: storeUrl(`/p/${product.slug}`) },
  };
}
