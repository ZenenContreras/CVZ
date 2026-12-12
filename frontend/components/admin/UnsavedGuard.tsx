"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export function UnsavedGuard({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [dirty, setDirty] = useState(false);
  const [href, setHref] = useState<string | null>(null);

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const mark = () => setDirty(true);
    node.addEventListener("input", mark);
    node.addEventListener("change", mark);
    return () => {
      node.removeEventListener("input", mark);
      node.removeEventListener("change", mark);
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
              <a href={href} className="rounded border border-stone-300 px-4 py-2 text-sm" onClick={() => setDirty(false)}>
                Salir
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
