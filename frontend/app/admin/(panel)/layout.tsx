import { Suspense } from "react";
import Link from "next/link";
import { logout } from "@/lib/admin";
import { requireAdmin } from "@/lib/admin-session";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-6xl px-4 py-8">Cargando…</p>}>
      <Panel>{children}</Panel>
    </Suspense>
  );
}

async function Panel({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <nav aria-label="Administrador" className="mb-8 flex flex-wrap items-center gap-4 text-sm">
        <Link href="/admin/productos" className="hover:underline">
          Productos
        </Link>
        <Link href="/admin/categorias" className="hover:underline">
          Categorías
        </Link>
        <Link href="/admin/subcategorias" className="hover:underline">
          Subcategorías
        </Link>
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
