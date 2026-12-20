import { Suspense } from "react";
import Link from "next/link";
import { ActionForm } from "@/components/admin/ActionForm";
import { AdminListSkeleton } from "@/components/admin/AdminSkeleton";
import { CountedField } from "@/components/admin/CountedField";
import { SubcategorySearch } from "@/components/admin/SubcategorySearch";
import { SubmitWhenDirty } from "@/components/admin/SubmitWhenDirty";
import { UnsavedGuard } from "@/components/admin/UnsavedGuard";
import { createSubcategory, deleteSubcategory, updateSubcategory } from "@/lib/admin";
import { adminHref } from "@/lib/admin-session";
import { getCategories, textFrom } from "@/lib/api";

export default function SubcategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ eliminar?: string; q?: string }>;
}) {
  return (
    <UnsavedGuard>
      <section>
        <h1 className="mb-6 text-2xl font-semibold">Subcategorías</h1>
        <ActionForm action={createSubcategory} resetOnOk className="mb-8 flex flex-wrap items-end gap-3">
          <div className="w-full min-w-0 max-w-72">
            <CountedField label="Nueva subcategoría" name="name" max={120} required />
          </div>
          <Suspense fallback={<ParentSelectFallback />}>
            <ParentSelect />
          </Suspense>
          <SubmitWhenDirty label="Crear" select={{ name: "parent_id", baseline: "" }} />
        </ActionForm>
        <Suspense fallback={<SearchSkeleton />}>
          <SubcategorySearchLoader searchParams={searchParams} />
        </Suspense>
        <Suspense fallback={<AdminListSkeleton />}>
          <SubcategoryList searchParams={searchParams} />
        </Suspense>
      </section>
    </UnsavedGuard>
  );
}

function SearchSkeleton() {
  return (
    <div className="mb-6 flex flex-wrap items-end gap-3" aria-busy="true" aria-hidden="true">
      <div className="h-16 min-w-56 flex-1 bg-stone-200" />
      <div className="h-10 w-20 bg-stone-200" />
    </div>
  );
}

async function SubcategorySearchLoader({
  searchParams,
}: {
  searchParams: Promise<{ eliminar?: string; q?: string }>;
}) {
  const query = await searchParams;
  const q = textFrom(query.q);
  const eliminar = typeof query.eliminar === "string" ? query.eliminar : "";
  return <SubcategorySearch q={q} eliminar={eliminar} />;
}

function ParentSelectFallback() {
  return (
    <label className="block">
      <span className="text-sm">Categoría</span>
      <select
        name="parent_id"
        required
        defaultValue=""
        disabled
        className="admin-select mt-1 block h-10 rounded border border-stone-300 px-3"
      >
        <option value="" disabled>
          Cargando…
        </option>
      </select>
    </label>
  );
}

async function ParentSelect() {
  const roots = await getCategories();
  return (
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
  );
}

async function SubcategoryList({
  searchParams,
}: {
  searchParams: Promise<{ eliminar?: string; q?: string }>;
}) {
  const query = await searchParams;
  const eliminar = typeof query.eliminar === "string" ? query.eliminar : "";
  const q = textFrom(query.q);
  const roots = await getCategories();
  const base = await adminHref("/admin/subcategorias");
  const subs = roots
    .flatMap((root) =>
      root.children.map((child) => ({
        ...child,
        parent_id: root.id,
        parent_name: root.name,
      })),
    )
    .sort((a, b) => b.id - a.id)
    .filter((category) => matches(category.name, q) || matches(category.parent_name, q));

  if (subs.length === 0) {
    return <p>{q ? "No hay subcategorías que coincidan." : "No hay subcategorías."}</p>;
  }

  return (
    <ul className="divide-y divide-stone-200 border border-stone-200 bg-white">
      {subs.map((category) => (
        <li key={category.id} className="flex flex-wrap items-end justify-between gap-3 px-4 py-3">
          <ActionForm action={updateSubcategory} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="id" value={category.id} />
            <div className="flex min-w-0 items-end gap-2">
              <div className="w-full min-w-0 max-w-72">
                <CountedField
                  label={`Nombre de ${category.name}`}
                  name="name"
                  max={120}
                  required
                  defaultValue={category.name}
                />
              </div>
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
              className="h-10 shrink-0 rounded bg-stone-900 px-3 text-sm text-white disabled:opacity-60"
            />
          </ActionForm>
          {eliminar === String(category.id) ? (
            <ActionForm action={deleteSubcategory} className="flex items-center gap-3 pb-1 text-sm">
              <input type="hidden" name="id" value={category.id} />
              <button type="submit" className="text-red-800 hover:underline">
                Sí, eliminar
              </button>
              <Link href={listHref(base, q)} className="hover:underline">
                Cancelar
              </Link>
            </ActionForm>
          ) : (
            <Link
              href={listHref(base, q, category.id)}
              className="pb-1 text-sm text-red-800 hover:underline"
            >
              Eliminar
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

function matches(value: string, q: string) {
  if (!q) return true;
  return fold(value).includes(fold(q));
}

function fold(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function listHref(base: string, q: string, eliminar?: number) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (eliminar) params.set("eliminar", String(eliminar));
  const search = params.toString();
  return search ? `${base}?${search}` : base;
}
