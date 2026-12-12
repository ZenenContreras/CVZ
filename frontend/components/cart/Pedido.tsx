"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useCart } from "@/components/cart/CartProvider";
import { formatCOP, orderMessage, orderTotal, STORE, whatsappURL } from "@/lib/order";

export function Pedido() {
  const { lines, ready, setQty, remove } = useCart();
  const [shown, setShown] = useState(false);
  const [mode, setMode] = useState<"pickup" | "delivery">("pickup");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShown(true);
  }, []);

  if (!shown || !ready) return <p className="px-4 py-8 text-sm">Cargando pedido…</p>;

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-2xl font-medium tracking-tight">Pedido</h1>
        <p className="mt-4 text-sm">Todavía no hay productos.</p>
        <Link href="/" className="mt-6 inline-block text-sm underline underline-offset-4">
          Volver al catálogo
        </Link>
      </div>
    );
  }

  const missingAddress = mode === "delivery" && address.trim() === "";
  const message = orderMessage({
    lines,
    fulfillment: mode,
    address,
  });
  const href = missingAddress ? "#direccion" : whatsappURL(message);

  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 pb-16">
      <h1 className="text-2xl font-medium tracking-tight">Pedido</h1>
      <ul className="mt-8 border-t border-line">
        {lines.map((line) => (
          <li key={line.id} className="border-b border-line py-5">
            <div className="flex items-baseline justify-between gap-4">
              <Link href={`/p/${line.slug}`} className="font-medium hover:underline">
                {line.name}
              </Link>
              <p className="shrink-0 tabular-nums">{formatCOP(line.price * line.qty)}</p>
            </div>
            <p className="mt-1 text-sm tabular-nums">{formatCOP(line.price)}</p>
            <div className="mt-4 flex items-center">
              <div className="flex items-center border border-line">
                <button
                  type="button"
                  className="h-11 w-11 text-lg"
                  aria-label={`Quitar uno de ${line.name}`}
                  disabled={line.qty <= 1}
                  onClick={() => setQty(line.id, line.qty - 1)}
                >
                  −
                </button>
                <span className="w-8 text-center text-sm tabular-nums">{line.qty}</span>
                <button
                  type="button"
                  className="h-11 w-11 text-lg"
                  aria-label={`Sumar uno de ${line.name}`}
                  onClick={() => setQty(line.id, line.qty + 1)}
                >
                  +
                </button>
              </div>
              <button type="button" className="ml-auto h-11 px-3 text-sm" onClick={() => remove(line.id)}>
                Quitar
              </button>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-6 flex items-baseline justify-between text-lg">
        <span>Total</span>
        <span className="tabular-nums">{formatCOP(orderTotal(lines))}</span>
      </p>

      <fieldset className="mt-10">
        <legend className="text-sm font-medium">Entrega</legend>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className={`flex min-h-11 items-center border px-3 py-2 text-sm leading-tight focus-within:outline-2 focus-within:outline-offset-3 ${mode === "pickup" ? "border-ink" : "border-line"}`}>
            <input
              className="sr-only"
              type="radio"
              name="entrega"
              value="pickup"
              checked={mode === "pickup"}
              onChange={() => {
                setMode("pickup");
                setError("");
              }}
            />
            Recoger en tienda
          </label>
          <label className={`flex min-h-11 items-center border px-3 py-2 text-sm leading-tight focus-within:outline-2 focus-within:outline-offset-3 ${mode === "delivery" ? "border-ink" : "border-line"}`}>
            <input
              className="sr-only"
              type="radio"
              name="entrega"
              value="delivery"
              checked={mode === "delivery"}
              onChange={() => {
                setMode("delivery");
                setError("");
              }}
            />
            A domicilio
          </label>
        </div>
      </fieldset>

      {mode === "pickup" ? (
        <div className="mt-6 max-w-prose">
          <p>{STORE.address}</p>
          <p className="mt-2 text-sm">{STORE.hours}</p>
        </div>
      ) : (
        <label className="mt-6 block" htmlFor="direccion">
          <span className="text-sm">Dirección</span>
          <textarea
            id="direccion"
            value={address}
            onChange={(event) => {
              setAddress(event.target.value);
              setError("");
            }}
            rows={3}
            required
            className="mt-2 w-full border border-line p-3 text-base"
          />
        </label>
      )}
      {error && <p className="mt-3 text-sm text-sold">{error}</p>}

      <a
        href={href}
        target={missingAddress ? undefined : "_blank"}
        rel="noopener noreferrer"
        className="mt-8 flex h-12 items-center justify-center bg-ink text-sm text-paper"
        onClick={(event) => {
          if (!missingAddress) return;
          event.preventDefault();
          setError("Escribe la dirección de domicilio.");
        }}
      >
        Completar compra en WhatsApp
      </a>
    </div>
  );
}
