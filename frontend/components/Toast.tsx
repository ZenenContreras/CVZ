"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useCart } from "@/components/cart/CartProvider";

type Tone = "ok" | "error";

type ToastItem = {
  id: number;
  message: string;
  tone: Tone;
};

type ToastAPI = {
  push: (message: string, tone?: Tone) => void;
};

const ToastContext = createContext<ToastAPI | null>(null);

export function useToast() {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast fuera del proveedor");
  return api;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const path = usePathname() ?? "";
  const { count } = useCart();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShown(true);
  }, []);
  const bar = shown && count > 0 && !path.startsWith("/admin") && !path.startsWith("/pedido");

  const push = useCallback((message: string, tone: Tone = "ok") => {
    const text = message.trim();
    if (!text) return;
    const id = Date.now() + Math.random();
    setItems((prev) => [...prev, { id, message: text, tone }]);
    window.setTimeout(() => {
      setItems((prev) => prev.filter((row) => row.id !== id));
    }, 4000);
  }, []);

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div
        className={`pointer-events-none fixed right-4 z-50 flex w-[min(100%-2rem,20rem)] flex-col-reverse gap-2 ${
          bar ? "bottom-20" : "bottom-4"
        }`}
      >
        {items.map((item) => (
          <p
            key={item.id}
            role={item.tone === "error" ? "alert" : "status"}
            className={`border px-4 py-3 text-sm ${
              item.tone === "error" ? "border-sold bg-paper text-sold" : "border-ink bg-ink text-paper"
            }`}
          >
            {item.message}
          </p>
        ))}
      </div>
    </ToastContext.Provider>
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
