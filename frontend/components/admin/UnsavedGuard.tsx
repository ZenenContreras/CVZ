"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export function UnsavedGuard({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const dirtyForms = useRef(new Map<HTMLFormElement, number>());
  const generation = useRef(new WeakMap<HTMLFormElement, number>());
  const pending = useRef(new WeakMap<HTMLFormElement, number>());
  const [dirty, setDirty] = useState(false);
  const [href, setHref] = useState<string | null>(null);

  useEffect(() => {
    const node = root.current;
    if (!node) return;

    const touch = (event: Event) => {
      const form = controlForm(event.target);
      if (!form || !node.contains(form)) return;
      const next = (generation.current.get(form) ?? 0) + 1;
      generation.current.set(form, next);
      dirtyForms.current.set(form, next);
      setDirty(true);
    };

    const onSubmit = (event: Event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement) || !node.contains(form)) return;
      pending.current.set(form, generation.current.get(form) ?? 0);
    };

    const onSaved = (event: Event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      const snap = pending.current.get(form);
      if (snap !== undefined && snap === generation.current.get(form)) {
        dirtyForms.current.delete(form);
      }
      setDirty(dirtyForms.current.size > 0);
    };

    node.addEventListener("input", touch);
    node.addEventListener("change", touch);
    node.addEventListener("submit", onSubmit);
    node.addEventListener("cvz-saved", onSaved);
    return () => {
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
