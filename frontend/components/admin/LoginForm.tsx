"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { FormState } from "@/lib/form-state";

export function LoginForm({
  action,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(action, { error: "" });

  useEffect(() => {
    if (!state.ok) return;
    router.replace("/admin/productos");
  }, [state.ok, router]);

  return (
    <form action={formAction} className="mt-6 space-y-4">
      <label className="block">
        <span className="text-sm">Usuario</span>
        <input
          name="username"
          type="text"
          required
          autoComplete="username"
          className="mt-1 w-full rounded border border-stone-300 px-3 py-2"
        />
      </label>
      <label className="block">
        <span className="text-sm">Contraseña</span>
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="mt-1 w-full rounded border border-stone-300 px-3 py-2"
        />
      </label>
      {state.error ? (
        <p role="alert" className="text-sm text-red-800">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending || state.ok}
        className="rounded bg-stone-900 px-4 py-2 text-white disabled:opacity-60"
      >
        {pending || state.ok ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
