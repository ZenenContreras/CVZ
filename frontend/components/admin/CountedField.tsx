"use client";

import { useLayoutEffect, useRef, useState, type ChangeEvent, type Ref } from "react";

export function CountedField({
  label,
  name,
  max,
  defaultValue = "",
  required = false,
  rows,
  upper = false,
}: {
  label: string;
  name: string;
  max: number;
  defaultValue?: string;
  required?: boolean;
  rows?: number;
  upper?: boolean;
}) {
  const [value, setValue] = useState(() => (upper ? defaultValue.toLocaleUpperCase("es-CO") : defaultValue));
  const field = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const caret = useRef<{ start: number; end: number } | null>(null);
  const count = Array.from(value).length;

  useLayoutEffect(() => {
    const pos = caret.current;
    if (!pos || !field.current) return;
    field.current.setSelectionRange(pos.start, pos.end);
    caret.current = null;
  }, [value]);

  const shared = {
    name,
    required,
    maxLength: max,
    value,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      caret.current = {
        start: event.target.selectionStart ?? 0,
        end: event.target.selectionEnd ?? 0,
      };
      setValue(upper ? event.target.value.toLocaleUpperCase("es-CO") : event.target.value);
    },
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
      {rows ? (
        <textarea {...shared} ref={field as Ref<HTMLTextAreaElement>} rows={rows} />
      ) : (
        <input {...shared} ref={field as Ref<HTMLInputElement>} />
      )}
    </label>
  );
}
