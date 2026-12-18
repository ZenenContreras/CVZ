export function Hero() {
  return (
    <section>
      <h1 className="sr-only">Cacharrería y Variedades Zuluaga</h1>
      <a href="#categorias" className="block">
        {/* eslint-disable-next-line @next/next/no-img-element -- static public asset */}
        <img
          src="/hero.jpg"
          alt="Cacharrería y Variedades Zuluaga"
          fetchPriority="high"
          loading="eager"
          className="h-[26rem] w-full object-cover object-center sm:h-[34rem]"
        />
      </a>
    </section>
  );
}
