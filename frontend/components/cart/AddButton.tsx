"use client";

import { useState } from "react";
import { useCart } from "@/components/cart/CartProvider";

export function AddButton({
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
    image?: string;
    code?: string;
    variant?: string;
  };
}) {
  const { add } = useCart();
  const min = product.min_qty && product.min_qty > 0 ? product.min_qty : 1;
  // With a shared reference code, first add uses 1 so colors can mix toward the minimum.
  const floor = product.code ? 1 : min;
  const [qty, setQty] = useState(floor);
  return (
    <div className="flex items-center gap-2">
      <div className="flex shrink-0 items-center border border-line">
        <button
          type="button"
          className="h-11 w-9 text-lg"
          aria-label="Quitar uno"
          disabled={!product.available || qty <= floor}
          onClick={() => setQty((current) => Math.max(floor, current - 1))}
        >
          −
        </button>
        <span className="w-7 text-center text-sm tabular-nums">{qty}</span>
        <button
          type="button"
          className="h-11 w-9 text-lg"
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
    </div>
  );
}
