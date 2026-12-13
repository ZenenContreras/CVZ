import { Suspense } from "react";
import { ActionForm } from "@/components/admin/ActionForm";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { CountedField } from "@/components/admin/CountedField";
import { UnsavedGuard } from "@/components/admin/UnsavedGuard";
import { createCategory, moveCategory, updateCategory, uploadCategoryImage } from "@/lib/admin";
import { getCategories } from "@/lib/api";

export default function CategoriesPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <CategoryAdmin />
    </Suspense>
  );
}

async function CategoryAdmin() {
  const categories = await getCategories();

  return (
    <UnsavedGuard>
      <section>
        <h1 className="mb-6 text-2xl font-semibold">Categorías</h1>
        <p className="mb-6 text-sm text-stone-600">
          Estas son las categorías del catálogo. La foto y el orden salen en el home y en el menú. Para
          crear Uñas dentro de Belleza, ve a Subcategorías.
        </p>
        <ActionForm action={createCategory} resetOnOk className="mb-8 flex flex-wrap items-end gap-3">
          <CountedField label="Nueva categoría" name="name" max={120} required />
          <button type="submit" className="h-10 rounded bg-stone-900 px-4 text-sm text-white">
            Crear
          </button>
        </ActionForm>
        {categories.length === 0 ? (
          <p>No hay categorías.</p>
        ) : (
          <ul className="divide-y divide-stone-200 border border-stone-200 bg-white">
            {categories.map((category, index) => (
              <li key={category.id} className="flex flex-wrap items-end gap-3 px-4 py-3">
                <div className="flex items-center gap-3">
                  {category.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- the file is served by the API
                    <img src={category.image} alt="" className="size-14 object-cover" />
                  ) : (
                    <span className="flex size-14 items-center justify-center bg-stone-100 text-xs text-stone-500">
                      Sin foto
                    </span>
                  )}
                  <ActionForm action={uploadCategoryImage} className="flex items-end gap-2">
                    <input type="hidden" name="id" value={category.id} />
                    <label className="block">
                      <span className="text-sm">Foto</span>
                      <input
                        name="image"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        required
                        className="mt-1 block w-full max-w-[12rem] text-sm"
                      />
                    </label>
                    <button type="submit" className="h-10 rounded border border-stone-300 px-3 text-sm">
                      Subir foto
                    </button>
                  </ActionForm>
                </div>
                <ActionForm action={updateCategory} className="flex min-w-[12rem] flex-1 flex-wrap items-end gap-3">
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
                </ActionForm>
                <div className="flex gap-2 pb-1">
                  <ActionForm action={moveCategory}>
                    <input type="hidden" name="id" value={category.id} />
                    <input type="hidden" name="dir" value={-1} />
                    <button
                      type="submit"
                      disabled={index === 0}
                      className="h-10 px-2 text-sm hover:underline disabled:text-stone-400 disabled:no-underline"
                    >
                      Subir
                    </button>
                  </ActionForm>
                  <ActionForm action={moveCategory}>
                    <input type="hidden" name="id" value={category.id} />
                    <input type="hidden" name="dir" value={1} />
                    <button
                      type="submit"
                      disabled={index === categories.length - 1}
                      className="h-10 px-2 text-sm hover:underline disabled:text-stone-400 disabled:no-underline"
                    >
                      Bajar
                    </button>
                  </ActionForm>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </UnsavedGuard>
  );
}
