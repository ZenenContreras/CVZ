import { Suspense } from "react";
import Link from "next/link";
import { ActionForm } from "@/components/admin/ActionForm";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { CountedField } from "@/components/admin/CountedField";
import { SubmitWhenDirty } from "@/components/admin/SubmitWhenDirty";
import { UnsavedGuard } from "@/components/admin/UnsavedGuard";
import { createSubcategory, deleteSubcategory, updateSubcategory } from "@/lib/admin";
import { getCategories } from "@/lib/api";

export default function SubcategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ eliminar?: string }>;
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
  searchParams: Promise<{ eliminar?: string }>;
}) {
  const query = await searchParams;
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
        <ActionForm action={createSubcategory} resetOnOk className="mb-8 flex flex-wrap items-end gap-3">
          <div className="w-full min-w-0 max-w-72">
            <CountedField label="Nueva subcategoría" name="name" max={120} required />
          </div>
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
          <SubmitWhenDirty label="Crear" select={{ name: "parent_id", baseline: "" }} />
        </ActionForm>
        {subs.length === 0 ? (
          <p>No hay subcategorías.</p>
        ) : (
          <ul className="divide-y divide-stone-200 border border-stone-200 bg-white">
            {subs.map((category) => (
              <li key={category.id} className="flex flex-wrap items-end justify-between gap-3 px-4 py-3">
                <ActionForm action={updateSubcategory} className="flex flex-wrap items-end gap-3">
                  <input type="hidden" name="id" value={category.id} />
                  <div className="w-full min-w-0 max-w-72">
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
                  <SubmitWhenDirty
                    label="Guardar"
                    nameBaseline={category.name}
                    select={{ name: "parent_id", baseline: String(category.parent_id) }}
                  />
                </ActionForm>
                {eliminar === String(category.id) ? (
                  <ActionForm action={deleteSubcategory} className="flex items-center gap-3 pb-1 text-sm">
                    <input type="hidden" name="id" value={category.id} />
                    <button type="submit" className="text-red-800 hover:underline">
                      Sí, eliminar
                    </button>
                    <Link href="/admin/subcategorias" className="hover:underline">
                      Cancelar
                    </Link>
                  </ActionForm>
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
