"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { storeHost } from "@/lib/admin-path";
import { formatCOP, orderTotal } from "@/lib/order";
import { visitorID } from "@/lib/visitor";

export type CartLine = {
  id: number;
  slug: string;
  name: string;
  price: number;
  qty: number;
  min_qty?: number;
  price_6?: number | null;
  price_12?: number | null;
  image?: string;
  code?: string;
  variant?: string;
  variant_id?: number;
  available?: boolean;
};

type Addable = {
  id: number;
  slug: string;
  name: string;
  price: number;
  min_qty?: number;
  price_6?: number | null;
  price_12?: number | null;
  image?: string;
  code?: string;
  variant?: string;
  variant_id?: number;
  mix?: boolean;
};

type Cart = {
  lines: CartLine[];
  ready: boolean;
  count: number;
  total: number;
  add: (product: Addable, qty?: number) => void;
  setQty: (id: number, qty: number, variantId?: number) => void;
  remove: (id: number, variantId?: number) => void;
  replace: (lines: CartLine[]) => void;
};

const KEY = "cvz-cart";
const EVENT = "cvz-cart";

let memory = "[]";
let booted = false;

const CartContext = createContext<Cart | null>(null);
const AdminHostContext = createContext(false);

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("useCart fuera del proveedor");
  return cart;
}

export function useOnAdminHost() {
  return useContext(AdminHostContext);
}

export function readCartLines() {
  return parse(readStorage());
}

export function CartProvider({ onAdminHost = false, children }: { onAdminHost?: boolean; children: ReactNode }) {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const ready = useSyncExternalStore(subscribe, getBooted, getServerBooted);
  const lines = parse(raw);

  useEffect(() => {
    if (!ready || onAdminHost || window.location.pathname.startsWith("/admin")) return;
    const handle = window.setTimeout(() => {
      if (onAdminHost || window.location.pathname.startsWith("/admin")) return;
      const visitor = visitorID();
      const current = parse(raw);
      if (!visitor) return;
      const items = current.reduce((sum, line) => sum + line.qty, 0);
      fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitor, items, total: orderTotal(current) }),
      }).catch(() => {});
    }, 800);
    return () => window.clearTimeout(handle);
  }, [onAdminHost, ready, raw]);

  useEffect(() => {
    memory = readStorage();
    booted = true;
    window.dispatchEvent(new Event(EVENT));
  }, []);

  const cart: Cart = {
    lines,
    ready,
    count: lines.length,
    total: orderTotal(lines),
    add(product, qty) {
      const min = product.min_qty && product.min_qty > 0 ? product.min_qty : 1;
      const amount = Number.isInteger(qty) && qty !== undefined && qty > 0 ? qty : min;
      const variantId = product.variant_id ?? 0;
      const prev = parse(readStorage());
      const index = prev.findIndex(
        (line) => line.id === product.id && (line.variant_id ?? 0) === variantId,
      );
      const extras = {
        min_qty: min,
        price_6: product.price_6 ?? null,
        price_12: product.price_12 ?? null,
        image: product.image ?? "",
        code: product.code ?? "",
        variant: product.variant ?? "",
        variant_id: variantId || undefined,
        price: product.price,
      };
      if (index === -1) {
        write([
          ...prev,
          {
            id: product.id,
            slug: product.slug,
            name: product.name,
            qty: Math.max(amount, product.mix ? 1 : min),
            ...extras,
          },
        ]);
        return;
      }
      const next = prev.slice();
      const current = next[index];
      next[index] = {
        ...current,
        ...extras,
        qty: current.qty + amount,
      };
      write(next);
    },
    setQty(id, qty, variantId = 0) {
      // Min is enforced at WhatsApp, not here: mixed variations can start from 1.
      if (!Number.isInteger(qty) || qty < 1) return;
      const prev = parse(readStorage());
      write(
        prev.map((line) => {
          if (line.id !== id || (line.variant_id ?? 0) !== variantId) return line;
          return { ...line, qty };
        }),
      );
    },
    remove(id, variantId = 0) {
      write(
        parse(readStorage()).filter(
          (line) => !(line.id === id && (line.variant_id ?? 0) === variantId),
        ),
      );
    },
    replace(next) {
      write(next);
    },
  };

  return (
    <AdminHostContext.Provider value={onAdminHost}>
      <CartContext.Provider value={cart}>{children}</CartContext.Provider>
    </AdminHostContext.Provider>
  );
}

