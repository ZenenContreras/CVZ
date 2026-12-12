"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useCart } from "@/components/cart/CartProvider";

export function ProductPurchase({
  product,
}: {
  product: {
    id: number;
    slug: string;
    name: string;
    price: number;
    available: boolean;
    min_qty?: number;
    price_6?: number | null;
    price_12?: number | null;
  };
}) {
  const { add, count } = useCart();
  const min = product.min_qty && product.min_qty > 0 ? product.min_qty : 1;
  const [qty, setQty] = useState(min);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShown(true);
  }, []);

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4">
        <div className="flex items-center border border-line">
          <button
            type="button"
            className="h-11 w-11 text-lg"
            aria-label="Quitar uno"
            disabled={!product.available || qty <= min}
            onClick={() => setQty((current) => Math.max(min, current - 1))}
          >
            −
          </button>
          <span className="w-8 text-center text-sm tabular-nums">{qty}</span>
          <button
            type="button"
            className="h-11 w-11 text-lg"
            aria-label="Sumar uno"
            disabled={!product.available}
            onClick={() => setQty((current) => current + 1)}
          >
            +
          </button>
        </div>
        <button
          type="button"
          className="h-11 min-w-0 flex-1 border border-ink bg-ink text-sm text-paper disabled:border-line disabled:bg-paper disabled:text-ink"
          disabled={!product.available}
          onClick={() => add(product, qty)}
        >
          {product.available ? "Agregar" : "Agotado"}
        </button>
        {shown && count > 0 && (
          <Link href="/pedido" className="shrink-0 text-sm font-medium">
            Pedido
          </Link>
        )}
      </div>
    </div>
  );
}
