"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { readCartLines, useCart } from "@/components/cart/CartProvider";
import { useToast } from "@/components/Toast";
import {
  syncCartLines,
  type CartCatalogProduct,
} from "@/lib/order";

export function CartSync() {
  const { ready, replace } = useCart();
  const { push } = useToast();
  const path = usePathname() ?? "";
  const onPedido = path.startsWith("/pedido");
  const syncedBoot = useRef(false);
  const syncedPedido = useRef(false);
  const replaceRef = useRef(replace);
  const pushRef = useRef(push);
  replaceRef.current = replace;
  pushRef.current = push;

  useEffect(() => {
    if (!onPedido) syncedPedido.current = false;
  }, [onPedido]);

  useEffect(() => {
    if (!ready) return;
    if (!onPedido && syncedBoot.current) return;
    if (onPedido && syncedPedido.current) return;
    const lines = readCartLines();
    const ids = [...new Set(lines.map((line) => line.id))];
    if (ids.length === 0) {
      if (onPedido) syncedPedido.current = true;
      else syncedBoot.current = true;
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/cart-products?ids=${ids.join(",")}`);
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { items?: CartCatalogProduct[] };
        if (!Array.isArray(data.items) || cancelled) return;
        const result = syncCartLines(readCartLines(), ids, data.items);
        if (!result || cancelled) return;
        replaceRef.current(result.lines);
        if (result.removed.length > 0) {
          const message =
            result.removed.length === 1
              ? `${result.removed[0]} ya no está disponible.`
              : `${result.removed.join(", ")} ya no están disponibles.`;
          pushRef.current(message, "error");
        }
      } catch {
        // Keep the local cart if the catalog cannot be reached.
      } finally {
        if (!cancelled) {
          if (onPedido) syncedPedido.current = true;
          else syncedBoot.current = true;
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, onPedido]);

  return null;
}
