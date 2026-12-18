import Image from "next/image";
import Link from "next/link";
import { CartLink } from "@/components/cart/CartProvider";

export function Header({ storeHomeHref = "/" }: { storeHomeHref?: string }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Link href={storeHomeHref} className="flex min-w-0 flex-1 items-center gap-2">
          <Image
            src="/logo.webp"
            alt="C.V.Z. S.A.S."
            width={40}
            height={40}
            className="size-10 shrink-0"
            priority
          />
          <span className="truncate font-brand text-base font-bold tracking-tight text-md">
            C.V.Z.
          </span>
        </Link>
        <CartLink />
      </div>
    </header>
  );
}
