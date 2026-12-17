"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { CountedField } from "@/components/admin/CountedField";
import { OptionalPriceField } from "@/components/admin/OptionalPriceField";
import { PriceField } from "@/components/admin/PriceField";
import { DirtySubmit, UnsavedGuard } from "@/components/admin/UnsavedGuard";
import { useToast } from "@/components/Toast";
import type { FormState } from "@/lib/form-state";
import type { Brand, Category, Product } from "@/lib/api";
import { imageFileError } from "@/lib/image-file";

export function ProductForm({
  action,
  product,
  categories,
  brands,
  guard = true,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  product?: Product;
  categories: Category[];
  brands: Brand[];
  guard?: boolean;
}) {
  const { push } = useToast();
  const [state, dispatch, pending] = useActionState(action, { error: "" });
  const seen = useRef(state);
  const [formKey, setFormKey] = useState(0);
  const initial = useMemo(() => placement(categories, product?.category_id ?? null), [categories, product?.category_id]);
  const [rootID, setRootID] = useState(initial.rootID);
  const [brandID, setBrandID] = useState<number | "">(product?.brand_id ?? "");
  const [subID, setSubID] = useState(initial.subID);
  const [preview, setPreview] = useState(product?.image ?? "");
  const formRef = useRef<HTMLFormElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const clearRef = useRef<HTMLInputElement>(null);
  const root = categories.find((category) => category.id === rootID);
  const subs = root?.children ?? [];

  useEffect(() => {
    if (seen.current === state) return;
    seen.current = state;
    if (state.error) push(state.error, "error");
    if (state.notice) {
      push(state.notice);
      formRef.current?.dispatchEvent(new Event("cvz-saved", { bubbles: true }));
    }
    if (state.ok && !product) {
      setFormKey((n) => n + 1);
      setRootID("");
      setBrandID("");
      setSubID("");
      setPreview("");
    }
  }, [state, push, product]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    // React 19 resets the form when action= is used; keep values on validation errors.
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => {
      dispatch(data);
    });
  }

  function clearPhoto() {
    setPreview("");
    if (fileRef.current) fileRef.current.value = "";
    if (clearRef.current) {
      clearRef.current.value = product?.image ? "1" : "0";
      clearRef.current.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  const form = (
      <form
        ref={formRef}
        key={formKey}
        onSubmit={onSubmit}
        className="flex max-w-xl flex-col gap-4 lg:grid lg:max-w-none lg:grid-cols-2 lg:items-start lg:gap-x-8 lg:gap-y-4"
      >
        <input type="hidden" name="id" value={product?.id ?? ""} />
        <input ref={clearRef} type="hidden" name="clear_image" defaultValue="0" />
        <div className="contents lg:flex lg:flex-col lg:gap-4">
          <div className="max-lg:order-1">
            <CountedField label="Código" name="code" max={40} defaultValue={product?.code ?? ""} />
          </div>
          <div className="max-lg:order-2">
            <CountedField label="Nombre" name="name" max={120} required defaultValue={product?.name ?? ""} />
          </div>
          <div className="max-lg:order-3">
            <CountedField
              label="Descripción"
              name="description"
              max={4000}
              rows={4}
              defaultValue={product?.description ?? ""}
            />
          </div>
          <div className="max-lg:order-4">
            <PriceField defaultValue={product?.price} />
          </div>
          <div className="max-lg:order-5">
            <OptionalPriceField label="Precio desde 6 unidades" name="price_6" defaultValue={product?.price_6} />
          </div>
          <div className="max-lg:order-6">
            <OptionalPriceField label="Precio desde 12 unidades" name="price_12" defaultValue={product?.price_12} />
          </div>
          <div className="max-lg:order-13">
            <span className="text-sm">Foto</span>
            <p className="mt-1 text-sm text-stone-600">Opcional.</p>
            <div className="mt-2 flex flex-col items-start gap-2">
              {preview ? (
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element -- the file is served by the API */}
                  <img src={preview} alt="" className="size-24 object-cover" />
                  <button
                    type="button"
                    className="absolute left-0 top-0 flex size-6 items-center justify-center bg-black/70 text-sm leading-none text-white"
                    aria-label="Quitar foto"
                    onClick={clearPhoto}
                  >
                    ×
                  </button>
                </div>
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
                  const tooBig = imageFileError(file);
                  if (tooBig) {
                    push(tooBig, "error");
                    event.target.value = "";
                    setPreview(clearRef.current?.value === "1" ? "" : (product?.image ?? ""));
                    return;
                  }
                  if (clearRef.current) {
                    clearRef.current.value = "0";
                    clearRef.current.dispatchEvent(new Event("input", { bubbles: true }));
                  }
                  setPreview(URL.createObjectURL(file));
                }}
              />
              <button
                type="button"
                className="rounded border border-stone-300 px-4 py-2 text-sm"
                onClick={() => fileRef.current?.click()}
              >
                {preview ? "Cambiar imagen" : "Agregar imagen"}
              </button>
            </div>
          </div>
          {product ? (
            <p className="max-lg:order-14 text-sm text-stone-600">Dirección: /p/{product.slug}</p>
          ) : null}
        </div>
        <div className="contents lg:flex lg:flex-col lg:gap-4">
          <label className="block max-lg:order-7">
            <span className="text-sm">Mínimo de compra</span>
            <input
              name="min_qty"
              type="number"
              min={1}
              step={1}
              required
              defaultValue={product?.min_qty ?? 1}
              className="mt-1 w-full rounded border border-stone-300 px-3 py-2"
            />
          </label>
          <label className="block max-lg:order-8">
            <span className="text-sm">Categoría</span>
            <select
              name="category_id"
              required
              value={rootID}
              onChange={(event) => {
                const next = event.target.value ? Number(event.target.value) : "";
                setRootID(next === "" ? "" : next);
                setSubID("");
              }}
              className="admin-select mt-1 w-full rounded border border-stone-300 px-3 py-2"
            >
              <option value="">Elige una</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block max-lg:order-9">
            <span className="text-sm">Marca</span>
            <select
              name="brand_id"
              value={brandID}
              onChange={(event) => setBrandID(event.target.value ? Number(event.target.value) : "")}
              className="admin-select mt-1 w-full rounded border border-stone-300 px-3 py-2"
            >
              <option value="">Sin marca</option>
              {brands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block max-lg:order-10">
            <span className="text-sm">Subcategoría</span>
            <select
              name="subcategory_id"
              value={subID}
              onChange={(event) => setSubID(event.target.value ? Number(event.target.value) : "")}
              disabled={!root || subs.length === 0}
              className="admin-select mt-1 w-full rounded border border-stone-300 px-3 py-2 disabled:bg-stone-100"
            >
              <option value="">{subs.length === 0 ? "Sin subcategorías" : "Elige una"}</option>
              {subs.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            {root && subs.length === 0 ? (
              <span className="mt-1 block text-sm text-stone-600">
                Crea una subcategoría en {root.name} antes de meter el producto.
              </span>
            ) : null}
            {root && subs.length > 0 && subID === "" ? (
              <span className="mt-1 block text-sm text-stone-600">Asignale una subcategoría al producto.</span>
            ) : null}
          </label>
          <label className="block max-lg:order-11">
            <span className="flex items-center gap-2">
              <input type="checkbox" name="available" value="1" defaultChecked={product?.available ?? true} />
              Disponible
            </span>
            <span className="mt-1 block text-sm text-stone-600">Si se puede pedir. Si no, el botón dice Agotado.</span>
          </label>
          <label className="block max-lg:order-12">
            <span className="flex items-center gap-2">
              <input type="checkbox" name="active" value="1" defaultChecked={product?.active ?? true} />
              Visible en el catálogo
            </span>
            <span className="mt-1 block text-sm text-stone-600">Si aparece en la tienda. Si no, solo se ve en el admin.</span>
          </label>
          {product ? (
            <div className="max-lg:order-15 space-y-2">
              <CountedField
                label="Etiqueta de las opciones"
                name="variant_label"
                max={40}
                defaultValue={product.variant_label ?? ""}
              />
              <p className="text-sm text-stone-600">
                Opcional. Ej.: Color, Talla, Sabor. Se usa en la ficha del producto.
              </p>
            </div>
          ) : null}
        </div>
        <div className="flex max-lg:order-16 flex-col gap-4 lg:col-span-2">
          {state.error ? (
            <p role="alert" className="text-sm text-red-800">
              {state.error}
            </p>
          ) : null}
          <DirtySubmit label="Guardar" pending={pending} disabled={subID === ""} />
        </div>
      </form>
  );

  return guard ? <UnsavedGuard>{form}</UnsavedGuard> : form;
}

function placement(categories: Category[], categoryID: number | null) {
  if (!categoryID) return { rootID: "" as number | "", subID: "" as number | "" };
  for (const root of categories) {
    if (root.id === categoryID) return { rootID: root.id, subID: "" as number | "" };
    if (root.children.some((child) => child.id === categoryID)) {
      return { rootID: root.id, subID: categoryID };
    }
  }
  return { rootID: "" as number | "", subID: "" as number | "" };
}
