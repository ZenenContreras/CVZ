"use client";

import { usePathname } from "next/navigation";
import { CatalogSearch } from "@/components/catalog/CatalogSearch";

export function ShopSearch() {
  const path = usePathname() || "/";
  if (path.startsWith("/admin")) return null;
  return <CatalogSearch />;
}
