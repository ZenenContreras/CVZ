"use client";

import { useActionState } from "react";
import { CountedField } from "@/components/admin/CountedField";
import { PriceField } from "@/components/admin/PriceField";
import type { FormState } from "@/lib/form-state";
import type { Product } from "@/lib/api";

export function ProductForm({
  action,
  product,
  categories,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  product?: Product;
  categories: { id: number; name: string; label?: string }[];
}) {
  const [state, formAction, pending] = useActionState(action, { error: "" });
  return (
    <form action={formAction} className="max-w-xl space-y-4">
      <input type="hidden" name="id" value={product?.id ?? ""} />
      <CountedField label="Código" name="code" max={40} defaultValue={product?.code ?? ""} />
      <CountedField label="Nombre" name="name" max={120} required defaultValue={product?.name ?? ""} />
      <CountedField
        label="Descripción"
        name="description"
        max={4000}
        rows={4}
        defaultValue={product?.description ?? ""}
      />
      <PriceField defaultValue={product?.price} />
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
          defaultValue={product?.category_id ?? ""}
          className="mt-1 w-full rounded border border-stone-300 px-3 py-2"
        >
          <option value="">Sin categoría</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.label ?? category.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          name="available"
          value="1"
          defaultChecked={product?.available ?? true}
        />
        Disponible
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" name="active" value="1" defaultChecked={product?.active ?? true} />
        Visible en el catálogo
      </label>
      <label className="block">
        <span className="text-sm">Foto</span>
        {product?.image ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- the file is served by the API */}
            <img src={product.image} alt="" className="mt-2 h-32 w-full object-cover" />
          </>
        ) : null}
        <input
          name="image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="mt-2 block w-full text-sm"
        />
      </label>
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
  );
}
