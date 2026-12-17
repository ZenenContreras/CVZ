import { Suspense } from "react";
import Link from "next/link";
import { logout } from "@/lib/admin";
import { headers } from "next/headers";
import { publicAdminPath, requestHost } from "@/lib/admin-path";
import { requireActor } from "@/lib/admin-session";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-8" aria-busy="true">
          <div className="mb-8 h-5 w-64 bg-stone-200" aria-hidden="true" />
          <div className="h-8 w-48 bg-stone-200" aria-hidden="true" />
          <div className="mt-6 h-40 bg-stone-200" aria-hidden="true" />
        </div>
      }
    >
      <Panel>{children}</Panel>
    </Suspense>
  );
}

async function Panel({ children }: { children: React.ReactNode }) {
  const actor = await requireActor();
  const internal =
    actor.role === "owner"
      ? [
          ["/admin", "Resumen"],
          ["/admin/actividad", "Actividad"],
          ["/admin/cuentas", "Cuentas"],
          ["/admin/productos", "Productos"],
          ["/admin/categorias", "Categorías"],
          ["/admin/subcategorias", "Subcategorías"],
        ]
      : [
          ["/admin/productos", "Productos"],
          ["/admin/subcategorias", "Subcategorías"],
        ];
  const host = requestHost(await headers());
  const links = internal.map(([href, label]) => [publicAdminPath(host, href), label] as const);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <nav aria-label="Administrador" className="mb-8 flex flex-wrap items-center gap-4 text-sm">
        {links.map(([href, label]) => (
          <Link key={href} href={href} className="hover:underline">
            {label}
          </Link>
        ))}
        <form action={logout}>
          <button type="submit" className="hover:underline">
            Salir
          </button>
        </form>
      </nav>
      {children}
    </div>
  );
}
