import { Suspense } from "react";
import Link from "next/link";
import { Pagination } from "@/components/catalog/Pagination";
import { formatCOP, getCategories, pageFrom } from "@/lib/api";
import { getAdminProducts } from "@/lib/admin-api";
import { flatCategories } from "@/lib/categories";

export default function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; categoria?: string }>;
}) {
  return (
    <Suspense fallback={<p>Cargando productos…</p>}>
      <ProductAdmin searchParams={searchParams} />
    </Suspense>
  );
}

async function ProductAdmin({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; categoria?: string }>;
}) {
  const query = await searchParams;
  const categoria = typeof query.categoria === "string" ? query.categoria : "";
  const [categories, products] = await Promise.all([
    getCategories(),
    getAdminProducts({ categoria, page: pageFrom(query.page) }),
  ]);
  const names = new Map(flatCategories(categories).map((category) => [category.id, category.name]));

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-semibold">Productos</h1>
        <Link href="/admin/productos/nuevo" className="rounded bg-stone-900 px-4 py-2 text-white">
          Nuevo producto
        </Link>
      </div>
      <form method="get" className="mb-6 flex flex-wrap items-end gap-3">
        <label>
          <span className="text-sm">Categoría</span>
          <select
            name="categoria"
            defaultValue={categoria}
            className="mt-1 block rounded border border-stone-300 px-3 py-2"
          >
            <option value="">Todas</option>
            <option value="sin">Sin categoría</option>
            {flatCategories(categories).map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="rounded border border-stone-300 px-4 py-2">
          Filtrar
        </button>
      </form>
      {products.items.length === 0 ? (
        <p>No hay productos.</p>
      ) : (
        <ul className="divide-y divide-stone-200 border border-stone-200 bg-white">
          {products.items.map((product) => (
            <li key={product.id} className="flex flex-wrap items-baseline justify-between gap-3 px-4 py-3">
              <div>
                <p className="font-semibold">{product.name}</p>
                <p className="text-sm text-stone-600">
                  {formatCOP(product.price)} · {product.category_id ? names.get(product.category_id) ?? "Categoría" : "Sin categoría"} ·{" "}
                  {product.available ? "Disponible" : "Agotado"}
                  {product.active ? "" : " · Oculto"}
                </p>
              </div>
              <Link href={`/admin/productos/${product.id}`} className="text-sm hover:underline">
                Editar
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination
        page={products.page}
        pageSize={products.page_size}
        total={products.total}
        path="/admin/productos"
        query={categoria ? { categoria } : undefined}
      />
    </section>
  );
}
