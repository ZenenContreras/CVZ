"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/form-state";

const field = "mt-1 w-full rounded border border-stone-300 px-3 py-2 text-base";

export function LoginForm({
  action,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
}) {
  const [state, formAction, pending] = useActionState(action, { error: "" });

  return (
    <form action={formAction} className="mt-0 flex flex-col gap-4">
      <label className="block max-w-72">
        <span className="block text-sm">Usuario</span>
        <input name="username" type="text" required autoComplete="username" className={field} />
      </label>
      <label className="block max-w-72">
        <span className="block text-sm">Contraseña</span>
        <input name="password" type="password" required autoComplete="current-password" className={field} />
      </label>
      {state.error ? (
        <p role="alert" className="text-sm text-red-800">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="h-10 w-fit rounded bg-stone-900 px-4 text-sm text-white disabled:opacity-60"
      >
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
