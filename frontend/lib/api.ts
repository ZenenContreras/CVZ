export type Brand = {
  id: number;
  name: string;
  slug: string;
};

export type Category = {
  id: number;
  parent_id?: number;
  name: string;
  slug: string;
  image: string;
  children: Category[];
  brands?: Brand[];
  price_min?: number;
  price_max?: number;
};

export type ProductVariant = {
  id: number;
  name: string;
  image: string;
  available: boolean;
};

export type Product = {
  id: number;
  category_id: number | null;
  brand_id: number | null;
  name: string;
  slug: string;
  description: string;
  price: number;
  price_6: number | null;
  price_12: number | null;
  available: boolean;
  active: boolean;
  code: string;
  variant_label: string;
  image: string;
  min_qty: number;
  has_variants?: boolean;
  variants?: ProductVariant[];
};

export type ProductPage = {
  items: Product[];
  total: number;
  page: number;
  page_size: number;
};

export function apiURL(path: string) {
  const base = process.env.API_URL ?? "http://localhost:8080";
  return `${base}${path}`;
}

export function pageFrom(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export { formatCOP } from "./order";

export function getCategories() {
  return getJSON<Category[]>("/api/categories");
}

export async function getCategory(slug: string) {
  const res = await fetch(apiURL(`/api/categories/${encodeURIComponent(slug)}`));
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${res.status} /api/categories/${slug}`);
  return res.json() as Promise<Category>;
}

export function textFrom(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim() ?? "";
}

export function intFrom(value: string | string[] | undefined) {
  const raw = textFrom(value);
  if (!raw) return undefined;
  const n = Number(raw);
  return Number.isInteger(n) ? n : undefined;
}

export function getProducts(
  opts: {
    category?: string;
    brand?: string;
    page?: number;
    pageSize?: number;
    q?: string;
    minPrice?: number;
    maxPrice?: number;
  } = {},
) {
  const q = new URLSearchParams();
  if (opts.category) q.set("category", opts.category);
  if (opts.brand) q.set("brand", opts.brand);
  if (opts.q) q.set("q", opts.q);
  if (opts.minPrice !== undefined) q.set("min_price", String(opts.minPrice));
  if (opts.maxPrice !== undefined) q.set("max_price", String(opts.maxPrice));
  if (opts.page && opts.page > 1) q.set("page", String(opts.page));
  if (opts.pageSize && opts.pageSize !== 24) q.set("page_size", String(opts.pageSize));
  const qs = q.toString();
  return getJSON<ProductPage>(`/api/products${qs ? `?${qs}` : ""}`);
}

export async function getProduct(slug: string) {
  const res = await fetch(apiURL(`/api/products/${encodeURIComponent(slug)}`));
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${res.status} /api/products/${slug}`);
  return res.json() as Promise<Product>;
}

async function getJSON<T>(path: string): Promise<T> {
  const res = await fetch(apiURL(path));
  if (!res.ok) throw new Error(`API ${res.status} ${path}`);
  return res.json() as Promise<T>;
}
