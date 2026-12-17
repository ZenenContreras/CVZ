import { Suspense } from "react";
import { ActionForm } from "@/components/admin/ActionForm";
import { AdminListSkeleton } from "@/components/admin/AdminSkeleton";
import { createStaff, deleteStaff, updateStaffPassword } from "@/lib/admin";
import { getAdminStaff } from "@/lib/admin-api";
import { requireOwner } from "@/lib/admin-session";

const field = "mt-2 w-full rounded border border-stone-300 px-3 py-3 text-base sm:w-64";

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
      <h1 className="text-2xl font-semibold">Cuentas</h1>
      <p className="mt-3 max-w-2xl text-sm text-stone-600">
        Estas cuentas editan productos y subcategorías. No ven el resumen, la actividad ni esta pantalla.
      </p>
      <ActionForm action={createStaff} resetOnOk className="mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-end">
        <label className="block w-full sm:w-auto">
          <span className="text-sm">Usuario</span>
          <input name="username" required autoComplete="off" className={field} />
        </label>
        <label className="block w-full sm:w-auto">
          <span className="text-sm">Contraseña</span>
          <input name="password" type="password" required autoComplete="new-password" className={field} />
        </label>
        <button type="submit" className="w-full rounded bg-stone-900 px-4 py-3 text-white sm:w-auto">
          Crear
        </button>
      </ActionForm>
      {staff.length === 0 ? (
        <p className="mt-8 text-sm text-stone-600">No hay cuentas.</p>
      ) : (
        <ul className="mt-8 divide-y divide-stone-200 border border-stone-300">
          {staff.map((account) => (
            <li key={account.id} className="flex flex-col gap-4 px-4 py-5 sm:px-5">
              <span className="font-medium">{account.username}</span>
              <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end">
                <ActionForm action={updateStaffPassword} resetOnOk className="flex flex-col items-start gap-4 sm:flex-row sm:items-end">
                  <input type="hidden" name="id" value={account.id} />
                  <label className="block w-full sm:w-auto">
                    <span className="text-sm">Nueva contraseña</span>
                    <input
                      name="password"
                      type="password"
                      required
                      autoComplete="new-password"
                      className={field}
                    />
                  </label>
                  <button type="submit" className="w-full rounded border border-stone-300 px-4 py-3 text-sm sm:w-auto">
                    Cambiar
                  </button>
                </ActionForm>
                <ActionForm action={deleteStaff}>
                  <input type="hidden" name="id" value={account.id} />
                  <button type="submit" className="px-1 py-3 text-sm text-red-800 hover:underline">
                    Borrar
                  </button>
                </ActionForm>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
