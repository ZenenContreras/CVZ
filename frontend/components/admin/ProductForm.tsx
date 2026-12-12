"use client";

import { useActionState, useMemo, useRef, useState } from "react";
import { CountedField } from "@/components/admin/CountedField";
import { OptionalPriceField } from "@/components/admin/OptionalPriceField";
import { PriceField } from "@/components/admin/PriceField";
import { UnsavedGuard } from "@/components/admin/UnsavedGuard";
import type { FormState } from "@/lib/form-state";
import type { Category, Product } from "@/lib/api";

export function ProductForm({
  action,
  product,
  categories,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  product?: Product;
  categories: Category[];
}) {
  const [state, formAction, pending] = useActionState(action, { error: "" });
  const initial = useMemo(() => placement(categories, product?.category_id ?? null), [categories, product?.category_id]);
  const [rootID, setRootID] = useState(initial.rootID);
  const [subID, setSubID] = useState(initial.subID);
  const [preview, setPreview] = useState(product?.image ?? "");
  const fileRef = useRef<HTMLInputElement>(null);
  const root = categories.find((category) => category.id === rootID);
  const subs = root?.children ?? [];

  return (
    <UnsavedGuard>
      <form action={formAction} className="max-w-xl space-y-4">
        <input type="hidden" name="id" value={product?.id ?? ""} />
        <CountedField label="Código" name="code" max={40} defaultValue={product?.code ?? ""} />
        <CountedField
          label="Nombre de la variación"
          name="variant_label"
          max={40}
          defaultValue={product?.variant_label ?? ""}
        />
        <p className="-mt-2 text-sm text-stone-600">Opcional. Ej.: Color, Talla, Sabor. Se usa en la ficha del producto.</p>
        <CountedField label="Nombre" name="name" max={120} required defaultValue={product?.name ?? ""} />
        <CountedField
          label="Descripción"
          name="description"
          max={4000}
          rows={4}
          defaultValue={product?.description ?? ""}
        />
        <PriceField defaultValue={product?.price} />
        <OptionalPriceField label="Precio desde 6 unidades" name="price_6" defaultValue={product?.price_6} />
        <OptionalPriceField label="Precio desde 12 unidades" name="price_12" defaultValue={product?.price_12} />
        <label className="block">
          <span className="text-sm">Mínimo de compra</span>
          <input
            name="min_qty"
            type="number"
            min={1}
            step={1}
            required
            defaultValue={product?.min_qty ?? 1}
            className="mt-1 w-full rounded border border-stone-300 px-3 py-2"
          />
        </label>
        <label className="block">
          <span className="text-sm">Categoría</span>
          <select
            name="category_id"
            value={rootID}
            onChange={(event) => {
              const next = event.target.value ? Number(event.target.value) : "";
              setRootID(next === "" ? "" : next);
              setSubID("");
            }}
            className="admin-select mt-1 w-full rounded border border-stone-300 px-3 py-2"
          >
            <option value="">Sin categoría</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-sm">Subcategoría</span>
          <select
            name="subcategory_id"
            value={subID}
            onChange={(event) => setSubID(event.target.value ? Number(event.target.value) : "")}
            disabled={!root || subs.length === 0}
            className="admin-select mt-1 w-full rounded border border-stone-300 px-3 py-2 disabled:bg-stone-100"
          >
            <option value="">{subs.length === 0 ? "Sin subcategorías" : "Sin subcategoría"}</option>
            {subs.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="flex items-center gap-2">
            <input type="checkbox" name="available" value="1" defaultChecked={product?.available ?? true} />
            Disponible
          </span>
          <span className="mt-1 block text-sm text-stone-600">Si se puede pedir. Si no, el botón dice Agotado.</span>
        </label>
        <label className="block">
          <span className="flex items-center gap-2">
            <input type="checkbox" name="active" value="1" defaultChecked={product?.active ?? true} />
            Visible en el catálogo
          </span>
          <span className="mt-1 block text-sm text-stone-600">Si aparece en la tienda. Si no, solo se ve en el admin.</span>
        </label>
        <div>
          <span className="text-sm">Foto</span>
          <p className="mt-1 text-sm text-stone-600">Opcional.</p>
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- the file is served by the API
            <img src={preview} alt="" className="mt-2 size-24 object-cover" />
          ) : null}
          <input
            ref={fileRef}
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              setPreview(URL.createObjectURL(file));
            }}
          />
          <button
            type="button"
            className="mt-2 rounded border border-stone-300 px-4 py-2 text-sm"
            onClick={() => fileRef.current?.click()}
          >
            {preview ? "Cambiar imagen" : "Agregar imagen"}
          </button>
        </div>
        {product ? <p className="text-sm text-stone-600">Dirección: /p/{product.slug}</p> : null}
        {state.error ? (
          <p role="alert" className="text-sm text-red-800">
            {state.error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={pending}
          className="rounded bg-stone-900 px-4 py-2 text-white disabled:opacity-60"
        >
          {pending ? "Guardando…" : "Guardar"}
        </button>
      </form>
    </UnsavedGuard>
  );
}

function placement(categories: Category[], categoryID: number | null) {
  if (!categoryID) return { rootID: "" as number | "", subID: "" as number | "" };
  for (const root of categories) {
    if (root.id === categoryID) return { rootID: root.id, subID: "" as number | "" };
    if (root.children.some((child) => child.id === categoryID)) {
      return { rootID: root.id, subID: categoryID };
    }
  }
  return { rootID: "" as number | "", subID: "" as number | "" };
}
