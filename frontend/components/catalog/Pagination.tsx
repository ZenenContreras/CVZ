import Link from "next/link";

export function Pagination({
  page,
  pageSize,
  total,
  path = "/",
}: {
  page: number;
  pageSize: number;
  total: number;
  path?: string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const href = (n: number) => (n <= 1 ? path : `${path}?page=${n}`);
  return (
    <nav aria-label="Paginación" className="mt-6 flex items-center gap-4 text-sm">
      {page > 1 ? (
        <Link href={href(page - 1)} className="hover:underline">
          Anterior
        </Link>
      ) : (
        <span className="text-stone-400">Anterior</span>
      )}
      <span>
        Página {page} de {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className="hover:underline">
          Siguiente
        </Link>
      ) : (
        <span className="text-stone-400">Siguiente</span>
      )}
    </nav>
  );
}
