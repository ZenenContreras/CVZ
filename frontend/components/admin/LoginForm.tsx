"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/form-state";

const field =
  "mt-1 h-11 w-full border border-line bg-paper px-3 text-base text-ink placeholder:text-ink/40";

export function LoginForm({
  action,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
}) {
  const [state, formAction, pending] = useActionState(action, { error: "" });

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="block">
        <span className="block text-sm">Usuario</span>
        <input name="username" type="text" required autoComplete="username" className={field} />
      </label>
      <label className="block">
        <span className="block text-sm">Contraseña</span>
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className={field}
        />
      </label>
      {state.error ? (
        <p role="alert" className="text-sm text-sold">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="mt-2 h-11 w-full bg-ink text-sm text-paper disabled:opacity-60"
      >
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
