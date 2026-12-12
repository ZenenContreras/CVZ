import { Suspense } from "react";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { CountedField } from "@/components/admin/CountedField";
import { UnsavedGuard } from "@/components/admin/UnsavedGuard";
import { createCategory, updateCategory } from "@/lib/admin";
import { getCategories } from "@/lib/api";

export default function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <CategoryAdmin searchParams={searchParams} />
    </Suspense>
  );
}

async function CategoryAdmin({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const query = await searchParams;
  const error = typeof query.error === "string" ? query.error : "";
  const categories = await getCategories();

  return (
    <UnsavedGuard>
      <section>
        <h1 className="mb-6 text-2xl font-semibold">Categorías</h1>
        <p className="mb-6 text-sm text-stone-600">
          Estas son las categorías del catálogo. Para crear Uñas dentro de Belleza, ve a Subcategorías.
        </p>
        {error ? (
          <p role="alert" className="mb-4 text-sm text-red-800">
            {error}
          </p>
        ) : null}
        <form action={createCategory} className="mb-8 flex flex-wrap items-end gap-3">
          <CountedField label="Nueva categoría" name="name" max={120} required />
          <button type="submit" className="h-10 rounded bg-stone-900 px-4 text-sm text-white">
            Crear
          </button>
        </form>
        {categories.length === 0 ? (
          <p>No hay categorías.</p>
        ) : (
          <ul className="divide-y divide-stone-200 border border-stone-200 bg-white">
            {categories.map((category) => (
              <li key={category.id} className="px-4 py-3">
                <form action={updateCategory} className="flex flex-wrap items-end gap-3">
                  <input type="hidden" name="id" value={category.id} />
                  <div className="min-w-[12rem] flex-1">
                    <CountedField
                      label={`Nombre de ${category.name}`}
                      name="name"
                      max={120}
                      required
                      defaultValue={category.name}
                    />
                  </div>
                  <button type="submit" className="h-10 rounded bg-stone-900 px-4 text-sm text-white">
                    Guardar
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </UnsavedGuard>
  );
}
