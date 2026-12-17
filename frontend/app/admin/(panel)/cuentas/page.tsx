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
              className="flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-4"
            >
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-3">
                <span className="shrink-0 font-medium">{account.username}</span>
                <ActionForm
                  action={updateStaffPassword}
                  resetOnOk
                  className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center"
                >
                  <input type="hidden" name="id" value={account.id} />
                  <label className="block w-full min-w-0 max-w-72 sm:flex sm:max-w-none sm:items-center sm:gap-2">
                    <span className="block text-sm sm:shrink-0">Nueva contraseña</span>
                    <input
                      name="password"
                      type="password"
                      required
                      autoComplete="new-password"
                      className={`${field} sm:mt-0 sm:w-56`}
                    />
                  </label>
                  <button
                    type="submit"
                    className="h-10 shrink-0 rounded border border-stone-300 px-4 text-sm"
                  >
                    Cambiar
                  </button>
                </ActionForm>
              </div>
              <ActionForm action={deleteStaff} className="sm:shrink-0">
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
