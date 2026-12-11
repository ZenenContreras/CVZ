export type Category = {
  id: number;
  parent_id?: number;
  name: string;
  slug: string;
  children: Category[];
};

export type Product = {
  id: number;
  category_id: number;
  name: string;
  slug: string;
  description: string;
  price: number;
  stock: number;
};

export type ProductPage = {
  items: Product[];
  total: number;
  page: number;
  page_size: number;
};

function apiURL(path: string) {
  const base = process.env.API_URL ?? "http://localhost:8080";
  return `${base}${path}`;
}

export function pageFrom(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export function formatCOP(price: number) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(price);
}

export function getCategories() {
  return getJSON<Category[]>("/api/categories");
}

export async function getCategory(slug: string) {
  const res = await fetch(apiURL(`/api/categories/${encodeURIComponent(slug)}`));
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${res.status} /api/categories/${slug}`);
  return res.json() as Promise<Category>;
}

export function getProducts(opts: { category?: string; page?: number } = {}) {
  const q = new URLSearchParams();
  if (opts.category) q.set("category", opts.category);
  if (opts.page && opts.page > 1) q.set("page", String(opts.page));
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
