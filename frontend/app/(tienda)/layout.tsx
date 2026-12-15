import { Suspense, type ReactNode } from "react";
import { ShopNav } from "@/components/catalog/ShopNav";

function CategoryRailFallback() {
  return (
    <div className="border-b border-line bg-paper">
      <nav aria-label="Categorías">
        <ul className="scroll-rail mx-auto flex max-w-6xl gap-6 overflow-x-auto px-4">
          <li className="shrink-0">
            <span className="inline-block border-b-2 border-transparent py-3 text-sm">Todo</span>
          </li>
        </ul>
      </nav>
    </div>
  );
}

export default function TiendaLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={<CategoryRailFallback />}>
        <ShopNav />
      </Suspense>
      {children}
    </>
  );
}
