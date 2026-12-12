"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { formatCOP, orderTotal } from "@/lib/order";

export type CartLine = {
  id: number;
  slug: string;
  name: string;
  price: number;
  qty: number;
  min_qty?: number;
  price_6?: number | null;
  price_12?: number | null;
};

type Addable = {
  id: number;
  slug: string;
  name: string;
  price: number;
  min_qty?: number;
  price_6?: number | null;
  price_12?: number | null;
};

type Cart = {
  lines: CartLine[];
  ready: boolean;
  count: number;
  total: number;
  add: (product: Addable, qty?: number) => void;
  setQty: (id: number, qty: number) => void;
  remove: (id: number) => void;
};

const KEY = "cvz-cart";
const EVENT = "cvz-cart";

let memory = "[]";
let booted = false;

const CartContext = createContext<Cart | null>(null);

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("useCart fuera del proveedor");
  return cart;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const ready = useSyncExternalStore(subscribe, getBooted, getServerBooted);
  const lines = parse(raw);

  useEffect(() => {
    memory = readStorage();
    booted = true;
    window.dispatchEvent(new Event(EVENT));
  }, []);

  const cart: Cart = {
    lines,
    ready,
    count: lines.reduce((sum, line) => sum + line.qty, 0),
    total: orderTotal(lines),
    add(product, qty) {
      const min = product.min_qty && product.min_qty > 0 ? product.min_qty : 1;
      const amount = Number.isInteger(qty) && qty !== undefined && qty > 0 ? qty : min;
      const prev = parse(readStorage());
      const index = prev.findIndex((line) => line.id === product.id);
      if (index === -1) {
        write([
          ...prev,
          {
            id: product.id,
            slug: product.slug,
            name: product.name,
            price: product.price,
            qty: Math.max(amount, min),
            min_qty: min,
            price_6: product.price_6 ?? null,
            price_12: product.price_12 ?? null,
          },
        ]);
        return;
      }
      const next = prev.slice();
      const current = next[index];
      next[index] = {
        ...current,
        qty: current.qty + amount,
        min_qty: min,
        price_6: product.price_6 ?? null,
        price_12: product.price_12 ?? null,
        price: product.price,
      };
      write(next);
    },
    setQty(id, qty) {
      if (!Number.isInteger(qty) || qty < 1) return;
      write(
        parse(readStorage()).map((line) => {
          if (line.id !== id) return line;
          const min = line.min_qty && line.min_qty > 0 ? line.min_qty : 1;
          if (qty < min) return line;
          return { ...line, qty };
        }),
      );
    },
    remove(id) {
      write(parse(readStorage()).filter((line) => line.id !== id));
    },
  };

  return <CartContext.Provider value={cart}>{children}</CartContext.Provider>;
}

export function ShopFrame({ children }: { children: ReactNode }) {
  const path = usePathname() ?? "";
  const { count } = useCart();
  const [shown, setShown] = useState(false);
  // The server HTML has no bar. Showing localStorage on the first client render breaks hydration.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShown(true);
  }, []);
  const bar =
    shown &&
    count > 0 &&
    !path.startsWith("/admin") &&
    !path.startsWith("/pedido") &&
    !path.startsWith("/p/");
  return (
    <>
      <div className={bar ? "pb-16" : undefined}>{children}</div>
      {bar ? <OrderBar /> : null}
    </>
  );
}

function OrderBar() {
  const { count, total } = useCart();
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)]">
      <Link
        href="/pedido"
        className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 text-sm"
      >
        <span>{count === 1 ? "1 unidad" : `${count} unidades`}</span>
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
