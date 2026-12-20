"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { publicAdminPath } from "@/lib/admin-path";

type CategoryOption = {
  id: number;
  name: string;
  children: { id: number; name: string }[];
};

export function ProductFilters({
  categories,
  categoria,
  q,
}: {
  categories: CategoryOption[];
  categoria: string;
  q: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(q);
  const { root, sub } = resolveSelection(categories, categoria);
  const children = categories.find((category) => String(category.id) === root)?.children ?? [];

  useEffect(() => {
    setQuery(q);
  }, [q]);

  function go(next: { categoria?: string; q?: string }) {
    const params = new URLSearchParams();
    const cat = next.categoria ?? categoria;
    const text = (next.q ?? query).trim();
    if (cat) params.set("categoria", cat);
    if (text) params.set("q", text);
    const search = params.toString();
    const base = publicAdminPath(window.location.host, "/admin/productos");
    router.push(search ? `${base}?${search}` : base);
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
          value={root}
          onChange={(event) => go({ categoria: event.target.value })}
          className="admin-select mt-1 block rounded border border-stone-300 px-3 py-2 text-base"
        >
          <option value="">Todas</option>
          <option value="sin">Sin categoría</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="text-sm">Subcategoría</span>
        <select
          name="subcategoria"
          value={sub}
          disabled={!root || root === "sin" || children.length === 0}
          onChange={(event) => go({ categoria: event.target.value || root })}
          className="admin-select mt-1 block rounded border border-stone-300 px-3 py-2 text-base disabled:text-stone-400"
        >
          <option value="">Todas</option>
          {children.map((child) => (
            <option key={child.id} value={child.id}>
              {child.name}
            </option>
          ))}
        </select>
      </label>
      <label className="min-w-56 flex-1">
        <span className="text-sm">Código o nombre</span>
        <span className="relative mt-1 block">
          <input
            name="q"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="w-full rounded border border-stone-300 py-2 pr-10 pl-3 text-base"
          />
          {query ? (
            <button
              type="button"
              aria-label="Quitar búsqueda"
              onClick={() => {
                setQuery("");
                go({ q: "" });
              }}
              className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center text-stone-500 hover:text-stone-900"
            >
              ×
            </button>
          ) : null}
        </span>
      </label>
      <button type="submit" className="rounded bg-stone-900 px-4 py-2 text-white">
        Buscar
      </button>
    </form>
  );
}

function resolveSelection(categories: CategoryOption[], categoria: string) {
  if (!categoria || categoria === "sin") {
    return { root: categoria, sub: "" };
  }
  for (const category of categories) {
    if (String(category.id) === categoria) {
      return { root: categoria, sub: "" };
    }
    for (const child of category.children) {
      if (String(child.id) === categoria) {
        return { root: String(category.id), sub: categoria };
      }
    }
  }
  return { root: "", sub: "" };
}
