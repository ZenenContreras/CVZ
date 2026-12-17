"use client";

import { useRef } from "react";
import { useToast } from "@/components/Toast";
import { imageFileError } from "@/lib/image-file";

export function CategoryPhotoButton() {
  const file = useRef<HTMLInputElement>(null);
  const { push } = useToast();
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
          const picked = event.target.files?.[0];
          if (!picked) return;
          const tooBig = imageFileError(picked);
          if (tooBig) {
            push(tooBig, "error");
            event.target.value = "";
            return;
          }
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
