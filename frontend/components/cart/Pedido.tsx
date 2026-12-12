"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useCart } from "@/components/cart/CartProvider";
import { formatCOP, orderMessage, orderTotal, STORE, unitPrice, whatsappURL } from "@/lib/order";

export function Pedido() {
  const { lines, ready, setQty, remove } = useCart();
  const [shown, setShown] = useState(false);
  const [mode, setMode] = useState<"pickup" | "delivery">("pickup");
  const [address, setAddress] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShown(true);
  }, []);

  if (!shown || !ready) return <p className="mx-auto max-w-6xl px-4 py-8 text-sm">Cargando pedido…</p>;

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16">
        <h1 className="text-2xl font-medium tracking-tight">Pedido</h1>
        <p className="mt-4 text-sm">Todavía no hay productos.</p>
        <Link href="/" className="mt-6 inline-block text-sm underline underline-offset-4">
          Volver al catálogo
        </Link>
      </div>
    );
  }

  const deliveryIncomplete =
    mode === "delivery" &&
    (address.trim() === "" || neighborhood.trim() === "" || phone.trim() === "");
  const message = orderMessage({
    lines,
    fulfillment: mode,
    delivery:
      mode === "delivery"
        ? {
            city: "Valledupar",
            address,
            neighborhood,
            phone,
            notes,
          }
        : undefined,
  });
  const href = deliveryIncomplete ? "#direccion" : whatsappURL(message);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 pb-16">
      <h1 className="text-2xl font-medium tracking-tight">Pedido</h1>
      <ul className="mt-8 border-t border-line">
        {lines.map((line) => {
          const min = line.min_qty ?? 1;
          const unit = unitPrice(line);
          const discounted = unit < line.price;
          return (
            <li key={line.id} className="border-b border-line py-5">
              <div className="flex items-baseline justify-between gap-4">
                <Link href={`/p/${line.slug}`} className="font-medium hover:underline">
                  {line.name}
                </Link>
                <p className="shrink-0 tabular-nums">{formatCOP(unit * line.qty)}</p>
              </div>
              <p className="mt-1 text-sm tabular-nums">
                {discounted ? (
                  <>
                    <span className="mr-2 line-through">{formatCOP(line.price)}</span>
                    <span>{formatCOP(unit)}</span>
                  </>
                ) : (
                  formatCOP(line.price)
                )}
              </p>
              {min > 1 ? <p className="mt-1 text-sm">Mínimo {min} unidades</p> : null}
              <div className="mt-4 flex items-center">
                <div className="flex items-center border border-line">
                  <button
                    type="button"
                    className="h-11 w-11 text-lg"
                    aria-label={`Quitar uno de ${line.name}`}
                    disabled={line.qty <= min}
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
          );
        })}
      </ul>
      <p className="mt-6 flex items-baseline justify-between text-lg">
        <span>Total</span>
        <span className="tabular-nums">{formatCOP(orderTotal(lines))}</span>
      </p>

      <fieldset className="mt-10">
        <legend className="text-sm font-medium">Entrega</legend>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label
            className={`flex min-h-11 items-center border px-3 py-2 text-sm leading-tight focus-within:outline-2 focus-within:outline-offset-3 ${mode === "pickup" ? "border-ink" : "border-line"}`}
          >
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
          <label
            className={`flex min-h-11 items-center border px-3 py-2 text-sm leading-tight focus-within:outline-2 focus-within:outline-offset-3 ${mode === "delivery" ? "border-ink" : "border-line"}`}
          >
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
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="block min-w-[12rem] flex-1">
              <span className="text-sm">Ciudad</span>
              <select
                value="Valledupar"
                className="mt-2 h-11 w-full border border-line bg-paper px-3 text-base"
                aria-describedby="ciudad-nota"
              >
                <option value="Valledupar">Valledupar</option>
              </select>
            </label>
            <p id="ciudad-nota" className="pb-2 text-sm">
              Por el momento solo se hacen domicilios a la ciudad de Valledupar
            </p>
          </div>
          <label className="block" htmlFor="direccion">
            <span className="text-sm">Dirección</span>
            <input
              id="direccion"
              value={address}
              onChange={(event) => {
                setAddress(event.target.value);
                setError("");
              }}
              required
              className="mt-2 h-11 w-full border border-line px-3 text-base"
            />
          </label>
          <label className="block" htmlFor="barrio">
            <span className="text-sm">Barrio</span>
            <input
              id="barrio"
              value={neighborhood}
              onChange={(event) => {
                setNeighborhood(event.target.value);
                setError("");
              }}
              required
              className="mt-2 h-11 w-full border border-line px-3 text-base"
            />
          </label>
          <label className="block" htmlFor="notas">
            <span className="flex items-baseline justify-between gap-3 text-sm">
              <span>Notas para el domiciliario</span>
              <span className="tabular-nums">
                {Array.from(notes).length}/200
              </span>
            </span>
            <textarea
              id="notas"
              value={notes}
              onChange={(event) => setNotes(event.target.value.slice(0, 200))}
              rows={3}
              maxLength={200}
              className="mt-2 w-full resize-none border border-line p-3 text-base"
            />
          </label>
          <label className="block" htmlFor="telefono">
            <span className="text-sm">Número de teléfono</span>
            <input
              id="telefono"
              type="tel"
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value);
                setError("");
              }}
              required
              className="mt-2 h-11 w-full border border-line px-3 text-base"
            />
          </label>
        </div>
      )}
      {error && <p className="mt-3 text-sm text-sold">{error}</p>}

      <a
        href={href}
        target={deliveryIncomplete ? undefined : "_blank"}
        rel="noopener noreferrer"
        className="mt-8 flex h-12 items-center justify-center bg-ink text-sm text-paper"
        onClick={(event) => {
          if (!deliveryIncomplete) return;
          event.preventDefault();
          setError("Completa la dirección, el barrio y el teléfono.");
        }}
      >
        Completar compra en WhatsApp
      </a>
    </div>
  );
}
