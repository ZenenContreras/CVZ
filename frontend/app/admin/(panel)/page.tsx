import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { AdminListSkeleton } from "@/components/admin/AdminSkeleton";
import { getAdminStats, type StatsWindow } from "@/lib/admin-api";
import { adminHref, requireActor } from "@/lib/admin-session";
import { formatCOP } from "@/lib/api";

export default function AdminHome() {
  return (
    <Suspense fallback={<AdminListSkeleton />}>
      <Resumen />
    </Suspense>
  );
}

async function Resumen() {
  const actor = await requireActor();
  if (actor.role !== "owner") redirect(await adminHref("/admin/productos"));
  const stats = await getAdminStats();
  return (
    <section>
      <h1 className="mb-6 text-2xl font-semibold">Resumen</h1>
      <p className="mb-6 max-w-2xl text-sm text-stone-600">
        Un pedido armado abre WhatsApp. No confirma que el mensaje se haya enviado.
      </p>
      <div className="space-y-12">
        {stats.windows.map((window) => (
          <Window key={window.label} window={window} />
        ))}
      </div>
    </section>
  );
}

function Window({ window }: { window: StatsWindow }) {
  return (
    <section>
      <h2 className="text-lg font-medium">{window.label}</h2>
      <div className="mt-5 space-y-6">
        <Group title="Tienda">
          <Tile value={String(window.views)} label="Páginas abiertas" hint="Veces que se abrió una página de la tienda." />
          <Tile value={String(window.visitors)} label="Personas" hint="Navegadores distintos en este periodo." />
        </Group>
        <Group title="Carrito">
          <Tile
            value={String(window.carts)}
            label="Con productos"
            hint="Personas que tenían al menos un producto en el carrito."
          />
          <Tile
            value={String(window.carts_without_order)}
            label="Sin pedido"
            hint="De esas, las que no abrieron WhatsApp."
          />
        </Group>
        <Group title="Pedidos">
          <Tile value={String(window.orders)} label="Armados" hint="Clics que abrieron WhatsApp." />
          <Tile value={formatCOP(window.orders_total)} label="Suma" hint="Total de esos pedidos." />
          <Tile value={formatCOP(window.orders_average)} label="Promedio" hint="Promedio por pedido." />
        </Group>
        <div className="space-y-1 text-sm text-stone-600">
          <p>
            {window.cash} pedidos en efectivo y {window.transfer} por transferencia.
          </p>
          <p>
            {window.pickup} para recoger en la tienda y {window.delivery} a domicilio.
          </p>
        </div>
      </div>
      <h3 className="mt-6 text-sm font-medium">Productos más pedidos</h3>
      {window.top_products.length === 0 ? (
        <p className="mt-2 text-sm text-stone-600">Todavía no hay pedidos en este periodo.</p>
      ) : (
        <ul className="mt-3 divide-y divide-stone-200 border border-stone-300 text-sm">
          {window.top_products.map((item, index) => (
            <li key={`${item.name}-${index}`} className="flex items-baseline justify-between gap-4 px-4 py-3">
              <span>{item.name}</span>
              <span className="shrink-0 tabular-nums text-stone-600">
                {item.qty} · {formatCOP(item.total)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="text-sm font-medium text-stone-600">{title}</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">{children}</div>
    </div>
  );
}

function Tile({ value, label, hint }: { value: string; label: string; hint: string }) {
  return (
    <div className="border border-stone-300 px-4 py-4">
      <p className="text-2xl tabular-nums">{value}</p>
      <p className="mt-3 text-sm font-medium">{label}</p>
      <p className="mt-1 text-sm text-stone-600">{hint}</p>
    </div>
  );
}
