import { Suspense } from "react";
import { AdminListSkeleton } from "@/components/admin/AdminSkeleton";
import { Pagination } from "@/components/catalog/Pagination";
import { getAdminAudit } from "@/lib/admin-api";
import { adminHref, requireOwner } from "@/lib/admin-session";
import { pageFrom } from "@/lib/api";

export default function ActivityPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  return (
    <Suspense fallback={<AdminListSkeleton />}>
      <Activity searchParams={searchParams} />
    </Suspense>
  );
}

async function Activity({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireOwner();
  const params = await searchParams;
  const page = pageFrom(params.page);
  const audit = await getAdminAudit(page);
  return (
    <section>
      <h1 className="mb-6 text-2xl font-semibold">Actividad</h1>
      {audit.items.length === 0 ? (
        <p className="text-sm text-stone-600">Todavía no hay cambios.</p>
      ) : (
        <ul className="divide-y divide-stone-200 border border-stone-300 text-sm">
          {audit.items.map((row) => (
            <li key={row.id} className="flex flex-wrap items-baseline justify-between gap-3 px-4 py-3">
              <span>
                {row.actor} {row.action} {row.entity}
                {row.label ? ` ${row.label}` : ""}
              </span>
              <time className="shrink-0 text-stone-600" dateTime={row.created_at}>
                {new Date(row.created_at).toLocaleString("es-CO", {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: "America/Bogota",
                })}
              </time>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={audit.page} pageSize={audit.page_size} total={audit.total} path={await adminHref("/admin/actividad")} />
    </section>
  );
}
