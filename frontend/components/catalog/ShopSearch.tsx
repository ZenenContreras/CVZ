"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { useOnAdminHost } from "@/components/cart/CartProvider";
import { CatalogSearch } from "@/components/catalog/CatalogSearch";

export function ShopSearch() {
  return (
    <Suspense fallback={<CatalogSearch />}>
      <ShopSearchGate />
    </Suspense>
  );
}

function ShopSearchGate() {
  const path = usePathname() || "/";
  const onAdminHost = useOnAdminHost();
  if (onAdminHost || path.startsWith("/admin")) return null;
  return <CatalogSearch />;
}
