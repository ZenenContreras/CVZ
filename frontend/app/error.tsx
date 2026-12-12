"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16">
      <h1 className="text-2xl font-medium tracking-tight">No se pudo cargar esta página</h1>
      <p className="mt-4 max-w-prose text-sm">Revisa la conexión e inténtalo otra vez.</p>
      <button type="button" className="mt-6 h-11 border border-ink px-4 text-sm" onClick={() => reset()}>
        Reintentar
      </button>
    </div>
  );
}
