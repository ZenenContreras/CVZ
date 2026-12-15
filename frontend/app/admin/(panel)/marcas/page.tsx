import { Suspense } from "react";
import Link from "next/link";
import { ActionForm } from "@/components/admin/ActionForm";
import { AdminListSkeleton } from "@/components/admin/AdminSkeleton";
import { CountedField } from "@/components/admin/CountedField";
import { SubmitWhenDirty } from "@/components/admin/SubmitWhenDirty";
import { UnsavedGuard } from "@/components/admin/UnsavedGuard";
import { createBrand, deleteBrand, updateBrand } from "@/lib/admin";
import { getAdminBrands } from "@/lib/admin-api";

export default function BrandsPage({
  searchParams,
}: {
  searchParams: Promise<{ eliminar?: string }>;
}) {
  return (
    <UnsavedGuard>
      <section>
        <h1 className="mb-6 text-2xl font-semibold">Marcas</h1>
        <p className="mb-6 text-sm text-stone-600">
          Una marca es opcional en el producto. En la tienda se filtra antes que la subcategoría.
        </p>
        <ActionForm action={createBrand} resetOnOk className="mb-8 flex flex-wrap items-end gap-3">
          <div className="w-full min-w-0 max-w-72">
            <CountedField label="Nueva marca" name="name" max={120} required />
          </div>
          <SubmitWhenDirty label="Crear" />
        </ActionForm>
        <Suspense fallback={<AdminListSkeleton />}>
          <BrandList searchParams={searchParams} />
        </Suspense>
      </section>
    </UnsavedGuard>
  );
}

async function BrandList({
  searchParams,
}: {
  searchParams: Promise<{ eliminar?: string }>;
}) {
  const query = await searchParams;
  const eliminar = typeof query.eliminar === "string" ? query.eliminar : "";
  const brands = await getAdminBrands();

  if (brands.length === 0) {
    return <p>No hay marcas.</p>;
  }

  return (
    <ul className="divide-y divide-stone-200 border border-stone-200 bg-white">
      {brands.map((brand) => (
        <li key={brand.id} className="flex flex-wrap items-end justify-between gap-3 px-4 py-3">
          <ActionForm action={updateBrand} className="flex min-w-0 items-end gap-2">
            <input type="hidden" name="id" value={brand.id} />
            <div className="w-full min-w-0 max-w-72">
              <CountedField
                label={`Nombre de ${brand.name}`}
                name="name"
                max={120}
                required
                defaultValue={brand.name}
              />
            </div>
            <SubmitWhenDirty
              label="Guardar"
              nameBaseline={brand.name}
              className="h-10 shrink-0 rounded bg-stone-900 px-3 text-sm text-white disabled:opacity-60"
            />
          </ActionForm>
          {eliminar === String(brand.id) ? (
            <ActionForm action={deleteBrand} className="flex items-center gap-3 pb-1 text-sm">
              <input type="hidden" name="id" value={brand.id} />
              <button type="submit" className="text-red-800 hover:underline">
                Sí, eliminar
              </button>
              <Link href="/admin/marcas" className="hover:underline">
                Cancelar
              </Link>
            </ActionForm>
          ) : (
            <Link href={`/admin/marcas?eliminar=${brand.id}`} className="pb-1 text-sm text-red-800 hover:underline">
              Eliminar
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}
