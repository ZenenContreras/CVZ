import { Suspense } from "react";
import Link from "next/link";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { CountedField } from "@/components/admin/CountedField";
import { UnsavedGuard } from "@/components/admin/UnsavedGuard";
import { createSubcategory, deleteSubcategory, updateSubcategory } from "@/lib/admin";
import { getCategories } from "@/lib/api";

export default function SubcategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; eliminar?: string }>;
}) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <SubcategoryAdmin searchParams={searchParams} />
    </Suspense>
  );
}

async function SubcategoryAdmin({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; eliminar?: string }>;
}) {
  const query = await searchParams;
  const error = typeof query.error === "string" ? query.error : "";
  const eliminar = typeof query.eliminar === "string" ? query.eliminar : "";
  const roots = await getCategories();
  const subs = roots.flatMap((root) =>
    root.children.map((child) => ({
      ...child,
      parent_id: root.id,
      parent_name: root.name,
    })),
  );

  return (
    <UnsavedGuard>
      <section>
        <h1 className="mb-6 text-2xl font-semibold">Subcategorías</h1>
        {error ? (
          <p role="alert" className="mb-4 text-sm text-red-800">
            {error}
          </p>
        ) : null}
        <form action={createSubcategory} className="mb-8 flex flex-wrap items-end gap-3">
          <CountedField label="Nueva subcategoría" name="name" max={120} required />
          <label className="block">
            <span className="text-sm">Categoría</span>
            <select name="parent_id" required defaultValue="" className="admin-select mt-1 block h-10 rounded border border-stone-300 px-3">
              <option value="" disabled>
                Elige una
              </option>
              {roots.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="h-10 rounded bg-stone-900 px-4 text-sm text-white">
            Crear
          </button>
        </form>
        {subs.length === 0 ? (
          <p>No hay subcategorías.</p>
        ) : (
          <ul className="divide-y divide-stone-200 border border-stone-200 bg-white">
            {subs.map((category) => (
              <li key={category.id} className="flex flex-wrap items-end justify-between gap-3 px-4 py-3">
                <form action={updateSubcategory} className="flex flex-wrap items-end gap-3">
                  <input type="hidden" name="id" value={category.id} />
                  <div className="min-w-[12rem]">
                    <CountedField
                      label={`Nombre de ${category.name}`}
                      name="name"
                      max={120}
                      required
                      defaultValue={category.name}
                    />
                  </div>
                  <label className="block">
                    <span className="text-sm">Categoría</span>
                    <select
                      name="parent_id"
                      required
                      defaultValue={category.parent_id}
                      className="admin-select mt-1 block h-10 rounded border border-stone-300 px-3"
                    >
                      {roots.map((root) => (
                        <option key={root.id} value={root.id}>
                          {root.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button type="submit" className="h-10 rounded bg-stone-900 px-4 text-sm text-white">
                    Guardar
                  </button>
                </form>
                {eliminar === String(category.id) ? (
                  <form action={deleteSubcategory} className="flex items-center gap-3 pb-1 text-sm">
                    <input type="hidden" name="id" value={category.id} />
                    <button type="submit" className="text-red-800 hover:underline">
                      Sí, eliminar
                    </button>
                    <Link href="/admin/subcategorias" className="hover:underline">
                      Cancelar
                    </Link>
                  </form>
                ) : (
                  <Link
                    href={`/admin/subcategorias?eliminar=${category.id}`}
                    className="pb-1 text-sm text-red-800 hover:underline"
                  >
                    Eliminar
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </UnsavedGuard>
  );
}
