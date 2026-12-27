"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useCart, type CartLine } from "@/components/cart/CartProvider";
import { productPhoto } from "@/lib/api";
import { visitorID } from "@/lib/visitor";
import { BackLink } from "@/components/catalog/BackButton";
import { useToast } from "@/components/Toast";
import {
  formatCOP,
  lineLabel,
  nextTierHint,
  variantPath,
  orderTotal,
  pricingQty,
  referenceComplete,
  referenceGroups,
  STORE,
  TRANSFER_MIN_TOTAL,
  unitPrice,
} from "@/lib/order";

export function Pedido() {
  const { lines, ready, setQty, remove } = useCart();
  const { push } = useToast();
  const [shown, setShown] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [payment, setPayment] = useState<"cash" | "transfer">("cash");
  const [invoiceName, setInvoiceName] = useState("");
  const [invoiceCc, setInvoiceCc] = useState("");
  const [invoicePhone, setInvoicePhone] = useState("");
  const [invoiceEmail, setInvoiceEmail] = useState("");
  const [invoiceAddress, setInvoiceAddress] = useState("");
  const [invoiceCity, setInvoiceCity] = useState("");
  const [mode, setMode] = useState<"pickup" | "delivery">("pickup");
  const [address, setAddress] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShown(true);
  }, []);

  if (!shown || !ready) {
    return (
      <div className="mx-auto max-w-6xl px-4 pt-8 pb-16" aria-busy="true">
        <div className="h-5 w-20 bg-line" aria-hidden="true" />
        <div className="mt-6 h-8 w-40 bg-line" aria-hidden="true" />
        <div className="mt-8 space-y-6 border-t border-line pt-5">
          <div className="h-20 bg-line" aria-hidden="true" />
          <div className="h-20 bg-line" aria-hidden="true" />
        </div>
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8">
        <BackLink />
        <h1 className="mt-6 text-2xl font-medium tracking-tight">Pedido</h1>
        <p className="mt-4 text-sm">Todavía no hay productos.</p>
      </div>
    );
  }

  const groups = referenceGroups(lines);
  const incompleteRefs = !referenceComplete(lines);
  const unavailable = lines.some((line) => line.available === false);
  const total = orderTotal(lines);
  const transferOk = total > TRANSFER_MIN_TOTAL;
  const activePayment = payment === "transfer" && !transferOk ? "cash" : payment;
  const deliveryIncomplete =
    mode === "delivery" &&
    (address.trim() === "" || neighborhood.trim() === "" || phone.trim() === "");
  const invoiceIncomplete =
    activePayment === "transfer" &&
    (invoiceName.trim() === "" ||
      invoiceCc.trim() === "" ||
      invoicePhone.trim() === "" ||
      invoiceEmail.trim() === "" ||
      !invoiceEmail.includes("@") ||
      invoiceAddress.trim() === "" ||
      invoiceCity.trim() === "");
  async function sendOrder() {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/whatsapp-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: customerName,
          payment: activePayment,
          invoice:
            activePayment === "transfer"
              ? {
                  name: invoiceName,
                  cc: invoiceCc,
                  phone: invoicePhone,
                  email: invoiceEmail,
                  address: invoiceAddress,
                  city: invoiceCity,
                }
              : undefined,
          fulfillment: mode,
          visitor: visitorID() || undefined,
          lines: lines.map((line) => ({
            product_id: line.id,
            quantity: line.qty,
            variant: line.variant ?? "",
            shown_price: unitPrice(line, pricingQty(line, lines)),
          })),
          delivery:
            mode === "delivery"
              ? { city: "Valledupar", address, neighborhood, phone, notes }
              : undefined,
        }),
      });
      const data = (await res.json()) as {
        url?: string;
        error?: string;
        discrepancies?: { product_id: number; reason: string; variant?: string }[];
      };
      if (res.status === 409) {
        const message = explain(data.discrepancies ?? [], lines) || data.error || "El pedido cambió.";
        setError(message);
        push(message, "error");
        return;
      }
      if (!res.ok || !data.url) {
        const message = data.error || "No se pudo armar el pedido.";
        setError(message);
        push(message, "error");
        return;
      }
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch {
      const message = "No se pudo armar el pedido.";
      setError(message);
      push(message, "error");
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  return (
    <div id="pedido" className="mx-auto max-w-6xl px-4 py-8">
      <BackLink />
      <h1 className="mt-6 text-2xl font-medium tracking-tight">Pedido</h1>
      <div className="mt-8 space-y-8 border-t border-line">
        {groups.map((group) => {
          const shared = group.lines.length > 1;
          const sample = group.lines[0];
          const groupHint = shared
            ? nextTierHint({
                qty: group.qty,
                price: sample.price,
                price_6: sample.price_6,
                price_12: sample.price_12,
              })
            : null;
          return (
            <section key={group.key} className="border-b border-line pb-6">
              {shared ? (
                <div className="pt-5">
                  <p className="font-medium">{lineLabel({ name: sample.name, code: group.code })}</p>
                  {group.qty < group.min ? (
                    <p className="mt-1 text-sm text-sold">
                      Llevas {group.qty} de {group.min}. Falta {group.min - group.qty} para el mínimo.
                    </p>
                  ) : null}
                  {groupHint ? (
                    <p className="mt-1 text-sm">
                      Agrega {groupHint.more} más para que te quede en {formatCOP(groupHint.price)}
                    </p>
                  ) : null}
                </div>
              ) : null}
              <ul>
                {group.lines.map((line) => {
                  const cartLine = line as CartLine;
                  return (
                    <LineRow
                      key={`${cartLine.id}-${cartLine.variant_id ?? 0}`}
                      line={cartLine}
                      groupQty={group.qty}
                      title={shared && cartLine.variant ? cartLine.variant : lineLabel(cartLine)}
                      href={variantPath(cartLine.slug, cartLine.variant)}
                      floor={1}
                      showMin={!shared && group.qty < group.min && (cartLine.min_qty ?? 1) > 1}
                      showHint={!shared}
                      onQty={setQty}
                      onRemove={remove}
                    />
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      <p className="mt-6 flex items-baseline justify-between text-lg">
        <span>Total</span>
        <span className="tabular-nums">{formatCOP(total)}</span>
      </p>

      <label className="mt-10 block" htmlFor="nombre">
        <span className="text-sm font-medium">Nombre</span>
        <input
          id="nombre"
          value={customerName}
          onChange={(event) => {
            setCustomerName(event.target.value);
            setError("");
          }}
          required
          className="mt-2 h-11 w-full border border-line px-3 text-base"
        />
      </label>

      <fieldset className="mt-10">
        <legend className="text-sm font-medium">Pago</legend>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label
            className={`flex min-h-11 items-center border px-3 py-2 text-sm leading-tight focus-within:outline-2 focus-within:outline-offset-3 ${activePayment === "cash" ? "border-ink" : "border-line"}`}
          >
            <input
              className="sr-only"
              type="radio"
              name="pago"
              value="cash"
              checked={activePayment === "cash"}
              onChange={() => {
                setPayment("cash");
                setError("");
              }}
            />
            Efectivo
          </label>
          <label
            className={`flex min-h-11 items-center border px-3 py-2 text-sm leading-tight focus-within:outline-2 focus-within:outline-offset-3 ${!transferOk ? "cursor-not-allowed opacity-50" : ""} ${activePayment === "transfer" ? "border-ink" : "border-line"}`}
          >
            <input
              className="sr-only"
              type="radio"
              name="pago"
              value="transfer"
              checked={activePayment === "transfer"}
              disabled={!transferOk}
              onChange={() => {
                setPayment("transfer");
                setError("");
              }}
            />
            Transferencia
          </label>
        </div>
        {!transferOk ? (
          <p className="mt-2 text-sm">La transferencia es para pedidos de más de $1.000.000.</p>
        ) : null}
      </fieldset>

      {activePayment === "transfer" ? (
        <fieldset className="mt-6 space-y-4">
          <legend className="text-sm font-medium">Facturación electrónica</legend>
          <label className="block" htmlFor="factura-nombre">
            <span className="text-sm">Nombre</span>
            <input
              id="factura-nombre"
              value={invoiceName}
              onChange={(event) => {
                setInvoiceName(event.target.value);
                setError("");
              }}
              required
              className="mt-2 h-11 w-full border border-line px-3 text-base"
            />
          </label>
          <label className="block" htmlFor="factura-cc">
            <span className="text-sm">Cc</span>
            <input
              id="factura-cc"
              value={invoiceCc}
              onChange={(event) => {
                setInvoiceCc(event.target.value);
                setError("");
              }}
              required
              className="mt-2 h-11 w-full border border-line px-3 text-base"
            />
          </label>
          <label className="block" htmlFor="factura-telefono">
            <span className="text-sm">Número de teléfono</span>
            <input
              id="factura-telefono"
              type="tel"
              value={invoicePhone}
              onChange={(event) => {
                setInvoicePhone(event.target.value);
                setError("");
              }}
              required
              className="mt-2 h-11 w-full border border-line px-3 text-base"
            />
          </label>
          <label className="block" htmlFor="factura-correo">
            <span className="text-sm">Correo</span>
            <input
              id="factura-correo"
              type="email"
              value={invoiceEmail}
              onChange={(event) => {
                setInvoiceEmail(event.target.value);
                setError("");
              }}
              required
              className="mt-2 h-11 w-full border border-line px-3 text-base"
            />
          </label>
          <label className="block" htmlFor="factura-direccion">
            <span className="text-sm">Dirección</span>
            <input
              id="factura-direccion"
              value={invoiceAddress}
              onChange={(event) => {
                setInvoiceAddress(event.target.value);
                setError("");
              }}
              required
              className="mt-2 h-11 w-full border border-line px-3 text-base"
            />
          </label>
          <label className="block" htmlFor="factura-ciudad">
            <span className="text-sm">Ciudad</span>
            <input
              id="factura-ciudad"
              value={invoiceCity}
              onChange={(event) => {
                setInvoiceCity(event.target.value);
                setError("");
              }}
              required
              className="mt-2 h-11 w-full border border-line px-3 text-base"
            />
          </label>
        </fieldset>
      ) : null}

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
        <div className="mt-6">
          <div className="max-w-prose">
            <p>{STORE.address}</p>
            <p className="mt-2 text-sm">{STORE.hours}</p>
          </div>
          <div id="cart-map-slot" className="mx-auto mt-6 aspect-video w-full max-w-3xl" />
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          <p className="text-sm font-bold">El costo del domicilio se cobra aparte.</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="block min-w-48 flex-1">
              <span className="text-sm">Ciudad</span>
              <select
                value="Valledupar"
                onChange={() => {}}
                className="store-select mt-2 h-11 w-full border border-line bg-paper px-3 text-base"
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
              <span className="tabular-nums">{Array.from(notes).length}/200</span>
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
        href="#pedido"
        aria-busy={sending}
        className="mt-8 flex h-12 items-center justify-center bg-ink text-sm text-paper"
        onClick={(event) => {
          event.preventDefault();
          if (sendingRef.current) return;
          if (unavailable) {
            const message = "Hay productos que ya no están disponibles.";
            setError(message);
            push(message, "error");
            return;
          }
          if (incompleteRefs) {
            const message = "Completa el mínimo de cada referencia antes de pedir.";
            setError(message);
            push(message, "error");
            return;
          }
          if (customerName.trim() === "") {
            const message = "Escribe tu nombre.";
            setError(message);
            push(message, "error");
            return;
          }
          if (invoiceIncomplete) {
            const message = "Completa los datos de facturación electrónica.";
            setError(message);
            push(message, "error");
            return;
          }
          if (deliveryIncomplete) {
            const message = "Completa la dirección, el barrio y el teléfono.";
            setError(message);
            push(message, "error");
            return;
          }
          void sendOrder();
        }}
      >
        Completar compra en WhatsApp
      </a>
    </div>
  );
}

function explain(
  discrepancies: { product_id: number; reason: string; variant?: string }[],
  lines: CartLine[],
) {
  return discrepancies
    .map((item) => {
      const line = lines.find(
        (row) => row.id === item.product_id && (item.variant ?? "") === (row.variant ?? ""),
      );
      const name = line ? lineLabel(line) : "Un producto";
      if (item.reason === "price") return `${name} cambió de precio.`;
      if (item.reason === "min") return `${name} no cumple el mínimo.`;
      if (item.reason === "variant") return `${name} ya no tiene esa variación.`;
      return `${name} ya no está disponible.`;
    })
    .join(" ");
}

function LineRow({
  line,
  groupQty,
  title,
  href,
  floor,
  showMin,
  showHint,
  onQty,
  onRemove,
}: {
  line: CartLine;
  groupQty: number;
  title: string;
  href: string;
  floor: number;
  showMin: boolean;
  showHint: boolean;
  onQty: (id: number, qty: number, variantId?: number) => void;
  onRemove: (id: number, variantId?: number) => void;
}) {
  const unit = unitPrice(line, groupQty);
  const discounted = unit < line.price;
  const soldOut = line.available === false;
  const hint = showHint && !soldOut ? nextTierHint({ ...line, qty: groupQty }) : null;
  const variantId = line.variant_id ?? 0;
  return (
    <li className="py-5">
      <div className="flex gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- the file is served by the API */}
        <img src={productPhoto(line.image)} alt={line.name} className="size-16 shrink-0 object-cover" />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-4">
            <Link href={href} className="font-medium hover:underline">
              {title}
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
            {hint ? (
              <span className="mt-1 block text-sm">
                Agrega {hint.more} más para que te quede en {formatCOP(hint.price)}
              </span>
            ) : null}
          </p>
          {soldOut ? <p className="mt-1 text-sm text-sold">Agotado</p> : null}
          {showMin ? (
            <p className="mt-1 text-sm text-sold">
              Llevas {groupQty} de {line.min_qty}. Falta {(line.min_qty ?? 1) - groupQty} para el mínimo.
            </p>
          ) : null}
          <div className="mt-4 flex items-center">
            <div className="flex items-center border border-line">
              <button
                type="button"
                className="h-11 w-11 text-lg"
                aria-label={`Quitar uno de ${line.name}`}
                disabled={line.qty <= floor}
                onClick={() => onQty(line.id, line.qty - 1, variantId)}
              >
                −
              </button>
              <span className="w-8 text-center text-sm tabular-nums">{line.qty}</span>
              <button
                type="button"
                className="h-11 w-11 text-lg"
                aria-label={`Sumar uno de ${line.name}`}
                onClick={() => onQty(line.id, line.qty + 1, variantId)}
              >
                +
              </button>
            </div>
            <button
              type="button"
              className="ml-auto h-11 px-3 text-sm"
              onClick={() => onRemove(line.id, variantId)}
            >
              Quitar
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}
