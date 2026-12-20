"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function CatalogSearch() {
  return (
    <form action="/buscar" method="get" className="border-b border-line bg-paper">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3">
        <label className="block min-w-0 flex-1">
          <span className="sr-only">Buscar por código o nombre</span>
          <Suspense fallback={<SearchInput q="" />}>
            <SearchQueryInput />
          </Suspense>
        </label>
        <button type="submit" className="h-11 shrink-0 border border-ink bg-ink px-4 text-sm text-paper">
          Buscar
        </button>
      </div>
    </form>
  );
}

function SearchQueryInput() {
  const params = useSearchParams();
  const path = usePathname() || "/";
  const router = useRouter();
  const q = params.get("q") ?? "";
  return (
    <SearchInput
      q={q}
      onClearFilter={() => {
        const next = new URLSearchParams(params.toString());
        next.delete("q");
        next.delete("page");
        const search = next.toString();
        router.push(search ? `${path}?${search}` : path);
      }}
    />
  );
}

function SearchInput({ q, onClearFilter }: { q: string; onClearFilter?: () => void }) {
  const [value, setValue] = useState(q);
  useEffect(() => {
    setValue(q);
  }, [q]);

  return (
    <span className="relative block">
      <input
        name="q"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Buscar por código o nombre"
        className="h-11 w-full border border-line bg-paper py-0 pr-10 pl-3 text-base"
      />
      {value ? (
        <button
          type="button"
          aria-label="Quitar búsqueda"
          onClick={() => {
            setValue("");
            if (q) onClearFilter?.();
          }}
          className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center text-ink/50 hover:text-ink"
        >
          ×
        </button>
      ) : null}
    </span>
  );
}
