import Link from "next/link";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
        <Link href="/" className="flex min-w-0 flex-1 items-center gap-3">
          <Seal />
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

function Seal() {
  return (
    <svg viewBox="0 0 40 40" className="size-10 shrink-0" aria-hidden="true">
      <circle cx="20" cy="20" r="18.25" fill="#fff" stroke="currentColor" strokeWidth="1.25" />
      <text
        x="20"
        y="21"
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize="9"
        fontWeight="600"
        fontFamily="inherit"
        letterSpacing="0.4"
      >
        CVZ
      </text>
    </svg>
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
