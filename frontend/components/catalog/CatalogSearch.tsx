"use client";

import { usePathname, useSearchParams } from "next/navigation";

export function CatalogSearch() {
  const path = usePathname() || "/";
  const params = useSearchParams();
  const action = path.startsWith("/c/") ? path : "/";
  return (
    <form action={action} method="get" className="border-b border-line bg-paper">
      <div className="mx-auto max-w-6xl px-4 py-3">
        <label className="block">
          <span className="sr-only">Buscar por código o nombre</span>
          <input
            name="q"
            key={params.get("q") ?? ""}
            defaultValue={params.get("q") ?? ""}
            placeholder="Buscar por código o nombre"
            className="h-11 w-full border border-line bg-paper px-3 text-base"
          />
        </label>
      </div>
    </form>
  );
}
