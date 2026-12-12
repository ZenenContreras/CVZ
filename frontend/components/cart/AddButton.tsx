"use client";

import { useCart } from "@/components/cart/CartProvider";

export function AddButton({
  product,
}: {
  product: { id: number; slug: string; name: string; price: number; available: boolean };
}) {
  const { add } = useCart();
  return (
    <button
      type="button"
      className="h-11 w-full border border-ink bg-ink text-sm text-paper disabled:border-line disabled:bg-paper disabled:text-ink"
      disabled={!product.available}
      onClick={() => add(product)}
    >
      {product.available ? "Agregar" : "Agotado"}
    </button>
  );
}
