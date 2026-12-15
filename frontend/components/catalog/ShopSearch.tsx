"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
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
  if (path.startsWith("/admin")) return null;
  return <CatalogSearch />;
}
