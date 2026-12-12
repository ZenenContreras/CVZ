"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ProductFilters({
  categories,
  categoria,
  q,
}: {
  categories: { id: number; name: string; label?: string }[];
  categoria: string;
  q: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(q);

  function go(next: { categoria?: string; q?: string }) {
    const params = new URLSearchParams();
    const cat = next.categoria ?? categoria;
    const text = (next.q ?? query).trim();
    if (cat) params.set("categoria", cat);
    if (text) params.set("q", text);
    const search = params.toString();
    router.push(search ? `/admin/productos?${search}` : "/admin/productos");
  }

  return (
    <form
      className="mb-6 flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        go({ q: query });
      }}
    >
      <label>
        <span className="text-sm">Categoría</span>
        <select
          name="categoria"
          value={categoria}
          onChange={(event) => go({ categoria: event.target.value })}
          className="admin-select mt-1 block rounded border border-stone-300 px-3 py-2 text-base"
        >
          <option value="">Todas</option>
          <option value="sin">Sin categoría</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.label ?? category.name}
            </option>
          ))}
        </select>
      </label>
      <label className="min-w-56 flex-1">
        <span className="text-sm">Código o nombre</span>
        <input
          name="q"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="mt-1 w-full rounded border border-stone-300 px-3 py-2 text-base"
        />
      </label>
      <button type="submit" className="rounded border border-stone-300 px-4 py-2">
        Buscar
      </button>
    </form>
  );
}
