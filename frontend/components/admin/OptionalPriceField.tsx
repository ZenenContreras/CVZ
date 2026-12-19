"use client";

import { useLayoutEffect, useRef, useState } from "react";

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
  const input = useRef<HTMLInputElement>(null);
  const caretDigits = useRef<number | null>(null);
  const shown = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

  useLayoutEffect(() => {
    const n = caretDigits.current;
    if (n == null || !input.current) return;
    const pos = caretFromDigits(shown, n);
    input.current.setSelectionRange(pos, pos);
    caretDigits.current = null;
  }, [shown]);

  return (
    <label className="block">
      <span className="text-sm">{label}</span>
      <span className="mt-1 flex overflow-hidden rounded border border-stone-300">
        <span className="flex items-center border-r border-stone-300 px-3 text-base">$</span>
        <input
          ref={input}
          inputMode="numeric"
          value={shown}
          onChange={(event) => {
            const raw = event.target.value;
            const start = event.target.selectionStart ?? raw.length;
            caretDigits.current = raw.slice(0, start).replace(/\D/g, "").length;
            setDigits(raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 12));
          }}
          className="w-full px-3 py-2 text-base tabular-nums"
          aria-label={label}
          placeholder="Opcional"
        />
      </span>
      <input type="hidden" name={name} value={digits} />
    </label>
  );
}

function caretFromDigits(shown: string, digitCount: number) {
  if (digitCount <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < shown.length; i++) {
    if (shown[i] !== ".") {
      seen++;
      if (seen === digitCount) return i + 1;
    }
  }
  return shown.length;
}
