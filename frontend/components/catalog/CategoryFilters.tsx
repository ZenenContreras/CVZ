import type { Category } from "@/lib/api";

export function CategoryFilters({
  path,
  subs,
  subcategoria,
  minPrice,
  maxPrice,
}: {
  path: string;
  subs: Category[];
  subcategoria?: string;
  minPrice?: number;
  maxPrice?: number;
}) {
  return (
    <form method="get" action={path} className="mb-8 grid gap-4 px-4 sm:grid-cols-2 lg:grid-cols-4">
      {subs.length > 0 ? (
        <label className="block">
          <span className="text-sm">Subcategoría</span>
          <select
            name="subcategoria"
            defaultValue={subcategoria ?? ""}
            className="mt-2 h-11 w-full border border-line bg-paper px-3 text-base"
          >
            <option value="">Todas</option>
            {subs.map((child) => (
              <option key={child.id} value={child.slug}>
                {child.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="block">
        <span className="text-sm">Precio mínimo</span>
        <input
          name="min_price"
          type="number"
          min={0}
          step={1}
          defaultValue={minPrice ?? ""}
          className="mt-2 h-11 w-full border border-line px-3 text-base"
        />
      </label>
      <label className="block">
        <span className="text-sm">Precio máximo</span>
        <input
          name="max_price"
          type="number"
          min={0}
          step={1}
          defaultValue={maxPrice ?? ""}
          className="mt-2 h-11 w-full border border-line px-3 text-base"
        />
      </label>
      <div className="flex items-end">
        <button type="submit" className="h-11 border border-ink bg-ink px-4 text-sm text-paper">
          Filtrar
        </button>
      </div>
    </form>
  );
}
