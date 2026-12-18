"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

const ADDRESS = "Cacharreria y Variedades Zuluaga, Cra. 7 #18b-23, Valledupar, Cesar";
const SRC = `https://maps.google.com/maps?q=${encodeURIComponent(ADDRESS)}&t=&z=16&ie=UTF8&iwloc=&output=embed`;

type Box = { top: number; left: number; width: number; height: number };

export function PersistentGoogleMap() {
  const path = usePathname() ?? "";
  const frame = useRef<HTMLDivElement>(null);
  const seenPedido = useRef(false);
  const [box, setBox] = useState<Box | null>(null);
  const onPedido = path === "/pedido" || path.startsWith("/pedido/");
  if (onPedido) seenPedido.current = true;

  useEffect(() => {
    if (!onPedido) {
      setBox(null);
      return;
    }

    let slot: HTMLElement | null = null;
    let pedido: HTMLElement | null = null;
    let ro: ResizeObserver | null = null;

    const measure = () => {
      slot = document.getElementById("cart-map-slot");
      if (!slot) {
        setBox(null);
        return;
      }
      const rect = slot.getBoundingClientRect();
      setBox({
        top: rect.top + window.scrollY,
        left: rect.left + window.scrollX,
        width: rect.width,
        height: rect.height,
      });
    };

    const watch = () => {
      measure();
      if (!slot) return;
      ro?.disconnect();
      ro = new ResizeObserver(measure);
      ro.observe(slot);
      pedido = document.getElementById("pedido");
      if (pedido) ro.observe(pedido);
    };

    watch();
    const tick = window.setInterval(() => {
      const next = document.getElementById("cart-map-slot");
      if (next !== slot) watch();
    }, 250);

    window.addEventListener("resize", measure);
    return () => {
      window.clearInterval(tick);
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [onPedido]);

  const visible = onPedido && box !== null && box.width > 0 && box.height > 0;

  if (!seenPedido.current) return null;

  return (
    <div
      ref={frame}
      className={`absolute z-20 overflow-hidden ${visible ? "" : "invisible pointer-events-none"}`}
      style={
        visible && box
          ? { top: box.top, left: box.left, width: box.width, height: box.height }
          : { top: 0, left: 0, width: 1, height: 1 }
      }
      aria-hidden={!visible}
    >
      <iframe
        src={SRC}
        title={ADDRESS}
        className="h-full w-full border-0"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
    </div>
  );
}