export function ShopFrame({ children }: { children: ReactNode }) {
  const path = usePathname() ?? "";
  const onAdminHost = useOnAdminHost();
  const { count } = useCart();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShown(true);
  }, []);
  useEffect(() => {
    if (!path.startsWith("/p/")) return;
    const id = requestAnimationFrame(() => window.scrollTo(0, 0));
    return () => cancelAnimationFrame(id);
  }, [path]);
  const bar = shown && count > 0 && !onAdminHost && !path.startsWith("/admin") && !path.startsWith("/pedido");
  return (
    <>
      <div className={bar ? "pb-16" : undefined}>{children}</div>
      {bar ? <OrderBar /> : null}
    </>
  );
}

export function CartLink() {
  const { count } = useCart();
  const onAdminHost = useOnAdminHost();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShown(true);
  }, []);
  const n = shown ? count : 0;
  return (
    <Link
      href={onAdminHost ? `https://${storeHost}/pedido` : "/pedido"}
      className="relative shrink-0"
      aria-label={n === 0 ? "Pedido" : n === 1 ? "Pedido, 1 producto" : `Pedido, ${n} productos`}
    >
      <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
        <path d="M3.5 5.5h1.8l1.4 9.2h10.4l1.6-6.8H7.2" />
        <circle cx="9.2" cy="18.2" r="1.2" />
        <circle cx="16.2" cy="18.2" r="1.2" />
      </svg>
      {n > 0 ? (
        <span className="absolute -top-1.5 -right-2 flex h-4 min-w-4 items-center justify-center bg-ink px-1 text-[10px] leading-none text-paper tabular-nums">
          {n}
        </span>
      ) : null}
    </Link>
  );
}

function OrderBar() {
  const { count, total } = useCart();
  const onAdminHost = useOnAdminHost();
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)]">
      <Link
        href={onAdminHost ? `https://${storeHost}/pedido` : "/pedido"}
        className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 text-sm"
      >
        <span>{count === 1 ? "1 producto" : `${count} productos`}</span>
        <span className="tabular-nums">{formatCOP(total)}</span>
        <span className="font-medium">Ver pedido</span>
      </Link>
    </div>
  );
}

function subscribe(onStoreChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY && event.key !== null) return;
    memory = readStorage();
    onStoreChange();
  };
  window.addEventListener(EVENT, onStoreChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onStoreChange);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot() {
  return memory;
}

function getServerSnapshot() {
  return "[]";
}

function getBooted() {
  return booted;
}

function getServerBooted() {
  return false;
}

function readStorage() {
  try {
    return localStorage.getItem(KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function write(lines: CartLine[]) {
  const next = JSON.stringify(lines);
  localStorage.setItem(KEY, next);
  memory = next;
  booted = true;
  window.dispatchEvent(new Event(EVENT));
}

function parse(raw: string): CartLine[] {
  try {
    const data = JSON.parse(raw) as unknown;
    if (!Array.isArray(data)) return [];
    return data.filter(isLine);
  } catch {
    return [];
  }
}

function isLine(value: unknown): value is CartLine {
  if (!value || typeof value !== "object") return false;
  const line = value as CartLine;
  return (
    Number.isInteger(line.id) &&
    typeof line.slug === "string" &&
    line.slug !== "" &&
    typeof line.name === "string" &&
    Number.isInteger(line.price) &&
    line.price >= 0 &&
    Number.isInteger(line.qty) &&
    line.qty > 0
  );
}
