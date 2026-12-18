"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export function UnsavedGuard({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const dirtyForms = useRef(new Set<HTMLFormElement>());
  const baselines = useRef(new WeakMap<HTMLFormElement, string>());
  const generation = useRef(new WeakMap<HTMLFormElement, number>());
  const pending = useRef(new WeakMap<HTMLFormElement, number>());
  const submitted = useRef(new WeakMap<HTMLFormElement, string>());
  const [dirty, setDirty] = useState(false);
  const [href, setHref] = useState<string | null>(null);

  useEffect(() => {
    const node = root.current;
    if (!node) return;

    const ensureBaseline = (form: HTMLFormElement) => {
      if (!baselines.current.has(form)) {
        baselines.current.set(form, formSignature(form));
      }
    };

    const syncForm = (form: HTMLFormElement) => {
      ensureBaseline(form);
      const next = (generation.current.get(form) ?? 0) + 1;
      generation.current.set(form, next);
      if (formSignature(form) === baselines.current.get(form)) {
        dirtyForms.current.delete(form);
      } else {
        dirtyForms.current.add(form);
      }
      setDirty(dirtyForms.current.size > 0);
    };

    const touch = (event: Event) => {
      const form = controlForm(event.target);
      if (!form || !node.contains(form)) return;
      // After React commits controlled / hidden fields (PriceField).
      setTimeout(() => {
        if (node.contains(form)) syncForm(form);
      }, 0);
    };

    const onFocusIn = (event: Event) => {
      const form = controlForm(event.target);
      if (!form || !node.contains(form)) return;
      ensureBaseline(form);
    };

    const onSubmit = (event: Event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement) || !node.contains(form)) return;
      pending.current.set(form, generation.current.get(form) ?? 0);
      submitted.current.set(form, formSignature(form));
    };

    const onSaved = (event: Event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      const snap = pending.current.get(form);
      const saved = submitted.current.get(form);
      if (snap === undefined || saved === undefined) return;
      baselines.current.set(form, saved);
      if (formSignature(form) === saved) {
        dirtyForms.current.delete(form);
      } else {
        dirtyForms.current.add(form);
      }
      setDirty(dirtyForms.current.size > 0);
    };

    const watchForms = () => {
      for (const form of [...dirtyForms.current]) {
        if (!form.isConnected || !node.contains(form)) dirtyForms.current.delete(form);
      }
      for (const form of node.querySelectorAll("form")) {
        ensureBaseline(form);
      }
      setDirty(dirtyForms.current.size > 0);
    };
    watchForms();
    const mo = new MutationObserver(watchForms);
    mo.observe(node, { childList: true, subtree: true });

    node.addEventListener("focusin", onFocusIn);
    node.addEventListener("input", touch);
    node.addEventListener("change", touch);
    node.addEventListener("submit", onSubmit);
    node.addEventListener("cvz-saved", onSaved);
    return () => {
      mo.disconnect();
      node.removeEventListener("focusin", onFocusIn);
      node.removeEventListener("input", touch);
      node.removeEventListener("change", touch);
      node.removeEventListener("submit", onSubmit);
      node.removeEventListener("cvz-saved", onSaved);
    };
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const target = (event.target as Element | null)?.closest("a[href]");
      if (!(target instanceof HTMLAnchorElement)) return;
      if (target.closest("[role=dialog]")) return;
      const next = target.getAttribute("href");
      if (!next || next.startsWith("#") || next.startsWith("mailto:") || next.startsWith("tel:")) return;
      if (next === window.location.pathname + window.location.search) return;
      event.preventDefault();
      setHref(target.href);
    };
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [dirty]);

  return (
    <div ref={root}>
      {children}
      {href ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" role="dialog" aria-modal="true" aria-labelledby="unsaved-title">
          <div className="w-full max-w-sm border border-stone-300 bg-white p-6">
            <h2 id="unsaved-title" className="text-lg font-semibold">
              Hay cambios sin guardar
            </h2>
            <p className="mt-2 text-sm text-stone-700">Si sales ahora se pierden. ¿Quieres salir?</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                className="rounded bg-stone-900 px-4 py-2 text-sm text-white"
                onClick={() => setHref(null)}
              >
                Quedarme
              </button>
              <a
                href={href}
                className="rounded border border-stone-300 px-4 py-2 text-sm"
                onClick={() => {
                  dirtyForms.current.clear();
                  setDirty(false);
                }}
              >
                Salir
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function DirtySubmit({
  label,
  pending = false,
  disabled = false,
  reason,
  className = "rounded bg-stone-900 px-4 py-2 text-white disabled:opacity-60",
}: {
  label: string;
  pending?: boolean;
  disabled?: boolean;
  reason?: string;
  className?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const baseline = useRef("");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    baseline.current = formSignature(form);
    setDirty(false);

    const check = () => {
      // After React commits controlled / hidden fields (PriceField).
      setTimeout(() => {
        if (ref.current?.form !== form) return;
        setDirty(formSignature(form) !== baseline.current);
      }, 0);
    };

    const onSaved = () => {
      baseline.current = formSignature(form);
      setDirty(false);
    };

    form.addEventListener("input", check);
    form.addEventListener("change", check);
    form.addEventListener("cvz-saved", onSaved);
    return () => {
      form.removeEventListener("input", check);
      form.removeEventListener("change", check);
      form.removeEventListener("cvz-saved", onSaved);
    };
  }, []);

  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <button ref={ref} type="submit" disabled={pending || disabled || !dirty} className={className}>
        {pending ? "Guardando…" : label}
      </button>
      <span
        className={`text-sm text-stone-500 ${pending || (!reason && dirty) ? "invisible" : ""}`}
        aria-hidden={pending || (!reason && dirty)}
      >
        {reason || "Haz un cambio para guardar"}
      </span>
    </span>
  );
}

export function formSignature(form: HTMLFormElement) {
  const parts: string[] = [];
  for (const el of Array.from(form.elements)) {
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) {
      continue;
    }
    if (!el.name || el.disabled) continue;
    if (el instanceof HTMLInputElement) {
      if (el.type === "button" || el.type === "submit" || el.type === "reset") continue;
      if (el.type === "checkbox" || el.type === "radio") {
        parts.push(`${el.type}:${el.name}:${el.value}:${el.checked ? "1" : "0"}`);
        continue;
      }
      if (el.type === "file") {
        const file = el.files?.[0];
        parts.push(`file:${el.name}:${file ? `${file.name}:${file.size}:${file.lastModified}` : ""}`);
        continue;
      }
    }
    parts.push(`${el.tagName}:${el.name}:${el.value}`);
  }
  return parts.join("\n");
}

function controlForm(target: EventTarget | null) {
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  ) {
    return target.form;
  }
  return null;
}
