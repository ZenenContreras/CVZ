"use client";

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
  };
}) {
  const { add } = useCart();
  const min = product.min_qty && product.min_qty > 0 ? product.min_qty : 1;
  return (
    <button
      type="button"
      className="h-11 w-full border border-ink bg-ink text-sm text-paper disabled:border-line disabled:bg-paper disabled:text-ink"
      disabled={!product.available}
      onClick={() => add(product, min)}
    >
      {product.available ? "Agregar" : "Agotado"}
    </button>
  );
}
