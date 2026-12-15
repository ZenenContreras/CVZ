"use client";

import { useRef } from "react";

export function CategoryPhotoButton() {
  const file = useRef<HTMLInputElement>(null);
  return (
    <div>
      <span className="text-sm">Imagen</span>
      <input
        ref={file}
        name="image"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(event) => {
          if (!event.target.files?.[0]) return;
          event.target.form?.requestSubmit();
        }}
      />
      <button
        type="button"
        className="mt-1 block h-10 rounded border border-stone-300 px-3 text-sm"
        onClick={() => file.current?.click()}
      >
        Subir foto
      </button>
    </div>
  );
}
