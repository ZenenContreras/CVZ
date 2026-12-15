"use client";

import { useEffect, useRef, useState } from "react";

export function SubmitWhenDirty({
  label,
  nameBaseline = "",
  select,
  className = "h-10 shrink-0 rounded bg-stone-900 px-4 text-sm text-white disabled:opacity-60",
}: {
  label: string;
  nameBaseline?: string;
  select?: { name: string; baseline: string };
  className?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [ok, setOk] = useState(false);
  const selectName = select?.name;
  const selectBaseline = select?.baseline ?? "";

  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const check = () => {
      const data = new FormData(form);
      const name = String(data.get("name") ?? "").trim();
      if (name === "") {
        setOk(false);
        return;
      }
      if (selectName) {
        const value = String(data.get(selectName) ?? "");
        if (value === "") {
          setOk(false);
          return;
        }
        setOk(name !== nameBaseline.trim() || value !== selectBaseline);
        return;
      }
      setOk(name !== nameBaseline.trim());
    };
    form.addEventListener("input", check);
    form.addEventListener("change", check);
    check();
    return () => {
      form.removeEventListener("input", check);
      form.removeEventListener("change", check);
    };
  }, [nameBaseline, selectName, selectBaseline]);

  return (
    <button ref={ref} type="submit" disabled={!ok} className={className}>
      {label}
    </button>
  );
}
