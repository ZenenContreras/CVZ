"use client";

import { useRouter } from "next/navigation";

const BACK = "cvz-back";

export function BackButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="text-sm underline underline-offset-4"
      onClick={() => {
        const saved = sessionStorage.getItem(BACK);
        if (saved && saved.startsWith("/")) {
          router.push(saved);
          return;
        }
        router.push("/");
      }}
    >
      Volver
    </button>
  );
}

export function rememberCatalog(path: string) {
  if (path === "/" || path.startsWith("/c/")) sessionStorage.setItem(BACK, path);
}
