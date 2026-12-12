"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function PriceFilter({
  path,
  minBound,
  maxBound,
  minPrice,
  maxPrice,
  query,
}: {
  path: string;
  minBound: number;
  maxBound: number;
  minPrice?: number;
  maxPrice?: number;
  query?: Record<string, string | undefined>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [low, setLow] = useState(minPrice ?? minBound);
  const [high, setHigh] = useState(maxPrice ?? maxBound);

  useEffect(() => {
    setLow(minPrice ?? minBound);
    setHigh(maxPrice ?? maxBound);
  }, [minBound, maxBound, minPrice, maxPrice]);

  if (minBound >= maxBound) return null;

  function apply(nextLow: number, nextHigh: number) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value) params.set(key, value);
    }
    params.delete("page");
    if (nextLow > minBound) params.set("min_price", String(nextLow));
    else params.delete("min_price");
    if (nextHigh < maxBound) params.set("max_price", String(nextHigh));
    else params.delete("max_price");
    const search = params.toString();
    router.push(search ? `${path}?${search}` : path);
  }

  const active = minPrice !== undefined || maxPrice !== undefined;

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        className={`h-11 border px-4 text-sm ${active || open ? "border-ink" : "border-line"}`}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        Precio
      </button>
      {open ? (
        <div className="absolute right-0 z-20 mt-2 w-72 border border-line bg-paper p-4 shadow-sm">
          <label className="block text-sm">
            Mínimo
            <input
              type="range"
              min={minBound}
              max={maxBound}
              value={low}
              onChange={(event) => {
                const next = Number(event.target.value);
                setLow(Math.min(next, high));
              }}
              onMouseUp={() => apply(low, high)}
              onTouchEnd={() => apply(low, high)}
              className="mt-2 w-full"
            />
            <span className="mt-1 block tabular-nums">{low.toLocaleString("es-CO")}</span>
          </label>
          <label className="mt-4 block text-sm">
            Máximo
            <input
              type="range"
              min={minBound}
              max={maxBound}
              value={high}
              onChange={(event) => {
                const next = Number(event.target.value);
                setHigh(Math.max(next, low));
              }}
              onMouseUp={() => apply(low, high)}
              onTouchEnd={() => apply(low, high)}
              className="mt-2 w-full"
            />
            <span className="mt-1 block tabular-nums">{high.toLocaleString("es-CO")}</span>
          </label>
        </div>
      ) : null}
    </div>
  );
}
