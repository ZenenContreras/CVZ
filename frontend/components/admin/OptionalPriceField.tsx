"use client";

import { useState } from "react";

export function OptionalPriceField({
  label,
  name,
  defaultValue,
}: {
  label: string;
  name: string;
  defaultValue?: number | null;
}) {
  const [digits, setDigits] = useState(
    defaultValue != null && defaultValue > 0
      ? String(defaultValue)
      : defaultValue === 0
        ? "0"
        : "",
  );
  const shown = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return (
    <label className="block">
      <span className="text-sm">{label}</span>
      <span className="mt-1 flex overflow-hidden rounded border border-stone-300">
        <span className="flex items-center border-r border-stone-300 px-3 text-base">$</span>
        <input
          inputMode="numeric"
          value={shown}
          onChange={(event) =>
            setDigits(event.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 12))
          }
          className="w-full px-3 py-2 text-base tabular-nums"
          aria-label={label}
          placeholder="Opcional"
        />
      </span>
      <input type="hidden" name={name} value={digits} />
    </label>
  );
}
