import type { ReactNode } from "react";
import { ShopNav } from "@/components/catalog/ShopNav";

export default function TiendaLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <ShopNav />
      {children}
    </>
  );
}
