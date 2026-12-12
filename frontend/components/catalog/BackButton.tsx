"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

const BACK = "cvz-back";

export function BackButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1.5 text-sm underline underline-offset-4"
      onClick={() => {
        const saved = sessionStorage.getItem(BACK);
        if (saved && saved.startsWith("/")) {
          router.push(saved);
          return;
        }
        router.push("/");
      }}
    >
      <BackArrow />
      Volver
    </button>
  );
}

export function BackLink({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1.5 text-sm underline underline-offset-4">
      <BackArrow />
      Volver
    </Link>
  );
}

function BackArrow() {
  return (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M10 3 5 8l5 5" />
    </svg>
  );
}

export function rememberCatalog(path: string) {
  if (path === "/" || path.startsWith("/c/")) sessionStorage.setItem(BACK, path);
}
