"use client";

import { useSearchParams } from "next/navigation";

export function CatalogSearch() {
  const params = useSearchParams();
  return (
    <form action="/buscar" method="get" className="border-b border-line bg-paper">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3">
        <label className="block min-w-0 flex-1">
          <span className="sr-only">Buscar por código o nombre</span>
          <input
            name="q"
            key={params.get("q") ?? ""}
            defaultValue={params.get("q") ?? ""}
            placeholder="Buscar por código o nombre"
            className="h-11 w-full border border-line bg-paper px-3 text-base"
          />
        </label>
        <button type="submit" className="h-11 shrink-0 border border-ink bg-ink px-4 text-sm text-paper">
          Buscar
        </button>
      </div>
    </form>
  );
}
