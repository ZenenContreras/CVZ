"use client";

import { useState } from "react";
import { useCart } from "@/components/cart/CartProvider";
import { useToast } from "@/components/Toast";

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
    variant_id?: number;
    mix?: boolean;
  };
}) {
  const { add } = useCart();
  const { push } = useToast();
  const min = product.min_qty && product.min_qty > 0 ? product.min_qty : 1;
  // Several colors of the same product can mix toward the minimum.
  const floor = product.mix ? 1 : min;
  const [qty, setQty] = useState(floor);
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="flex w-full items-center border border-line sm:w-auto sm:shrink-0">
        <button
          type="button"
          className="h-11 w-11 text-lg sm:w-9"
          aria-label="Quitar uno"
          disabled={!product.available || qty <= floor}
          onClick={() => setQty((current) => Math.max(floor, current - 1))}
        >
          −
        </button>
        <span className="min-w-8 flex-1 text-center text-sm tabular-nums sm:w-7 sm:flex-none">{qty}</span>
        <button
          type="button"
          className="h-11 w-11 text-lg sm:w-9"
          aria-label="Sumar uno"
          disabled={!product.available}
          onClick={() => setQty((current) => current + 1)}
        >
          +
        </button>
      </div>
      <button
        type="button"
        className="h-11 w-full border border-ink bg-ink text-sm text-paper disabled:border-line disabled:bg-paper disabled:text-ink sm:min-w-0 sm:flex-1"
        disabled={!product.available}
        onClick={() => {
          add(product, qty);
          push("Producto agregado");
        }}
      >
        {product.available ? "Agregar" : "Agotado"}
      </button>
    </div>
  );
}
