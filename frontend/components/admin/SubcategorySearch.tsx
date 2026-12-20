"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { publicAdminPath } from "@/lib/admin-path";

export function SubcategorySearch({ q, eliminar }: { q: string; eliminar: string }) {
  const router = useRouter();
  const [query, setQuery] = useState(q);

  useEffect(() => {
    setQuery(q);
  }, [q]);

  function go(text: string) {
    const params = new URLSearchParams();
    const next = text.trim();
    if (next) params.set("q", next);
    if (eliminar) params.set("eliminar", eliminar);
    const search = params.toString();
    const base = publicAdminPath(window.location.host, "/admin/subcategorias");
    router.push(search ? `${base}?${search}` : base);
  }

  return (
    <form
      className="mb-6 flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        go(query);
      }}
    >
      <label className="min-w-56 flex-1">
        <span className="text-sm">Nombre o categoría</span>
        <span className="relative mt-1 block">
          <input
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
                go("");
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
