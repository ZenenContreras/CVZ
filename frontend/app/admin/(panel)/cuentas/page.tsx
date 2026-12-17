import { Suspense } from "react";
import { ActionForm } from "@/components/admin/ActionForm";
import { AdminListSkeleton } from "@/components/admin/AdminSkeleton";
import { createStaff, deleteStaff, updateStaffPassword } from "@/lib/admin";
import { getAdminStaff } from "@/lib/admin-api";
import { requireOwner } from "@/lib/admin-session";

const field = "mt-1 w-full rounded border border-stone-300 px-3 py-2 text-base";

export default function AccountsPage() {
  return (
    <Suspense fallback={<AdminListSkeleton />}>
      <Accounts />
    </Suspense>
  );
}

async function Accounts() {
  await requireOwner();
  const staff = await getAdminStaff();
  return (
    <section>
      <h1 className="mb-6 text-2xl font-semibold">Cuentas</h1>
      <p className="mb-6 text-sm text-stone-600">
        Estas cuentas editan productos y subcategorías. No ven el resumen, la actividad ni esta pantalla.
      </p>
      <ActionForm action={createStaff} resetOnOk className="mb-8 flex flex-wrap items-end gap-3">
        <label className="block w-full min-w-0 max-w-72">
          <span className="block text-sm">Usuario</span>
          <input name="username" required autoComplete="off" className={field} />
        </label>
        <label className="block w-full min-w-0 max-w-72">
          <span className="block text-sm">Contraseña</span>
          <input name="password" type="password" required autoComplete="new-password" className={field} />
        </label>
        <button type="submit" className="h-10 shrink-0 rounded bg-stone-900 px-4 text-sm text-white">
          Crear
        </button>
      </ActionForm>
      {staff.length === 0 ? (
        <p className="text-sm text-stone-600">No hay cuentas.</p>
      ) : (
        <ul className="divide-y divide-stone-200 border border-stone-200 bg-white">
          {staff.map((account) => (
            <li
              key={account.id}
              className="flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-end sm:px-4"
            >
              <span className="min-w-0 flex-1 font-medium sm:pb-2">{account.username}</span>
              <ActionForm
                action={updateStaffPassword}
                resetOnOk
                className="flex min-w-0 flex-wrap items-end gap-3"
              >
                <input type="hidden" name="id" value={account.id} />
                <label className="block w-full min-w-0 max-w-72">
                  <span className="block text-sm">Nueva contraseña</span>
                  <input
                    name="password"
                    type="password"
                    required
                    autoComplete="new-password"
                    className={field}
                  />
                </label>
                <button type="submit" className="h-10 shrink-0 rounded border border-stone-300 px-4 text-sm">
                  Cambiar
                </button>
              </ActionForm>
              <ActionForm action={deleteStaff}>
                <input type="hidden" name="id" value={account.id} />
                <button type="submit" className="h-10 px-1 text-sm text-red-800 hover:underline">
                  Borrar
                </button>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
