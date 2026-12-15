"use client";

import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { DirtySubmit } from "@/components/admin/UnsavedGuard";
import { createVariant, deleteVariant, updateVariant } from "@/lib/admin";
import { useToast } from "@/components/Toast";
import type { FormState } from "@/lib/form-state";
import type { ProductVariant } from "@/lib/api";

export function VariantManager({
  productID,
  variants,
}: {
  productID: number;
  variants: ProductVariant[];
}) {
  const { push } = useToast();
  const [createState, createAction, creating] = useActionState(createVariant, { error: "" } as FormState);
  const [updateState, updateAction, updating] = useActionState(updateVariant, { error: "" } as FormState);
  const [deleteState, deleteAction, deleting] = useActionState(deleteVariant, { error: "" } as FormState);
  const seenCreate = useRef(createState);
  const seenUpdate = useRef(updateState);
  const seenDelete = useRef(deleteState);
  const [preview, setPreview] = useState("");
  const [createKey, setCreateKey] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastUpdateForm = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    if (seenCreate.current === createState) return;
    seenCreate.current = createState;
    if (createState.error) push(createState.error, "error");
    if (createState.notice) {
      push(createState.notice);
      if (createState.ok) {
        setCreateKey((n) => n + 1);
        setPreview("");
      }
    }
  }, [createState, push]);

  useEffect(() => {
    if (seenUpdate.current === updateState) return;
    seenUpdate.current = updateState;
    if (updateState.error) push(updateState.error, "error");
    if (updateState.notice) {
      push(updateState.notice);
      lastUpdateForm.current?.dispatchEvent(new Event("cvz-saved", { bubbles: true }));
    }
  }, [updateState, push]);

  useEffect(() => {
    if (seenDelete.current === deleteState) return;
    seenDelete.current = deleteState;
    if (deleteState.error) push(deleteState.error, "error");
    if (deleteState.notice) push(deleteState.notice);
  }, [deleteState, push]);

  function rememberUpdate(event: FormEvent<HTMLFormElement>) {
    lastUpdateForm.current = event.currentTarget;
  }

  return (
    <div className="mt-10 flex max-w-xl flex-col gap-4 border-t border-stone-200 pt-8 lg:max-w-none">
      <div>
        <h2 className="text-lg font-semibold">Variaciones</h2>
        <p className="mt-1 text-sm text-stone-600">
          Mismo producto, otra opción (color, talla, etc.). El precio y el mínimo son los del producto.
        </p>
      </div>
      <form
        key={createKey}
        action={createAction}
        className="max-lg:order-2 space-y-4 rounded border border-stone-200 bg-white p-4"
      >
        <input type="hidden" name="product_id" value={productID} />
        <label className="block">
          <span className="text-sm">Variación</span>
          <input
            name="name"
            maxLength={40}
            required
            className="mt-1 w-full rounded border border-stone-300 px-3 py-2"
            placeholder="Rojo"
          />
        </label>
        <div className="space-y-2">
          <span className="text-sm">Foto</span>
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview
            <img src={preview} alt="" className="size-24 object-cover" />
          ) : null}
          <input
            ref={fileRef}
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              setPreview(URL.createObjectURL(file));
            }}
          />
          <div>
            <button
              type="button"
              className="rounded border border-stone-300 px-4 py-2 text-sm"
              onClick={() => fileRef.current?.click()}
            >
              {preview ? "Cambiar imagen" : "Agregar imagen"}
            </button>
          </div>
        </div>
        {createState.error ? (
          <p role="alert" className="text-sm text-red-800">
            {createState.error}
          </p>
        ) : null}
        <DirtySubmit
          label="Agregar variación"
          pending={creating}
          className="rounded bg-stone-900 px-4 py-2 text-sm text-white disabled:opacity-60"
        />
      </form>
      <div className="max-lg:order-1 space-y-4">
        {variants.length === 0 ? (
          <p className="text-sm text-stone-600">Todavía no hay variaciones.</p>
        ) : (
          <ul className="space-y-3">
            {variants.map((variant) => (
              <li key={variant.id} className="rounded border border-stone-200 bg-white p-3">
                <div className="flex flex-wrap items-start gap-3">
                  {variant.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- the file is served by the API
                    <img src={variant.image} alt="" className="size-12 shrink-0 object-cover" />
                  ) : (
                    <span className="flex size-12 shrink-0 items-center justify-center bg-stone-100 text-xs text-stone-500">
                      Sin foto
                    </span>
                  )}
                  <form
                    action={updateAction}
                    onSubmit={rememberUpdate}
                    className="flex min-w-0 flex-1 flex-wrap items-end gap-3"
                  >
                    <input type="hidden" name="product_id" value={productID} />
                    <input type="hidden" name="variant_id" value={variant.id} />
                    <label className="block min-w-[10rem] flex-1">
                      <span className="text-sm">Nombre</span>
                      <input
                        name="name"
                        maxLength={40}
                        required
                        defaultValue={variant.name}
                        className="mt-1 w-full rounded border border-stone-300 px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="flex h-10 items-center gap-2 text-sm">
                      <input type="checkbox" name="available" value="1" defaultChecked={variant.available} />
                      Disponible
                    </label>
                    <DirtySubmit
                      label="Guardar"
                      pending={updating}
                      className="h-10 rounded border border-stone-300 px-4 text-sm disabled:opacity-60"
                    />
                  </form>
                  <form action={deleteAction} className="pt-6">
                    <input type="hidden" name="product_id" value={productID} />
                    <input type="hidden" name="variant_id" value={variant.id} />
                    <button
                      type="submit"
                      disabled={deleting}
                      className="h-10 px-2 text-sm text-red-800 hover:underline disabled:opacity-60"
                    >
                      Quitar
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
        {updateState.error ? (
          <p role="alert" className="text-sm text-red-800">
            {updateState.error}
          </p>
        ) : null}
        {deleteState.error ? (
          <p role="alert" className="text-sm text-red-800">
            {deleteState.error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
