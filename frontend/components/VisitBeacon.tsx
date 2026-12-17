"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useOnAdminHost } from "@/components/cart/CartProvider";
import { visitorID } from "@/lib/visitor";

export function VisitBeacon() {
  const path = usePathname() ?? "";
  const onAdminHost = useOnAdminHost();
  useEffect(() => {
    if (onAdminHost || path.startsWith("/admin")) return;
    const visitor = visitorID();
    if (!visitor) return;
    fetch("/api/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visitor }),
    }).catch(() => {});
  }, [onAdminHost, path]);
  return null;
}
