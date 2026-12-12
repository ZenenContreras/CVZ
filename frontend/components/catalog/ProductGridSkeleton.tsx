export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <ul
      className="grid grid-cols-2 gap-x-3 gap-y-10 px-4 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6"
      aria-busy="true"
    >
      <li className="sr-only">Cargando productos</li>
      {Array.from({ length: count }, (_, index) => (
        <li key={index} className="min-w-0" aria-hidden="true">
          <div className="aspect-square w-full bg-line" />
          <div className="mt-4 h-4 w-1/3 bg-line" />
          <div className="mt-3 h-5 w-4/5 bg-line" />
          <div className="mt-3 h-5 w-1/2 bg-line" />
          <div className="mt-6 h-11 w-full bg-line" />
        </li>
      ))}
    </ul>
  );
}
