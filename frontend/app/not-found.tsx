import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16">
      <h1 className="text-2xl font-medium tracking-tight">No encontrado</h1>
      <p className="mt-4 text-sm">Esa página no está en el catálogo.</p>
      <Link href="/" className="mt-6 inline-block text-sm underline underline-offset-4">
        Volver al catálogo
      </Link>
    </div>
  );
}
