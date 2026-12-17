"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useCart, useOnAdminHost } from "@/components/cart/CartProvider";

type Tone = "ok" | "error";

type ToastItem = {
  id: number;
  message: string;
  tone: Tone;
};

type ToastAPI = {
  items: ToastItem[];
  push: (message: string, tone?: Tone) => void;
  dismiss: (id: number) => void;
};

const ToastContext = createContext<ToastAPI | null>(null);

function useToastAPI() {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast fuera del proveedor");
  return api;
}

export function useToast() {
  const { push } = useToastAPI();
  return { push };
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((row) => row.id !== id));
  }, []);

  const push = useCallback((message: string, tone: Tone = "ok") => {
    const text = message.trim();
    if (!text) return;
    const id = Date.now() + Math.random();
    setItems((prev) => [...prev, { id, message: text, tone }]);
    window.setTimeout(() => {
      setItems((prev) => prev.filter((row) => row.id !== id));
    }, 2000);
  }, []);

  return (
    <ToastContext.Provider value={{ items, push, dismiss }}>
      {children}
    </ToastContext.Provider>
  );
}

export function ToastDock() {
  const { items, dismiss } = useToastAPI();
  const path = usePathname() ?? "";
  const onAdminHost = useOnAdminHost();
  const { count } = useCart();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShown(true);
  }, []);
  const bar = shown && count > 0 && !onAdminHost && !path.startsWith("/admin") && !path.startsWith("/pedido");

  return (
    <div
      className={`pointer-events-none fixed right-4 z-50 flex w-[min(100%-2rem,20rem)] flex-col-reverse gap-2 ${
        bar ? "bottom-20" : "bottom-4"
      }`}
    >
      {items.map((item) => (
        <div
          key={item.id}
          role={item.tone === "error" ? "alert" : "status"}
          className={`pointer-events-auto flex items-start gap-3 border px-4 py-3 text-sm ${
            item.tone === "error" ? "border-sold bg-paper text-sold" : "border-ink bg-ink text-paper"
          }`}
        >
          <p className="min-w-0 flex-1">{item.message}</p>
          <button
            type="button"
            className="shrink-0 text-base leading-none"
            aria-label="Cerrar"
            onClick={() => dismiss(item.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

/** Muestra un aviso al montar (errores de página o filtros). */
export function ToastOnMount({ message, tone = "error" }: { message: string; tone?: Tone }) {
  const { push } = useToast();
  useEffect(() => {
    push(message, tone);
  }, [message, tone, push]);
  return null;
}
