import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { CartLink } from "@/components/cart/CartProvider";
import { adminEntry } from "@/lib/admin-path";

export async function Header() {
  const admin = adminEntry((await headers()).get("host") ?? "");
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Link href="/" className="flex min-w-0 flex-1 items-center gap-3">
          <Image
            src="/logo.webp"
            alt="C.V.Z. S.A.S."
            width={56}
            height={56}
            className="size-14 shrink-0"
            priority
          />
          <span className="truncate font-brand text-base font-bold tracking-tight sm:text-lg">
            C.V.Z.
          </span>
        </Link>
        <Link href={admin} className="shrink-0 text-sm">
          Admin
        </Link>
        <CartLink />
      </div>
    </header>
  );
}
