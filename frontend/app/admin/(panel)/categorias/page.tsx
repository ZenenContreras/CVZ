import { Suspense } from "react";
import Link from "next/link";
import { createCategory, deleteCategory, updateCategory } from "@/lib/admin";
import { getCategories } from "@/lib/api";
import { flatCategories } from "@/lib/categories";

export default function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; eliminar?: string }>;
}) {
  return (
    <Suspense fallback={<p>Cargando categorías…</p>}>
      <CategoryAdmin searchParams={searchParams} />
    </Suspense>
  );
}

async function CategoryAdmin({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; eliminar?: string }>;
}) {
  const query = await searchParams;
  const error = typeof query.error === "string" ? query.error : "";
  const eliminar = typeof query.eliminar === "string" ? query.eliminar : "";
  const categories = flatCategories(await getCategories());

  return (
    <section>
      <h1 className="mb-6 text-2xl font-semibold">Categorías</h1>
      {error ? (
        <p role="alert" className="mb-4 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      <form action={createCategory} className="mb-8 flex flex-wrap items-end gap-3">
        <label>
          <span className="text-sm">Nueva categoría</span>
          <input
            name="name"
            required
            className="mt-1 block rounded border border-stone-300 px-3 py-2"
          />
        </label>
        <button type="submit" className="rounded bg-stone-900 px-4 py-2 text-white">
          Crear
        </button>
      </form>
      {categories.length === 0 ? (
        <p>No hay categorías.</p>
      ) : (
        <ul className="divide-y divide-stone-200 border border-stone-200 bg-white">
          {categories.map((category) => (
            <li key={category.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <form action={updateCategory} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="id" value={category.id} />
                <label className="sr-only" htmlFor={`categoria-${category.id}`}>
                  Nombre de {category.name}
                </label>
                <input
                  id={`categoria-${category.id}`}
                  name="name"
                  required
                  defaultValue={category.name}
                  className="rounded border border-stone-300 px-3 py-2"
                />
                <button type="submit" className="text-sm hover:underline">
                  Guardar
                </button>
              </form>
              {eliminar === String(category.id) ? (
                <form action={deleteCategory} className="flex items-center gap-3 text-sm">
                  <input type="hidden" name="id" value={category.id} />
                  <button type="submit" className="text-red-800 hover:underline">
                    Sí, eliminar
                  </button>
                  <Link href="/admin/categorias" className="hover:underline">
                    Cancelar
                  </Link>
                </form>
              ) : (
                <Link
                  href={`/admin/categorias?eliminar=${category.id}`}
                  className="text-sm text-red-800 hover:underline"
                >
                  Eliminar
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
