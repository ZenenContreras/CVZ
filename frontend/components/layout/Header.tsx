import Image from "next/image";
import Link from "next/link";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
        <Link href="/" className="flex min-w-0 flex-1 items-center gap-3">
          <Image
            src="/logo.webp"
            alt="C.V.Z. S.A.S."
            width={40}
            height={40}
            className="size-10 shrink-0"
            priority
          />
          <span className="truncate text-sm font-medium tracking-tight">
            <span className="sm:hidden">C.V.Z.</span>
            <span className="hidden sm:inline">Cacharrería y Variedades Zuluaga</span>
          </span>
        </Link>
        <Link href="/admin" className="shrink-0 text-sm">
          Admin
        </Link>
        <Link href="/pedido" className="shrink-0" aria-label="Pedido">
          <CartIcon />
        </Link>
      </div>
    </header>
  );
}

function CartIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
      <path d="M3.5 5.5h1.8l1.4 9.2h10.4l1.6-6.8H7.2" />
      <circle cx="9.2" cy="18.2" r="1.2" />
      <circle cx="16.2" cy="18.2" r="1.2" />
    </svg>
  );
}
