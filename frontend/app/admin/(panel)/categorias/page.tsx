import { Suspense } from "react";
import Link from "next/link";
import { ActionForm } from "@/components/admin/ActionForm";
import { AdminListSkeleton } from "@/components/admin/AdminSkeleton";
import { CategoryPhotoButton } from "@/components/admin/CategoryPhotoButton";
import { CountedField } from "@/components/admin/CountedField";
import { SubmitWhenDirty } from "@/components/admin/SubmitWhenDirty";
import { UnsavedGuard } from "@/components/admin/UnsavedGuard";
import { createCategory, deleteCategory, moveCategory, updateCategory, uploadCategoryImage } from "@/lib/admin";
import { adminHref, requireOwner } from "@/lib/admin-session";
import { getCategories } from "@/lib/api";

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ eliminar?: string; seguro?: string }>;
}) {
  await requireOwner();
  return (
    <UnsavedGuard>
      <section>
        <h1 className="mb-6 text-2xl font-semibold">Categorías</h1>
        <p className="mb-6 text-sm text-stone-600">
          Estas son las categorías del catálogo. La foto y el orden salen en el home y en el menú. Para
          crear Uñas dentro de Belleza, ve a Subcategorías.
        </p>
        <ActionForm action={createCategory} resetOnOk className="mb-8 flex flex-wrap items-end gap-3">
          <div className="w-full min-w-0 max-w-72">
            <CountedField label="Nueva categoría" name="name" max={120} required />
          </div>
          <SubmitWhenDirty label="Crear" />
        </ActionForm>
        <Suspense fallback={<AdminListSkeleton />}>
          <CategoryList searchParams={searchParams} />
        </Suspense>
      </section>
    </UnsavedGuard>
  );
}

async function CategoryList({
  searchParams,
}: {
  searchParams: Promise<{ eliminar?: string; seguro?: string }>;
}) {
  const query = await searchParams;
  const eliminar = typeof query.eliminar === "string" ? query.eliminar : "";
  const seguro = query.seguro === "1";
  const categories = await getCategories();
  const base = await adminHref("/admin/categorias");

  if (categories.length === 0) {
    return <p>No hay categorías.</p>;
  }

  return (
    <ul className="divide-y divide-stone-200 border border-stone-200 bg-white">
      {categories.map((category, index) => (
        <li key={category.id} className="flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-end sm:px-4">
          <div className="flex shrink-0 items-start gap-3">
            {category.image ? (
              // eslint-disable-next-line @next/next/no-img-element -- the file is served by the API
              <img src={category.image} alt="Category Image logo" className="size-16 object-cover" />
            ) : (
              <span className="mt-6 flex size-14 items-center justify-center bg-stone-100 text-xs text-stone-500">
                Sin foto
              </span>
            )}
            <ActionForm action={uploadCategoryImage}>
              <input type="hidden" name="id" value={category.id} />
              <CategoryPhotoButton />
            </ActionForm>
          </div>
          <div className="flex min-w-0 flex-1 flex-wrap items-end gap-x-3 gap-y-2">
            <ActionForm action={updateCategory} className="flex min-w-0 items-end gap-2">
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
              <SubmitWhenDirty label="Guardar" nameBaseline={category.name} className="h-10 shrink-0 rounded bg-stone-900 px-3 text-sm text-white disabled:opacity-60" />
            </ActionForm>
            <div className="flex h-10 shrink-0 items-center">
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
            {eliminar === String(category.id) && seguro ? (
              <ActionForm
                action={deleteCategory}
                className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm"
              >
                <input type="hidden" name="id" value={category.id} />
                <p>¿Seguro? Se quita del catálogo y no se puede deshacer.</p>
                <button type="submit" className="inline-flex h-10 items-center text-red-800 hover:underline">
                  Sí, borrarla
                </button>
                <Link href={base} scroll={false} className="inline-flex h-10 items-center hover:underline">
                  Cancelar
                </Link>
              </ActionForm>
            ) : eliminar === String(category.id) ? (
              <p className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm">
                <span>¿Estás seguro de borrarla?</span>
                <Link
                  href={`${base}?eliminar=${category.id}&seguro=1`}
                  scroll={false}
                  className="inline-flex h-10 items-center text-red-800 hover:underline"
                >
                  Sí, estoy seguro
                </Link>
                <Link href={base} scroll={false} className="inline-flex h-10 items-center hover:underline">
                  Cancelar
                </Link>
              </p>
            ) : (
              <Link
                href={`${base}?eliminar=${category.id}`}
                scroll={false}
                className="ml-auto inline-flex h-10 items-center text-sm text-red-800 hover:underline"
              >
                Eliminar
              </Link>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
