import { Suspense, type ReactNode } from "react";
import { ShopNav } from "@/components/catalog/ShopNav";

export default function TiendaLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={<div className="h-12 border-b border-line bg-paper" />}>
        <ShopNav />
      </Suspense>
      {children}
    </>
  );
}
