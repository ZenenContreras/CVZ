"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/form-state";
import type { Product } from "@/lib/api";

export function ProductForm({
  action,
  product,
  categories,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  product?: Product;
  categories: { id: number; name: string }[];
}) {
  const [state, formAction, pending] = useActionState(action, { error: "" });
  return (
    <form action={formAction} className="max-w-xl space-y-4">
      <input type="hidden" name="id" value={product?.id ?? ""} />
      <label className="block">
        <span className="text-sm">Nombre</span>
        <input
          name="name"
          required
          defaultValue={product?.name ?? ""}
          className="mt-1 w-full rounded border border-stone-300 px-3 py-2"
        />
      </label>
      <label className="block">
        <span className="text-sm">Descripción</span>
        <textarea
          name="description"
          rows={4}
          defaultValue={product?.description ?? ""}
          className="mt-1 w-full rounded border border-stone-300 px-3 py-2"
        />
      </label>
      <label className="block">
        <span className="text-sm">Precio en pesos</span>
        <input
          name="price"
          type="number"
          required
          min={0}
          step={1}
          defaultValue={product?.price ?? ""}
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
              {category.name}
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
