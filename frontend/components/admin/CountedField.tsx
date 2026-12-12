"use client";

import { useState, type ChangeEvent } from "react";

export function CountedField({
  label,
  name,
  max,
  defaultValue = "",
  required = false,
  rows,
}: {
  label: string;
  name: string;
  max: number;
  defaultValue?: string;
  required?: boolean;
  rows?: number;
}) {
  const [value, setValue] = useState(defaultValue);
  const count = Array.from(value).length;
  const shared = {
    name,
    required,
    maxLength: max,
    value,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValue(event.target.value),
    className: "mt-1 w-full rounded border border-stone-300 px-3 py-2 text-base",
  };
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <span>{label}</span>
        <span className="tabular-nums">
          {count}/{max}
        </span>
      </span>
      {rows ? <textarea {...shared} rows={rows} /> : <input {...shared} />}
    </label>
  );
}
