import { Suspense } from "react";
import Link from "next/link";
import { ActionForm } from "@/components/admin/ActionForm";
import { AdminSkeleton } from "@/components/admin/AdminSkeleton";
import { CountedField } from "@/components/admin/CountedField";
import { UnsavedGuard } from "@/components/admin/UnsavedGuard";
import { createBrand, deleteBrand, updateBrand } from "@/lib/admin";
import { getAdminBrands } from "@/lib/admin-api";

export default function BrandsPage({
  searchParams,
}: {
  searchParams: Promise<{ eliminar?: string }>;
}) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <BrandAdmin searchParams={searchParams} />
    </Suspense>
  );
}

async function BrandAdmin({
  searchParams,
}: {
  searchParams: Promise<{ eliminar?: string }>;
}) {
  const query = await searchParams;
  const eliminar = typeof query.eliminar === "string" ? query.eliminar : "";
  const brands = await getAdminBrands();

  return (
    <UnsavedGuard>
      <section>
        <h1 className="mb-6 text-2xl font-semibold">Marcas</h1>
        <p className="mb-6 text-sm text-stone-600">
          Una marca es opcional en el producto. En la tienda se filtra antes que la subcategoría.
        </p>
        <ActionForm action={createBrand} resetOnOk className="mb-8 flex flex-wrap items-end gap-3">
          <CountedField label="Nueva marca" name="name" max={120} required />
          <button type="submit" className="h-10 rounded bg-stone-900 px-4 text-sm text-white">
            Crear
          </button>
        </ActionForm>
        {brands.length === 0 ? (
          <p>No hay marcas.</p>
        ) : (
          <ul className="divide-y divide-stone-200 border border-stone-200 bg-white">
            {brands.map((brand) => (
              <li key={brand.id} className="flex flex-wrap items-end justify-between gap-3 px-4 py-3">
                <ActionForm action={updateBrand} className="flex flex-wrap items-end gap-3">
                  <input type="hidden" name="id" value={brand.id} />
                  <div className="min-w-[12rem]">
                    <CountedField
                      label={`Nombre de ${brand.name}`}
                      name="name"
                      max={120}
                      required
                      defaultValue={brand.name}
                    />
                  </div>
                  <button type="submit" className="h-10 rounded bg-stone-900 px-4 text-sm text-white">
                    Guardar
                  </button>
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
        )}
      </section>
    </UnsavedGuard>
  );
}
