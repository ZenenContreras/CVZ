export function Hero() {
  return (
    <section className="bg-ink text-paper">
      <div className="mx-auto flex min-h-[26rem] max-w-6xl flex-col justify-end px-4 pt-16 pb-12 sm:min-h-[34rem] sm:pt-24 sm:pb-16">
        <Seal />
        <h1 className="mt-8 max-w-[14ch] text-5xl font-medium tracking-tight text-balance sm:text-7xl">
          Cacharrería y Variedades Zuluaga
        </h1>
        <p className="mt-6 max-w-md text-lg leading-7">
          Vendemos al por mayor para surtir tu almacén o arrancar el tuyo. Hogar, belleza y
          variedades. Galería, Valledupar.
        </p>
        <a
          href="#categorias"
          className="mt-8 inline-flex h-12 w-fit items-center bg-paper px-6 text-sm font-medium text-ink"
        >
          Ver categorías
        </a>
      </div>
    </section>
  );
}

function Seal() {
  return (
    <svg viewBox="0 0 64 64" className="size-16" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="none" stroke="currentColor" strokeWidth="1.25" />
      <text
        x="32"
        y="34"
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize="14"
        fontWeight="600"
        fill="currentColor"
        letterSpacing="1"
      >
        CVZ
      </text>
    </svg>
  );
}
