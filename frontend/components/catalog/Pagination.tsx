import Link from "next/link";

export function Pagination({
  page,
  pageSize,
  total,
  path = "/",
  query,
}: {
  page: number;
  pageSize: number;
  total: number;
  path?: string;
  query?: Record<string, string | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const href = (n: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value) params.set(key, value);
    }
    if (n > 1) params.set("page", String(n));
    const search = params.toString();
    return search ? `${path}?${search}` : path;
  };
  return (
    <nav aria-label="Paginación" className="flex w-full items-center justify-between px-4 py-8 text-sm sm:w-auto sm:justify-start sm:gap-6">
      {page > 1 ? (
        <Link href={href(page - 1)} className="underline underline-offset-4">
          Anterior
        </Link>
      ) : (
        <span aria-disabled="true">Anterior</span>
      )}
      <span className="tabular-nums">
        Página {page} de {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className="underline underline-offset-4">
          Siguiente
        </Link>
      ) : (
        <span aria-disabled="true">Siguiente</span>
      )}
    </nav>
  );
}
