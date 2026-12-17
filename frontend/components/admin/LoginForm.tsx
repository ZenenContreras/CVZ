"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/form-state";

const field =
  "mt-2 w-full rounded border border-stone-300 px-3 py-3 text-base";

export function LoginForm({
  action,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
}) {
  const [state, formAction, pending] = useActionState(action, { error: "" });

  return (
    <form action={formAction} className="mt-8 flex flex-col gap-5">
      <label className="block">
        <span className="text-sm">Usuario</span>
        <input name="username" type="text" required autoComplete="username" className={field} />
      </label>
      <label className="block">
        <span className="text-sm">Contraseña</span>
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
        className="rounded bg-stone-900 px-4 py-3 text-white disabled:opacity-60"
      >
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
