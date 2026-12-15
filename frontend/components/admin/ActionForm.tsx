"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { useToast } from "@/components/Toast";
import type { FormState } from "@/lib/form-state";

export function ActionForm({
  action,
  className,
  children,
  resetOnOk = false,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  className?: string;
  children: ReactNode;
  resetOnOk?: boolean;
}) {
  const { push } = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(action, { error: "" });
  const seen = useRef(state);
  const scrollY = useRef<number | null>(null);
  const [key, setKey] = useState(0);

  useEffect(() => {
    if (scrollY.current != null) {
      const y = scrollY.current;
      scrollY.current = null;
      requestAnimationFrame(() => window.scrollTo(0, y));
    }
    if (seen.current === state) return;
    seen.current = state;
    if (state.error) push(state.error, "error");
    if (state.notice) {
      push(state.notice);
      formRef.current?.dispatchEvent(new Event("cvz-saved", { bubbles: true }));
    }
    if (state.ok && resetOnOk) setKey((n) => n + 1);
  }, [state, push, resetOnOk]);

  return (
    <form
      ref={formRef}
      key={resetOnOk ? key : undefined}
      action={formAction}
      className={className}
      onSubmit={() => {
        scrollY.current = window.scrollY;
      }}
    >
      {state.error ? (
        <p role="alert" className="mb-3 w-full text-sm text-red-800">
          {state.error}
        </p>
      ) : null}
      {children}
      {pending ? <span className="sr-only">Guardando…</span> : null}
    </form>
  );
}
