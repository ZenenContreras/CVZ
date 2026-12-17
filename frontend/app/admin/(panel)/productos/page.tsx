import { Suspense } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { ActionForm } from "@/components/admin/ActionForm";
import { AdminListSkeleton } from "@/components/admin/AdminSkeleton";
import { ProductFilters } from "@/components/admin/ProductFilters";
import { Pagination } from "@/components/catalog/Pagination";
import { deleteProduct } from "@/lib/admin";
import { formatCOP, getCategories, pageFrom, textFrom } from "@/lib/api";
import { getAdminProducts } from "@/lib/admin-api";
import { flatCategories } from "@/lib/categories";
import { publicAdminPath } from "@/lib/admin-path";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; categoria?: string; q?: string; eliminar?: string; seguro?: string }>;
}) {
  const nuevo = publicAdminPath((await headers()).get("host") ?? "", "/admin/productos/nuevo");
  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-semibold">Productos</h1>
        <Link href={nuevo} className="rounded bg-stone-900 px-4 py-2 text-white">
          Nuevo producto
        </Link>
      </div>
      <Suspense fallback={<FiltersSkeleton />}>
        <ProductFiltersLoader searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<AdminListSkeleton />}>
        <ProductList searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

function FiltersSkeleton() {
  return (
    <div className="mb-6 flex flex-wrap items-end gap-3" aria-busy="true" aria-hidden="true">
      <div className="h-16 w-40 bg-stone-200" />
      <div className="h-16 w-40 bg-stone-200" />
      <div className="h-16 min-w-56 flex-1 bg-stone-200" />
      <div className="h-10 w-20 bg-stone-200" />
    </div>
  );
}

async function ProductFiltersLoader({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; categoria?: string; q?: string; eliminar?: string; seguro?: string }>;
}) {
  const query = await searchParams;
  const categoria = typeof query.categoria === "string" ? query.categoria : "";
  const q = textFrom(query.q);
  const categories = await getCategories();
  return <ProductFilters categories={categories} categoria={categoria} q={q} />;
}

async function ProductList({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; categoria?: string; q?: string; eliminar?: string; seguro?: string }>;
}) {
  const query = await searchParams;
  const categoria = typeof query.categoria === "string" ? query.categoria : "";
  const q = textFrom(query.q);
  const page = typeof query.page === "string" ? query.page : "";
  const eliminar = typeof query.eliminar === "string" ? query.eliminar : "";
  const seguro = query.seguro === "1";
  const list = { categoria, q, page };
  const [categories, products] = await Promise.all([
    getCategories(),
    getAdminProducts({ categoria, page: pageFrom(query.page), q }),
  ]);
  const flat = flatCategories(categories);
  const names = new Map(flat.map((category) => [category.id, category.label]));
  const host = (await headers()).get("host") ?? "";
  const base = publicAdminPath(host, "/admin/productos");

  return (
    <>
      {products.items.length === 0 ? (
        <p>No hay productos.</p>
      ) : (
        <ul className="divide-y divide-stone-200 border border-stone-200 bg-white">
          {products.items.map((product) => (
            <li key={product.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-3 sm:px-4">
              <div className="min-w-0">
                <p className="font-semibold">
                  {product.code ? <span className="mr-2 text-xs font-normal tabular-nums">{product.code}</span> : null}
                  {product.name}
                </p>
                <p className="text-sm text-stone-600">
                  {formatCOP(product.price)} · {product.category_id ? names.get(product.category_id) ?? "Categoría" : "Sin categoría"} ·{" "}
                  {product.available ? "Disponible" : "Agotado"}
                  {product.active ? "" : " · Oculto"}
                </p>
              </div>
              <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-x-3 gap-y-1">
                <Link
                  href={publicAdminPath(host, `/admin/productos/${product.id}`)}
                  className="inline-flex h-10 items-center text-sm hover:underline"
                >
                  Editar
                </Link>
                {eliminar === String(product.id) && seguro ? (
                  <ActionForm
                    action={deleteProduct}
                    className="flex max-w-full flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm"
                  >
                    <input type="hidden" name="id" value={product.id} />
                    <p>¿Seguro? Se quita del catálogo, con sus variaciones, y no se puede deshacer.</p>
                    <button type="submit" className="inline-flex h-10 items-center text-red-800 hover:underline">
                      Sí, borrarlo
                    </button>
                    <Link href={listHref(base, list)} scroll={false} className="inline-flex h-10 items-center hover:underline">
                      Cancelar
                    </Link>
                  </ActionForm>
                ) : eliminar === String(product.id) ? (
                  <p className="flex max-w-full flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm">
                    <span>¿Estás seguro de borrarlo?</span>
                    <Link
                      href={listHref(base, list, { eliminar: String(product.id), seguro: true })}
                      scroll={false}
                      className="inline-flex h-10 items-center text-red-800 hover:underline"
                    >
                      Sí, estoy seguro
                    </Link>
                    <Link href={listHref(base, list)} scroll={false} className="inline-flex h-10 items-center hover:underline">
                      Cancelar
                    </Link>
                  </p>
                ) : (
                  <Link
                    href={listHref(base, list, { eliminar: String(product.id) })}
                    scroll={false}
                    className="inline-flex h-10 items-center text-sm text-red-800 hover:underline"
                  >
                    Eliminar
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination
        page={products.page}
        pageSize={products.page_size}
        total={products.total}
        path={base}
        query={{ ...(categoria ? { categoria } : {}), ...(q ? { q } : {}) }}
      />
    </>
  );
}

function listHref(
  base: string,
  current: { categoria: string; q: string; page: string },
  extra?: { eliminar?: string; seguro?: boolean },
) {
  const params = new URLSearchParams();
  if (current.categoria) params.set("categoria", current.categoria);
  if (current.q) params.set("q", current.q);
  if (current.page && current.page !== "1") params.set("page", current.page);
  if (extra?.eliminar) params.set("eliminar", extra.eliminar);
  if (extra?.seguro) params.set("seguro", "1");
  const search = params.toString();
  return search ? `${base}?${search}` : base;
}
