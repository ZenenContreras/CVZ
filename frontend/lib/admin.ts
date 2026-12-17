"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminSend, adminUpload } from "@/lib/admin-api";
import { endSession, startSession } from "@/lib/admin-session";
import { imageFileError } from "@/lib/image-file";
import type { FormState } from "@/lib/form-state";

function checked(formData: FormData, name: string) {
  return formData.get(name) === "1";
}

function categoryID(formData: FormData, name = "category_id") {
  const raw = String(formData.get(name) ?? "");
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function optionalPrice(formData: FormData, name: string) {
  const raw = String(formData.get(name) ?? "").trim();
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0) return undefined;
  return n;
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");
  const actor = await startSession(username, password);
  if (!actor) return { error: "Usuario o contraseña incorrectos." };
  redirect(actor.role === "owner" ? "/admin" : "/admin/productos");
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}

export async function saveProduct(_prev: FormState, formData: FormData): Promise<FormState> {
  const rawID = String(formData.get("id") ?? "");
  const id = rawID ? Number(rawID) : 0;
  const price = Number(formData.get("price"));
  if (!Number.isInteger(price) || price < 0) {
    return { error: "El precio tiene que ser un entero en pesos, cero o más." };
  }
  const price6 = optionalPrice(formData, "price_6");
  const price12 = optionalPrice(formData, "price_12");
  if (price6 === undefined || price12 === undefined) {
    return { error: "Los precios de 6 y 12 unidades tienen que ser enteros en pesos, cero o más." };
  }
  if (price6 !== null && price6 > price) {
    return { error: "El precio desde 6 no puede ser mayor que el precio base." };
  }
  if (price12 !== null && price12 > price) {
    return { error: "El precio desde 12 no puede ser mayor que el precio base." };
  }
  if (price6 !== null && price12 !== null && price12 > price6) {
    return { error: "El precio desde 12 no puede ser mayor que el de 6." };
  }
  const minQty = Number(formData.get("min_qty"));
  if (!Number.isInteger(minQty) || minQty < 1) {
    return { error: "El mínimo de compra debe ser 1 o más." };
  }
  const subcategoryID = categoryID(formData, "subcategory_id");
  const rootID = categoryID(formData, "category_id");
  if (!rootID) {
    return { error: "Elige una categoría." };
  }
  if (!subcategoryID) {
    return { error: "Asignale una subcategoría al producto." };
  }
  const file = formData.get("image");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile) {
    const tooBig = imageFileError(file);
    if (tooBig) return { error: tooBig };
  }
  const body: Record<string, unknown> = {
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    price,
    price_6: price6,
    price_12: price12,
    min_qty: minQty,
    available: checked(formData, "available"),
    active: checked(formData, "active"),
    category_id: subcategoryID,
    brand: String(formData.get("brand") ?? "").trim(),
    code: String(formData.get("code") ?? ""),
    variant_label: String(formData.get("variant_label") ?? ""),
  };
  if (id > 0 && checked(formData, "clear_image") && !hasFile) {
    body.clear_image = true;
  }
  const path = id > 0 ? `/api/admin/products/${id}` : "/api/admin/products";
  const res = await adminSend(path, id > 0 ? "PATCH" : "POST", body);
  if (!res.ok) return { error: res.error };
  const saved = res.data as { id: number };
  if (file instanceof File && file.size > 0) {
    const upload = new FormData();
    upload.set("image", file);
    const img = await adminUpload(`/api/admin/products/${saved.id}/image`, upload);
    if (!img.ok) return { error: img.error };
  }
  revalidatePath("/admin/productos");
  if (id > 0) revalidatePath(`/admin/productos/${id}`);
  revalidatePath("/", "layout");
  return { error: "", notice: id > 0 ? "Cambios hechos" : "Producto creado", ok: true };
}

export async function createVariant(_prev: FormState, formData: FormData): Promise<FormState> {
  const productID = String(formData.get("product_id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!productID || !name) {
    return { error: "Escribe la variación." };
  }
  const body = new FormData();
  body.set("name", name);
  const file = formData.get("image");
  if (file instanceof File && file.size > 0) {
    const tooBig = imageFileError(file);
    if (tooBig) return { error: tooBig };
    body.set("image", file);
  }
  const img = await adminUpload(`/api/admin/products/${encodeURIComponent(productID)}/variants`, body);
  if (!img.ok) return { error: img.error };
  revalidatePath(`/admin/productos/${productID}`);
  revalidatePath("/", "layout");
  return { error: "", notice: "Variación agregada", ok: true };
}

export async function updateVariant(_prev: FormState, formData: FormData): Promise<FormState> {
  const productID = String(formData.get("product_id") ?? "");
  const variantID = String(formData.get("variant_id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!productID || !variantID || !name) {
    return { error: "Escribe el nombre de la variación." };
  }
  const file = formData.get("image");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile) {
    const tooBig = imageFileError(file);
    if (tooBig) return { error: tooBig };
  }
  const body: Record<string, unknown> = {
    name,
    available: formData.get("available") === "1",
  };
  if (checked(formData, "clear_image") && !hasFile) {
    body.clear_image = true;
  }
  const res = await adminSend(
    `/api/admin/products/${encodeURIComponent(productID)}/variants/${encodeURIComponent(variantID)}`,
    "PATCH",
    body,
  );
  if (!res.ok) return { error: res.error };
  if (hasFile) {
    const upload = new FormData();
    upload.set("image", file);
    const img = await adminUpload(
      `/api/admin/products/${encodeURIComponent(productID)}/variants/${encodeURIComponent(variantID)}/image`,
      upload,
    );
    if (!img.ok) return { error: img.error };
  }
  revalidatePath(`/admin/productos/${productID}`);
  revalidatePath("/", "layout");
  return { error: "", notice: "Cambios hechos" };
}

export async function deleteVariant(_prev: FormState, formData: FormData): Promise<FormState> {
  const productID = String(formData.get("product_id") ?? "");
  const variantID = String(formData.get("variant_id") ?? "");
  if (!productID || !variantID) {
    return { error: "No se pudo quitar la variación." };
  }
  const res = await adminSend(
    `/api/admin/products/${encodeURIComponent(productID)}/variants/${encodeURIComponent(variantID)}`,
    "DELETE",
  );
  if (!res.ok) return { error: res.error };
  revalidatePath(`/admin/productos/${productID}`);
  revalidatePath("/", "layout");
  return { error: "", notice: "Variación eliminada" };
}

function parentID(formData: FormData) {
  const raw = String(formData.get("parent_id") ?? "");
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function createCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const res = await adminSend("/api/admin/categories", "POST", {
    name: String(formData.get("name") ?? ""),
    parent_id: null,
  });
  if (!res.ok) return { error: res.error };
  revalidatePath("/admin/categorias");
  revalidatePath("/");
  return { error: "", notice: "Categoría creada", ok: true };
}

export async function updateCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = String(formData.get("id") ?? "");
  const res = await adminSend(`/api/admin/categories/${encodeURIComponent(id)}`, "PATCH", {
    name: String(formData.get("name") ?? ""),
    parent_id: null,
  });
  if (!res.ok) return { error: res.error };
  revalidatePath("/admin/categorias");
  revalidatePath("/");
  return { error: "", notice: "Cambios hechos" };
}

export async function uploadCategoryImage(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "No se encontró la categoría." };
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Elige una imagen." };
  }
  const tooBig = imageFileError(file);
  if (tooBig) return { error: tooBig };
  const body = new FormData();
  body.set("image", file);
  const res = await adminUpload(`/api/admin/categories/${encodeURIComponent(id)}/image`, body);
  if (!res.ok) return { error: res.error };
  revalidatePath("/admin/categorias");
  revalidatePath("/", "layout");
  return { error: "", notice: "Foto guardada" };
}

export async function moveCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = String(formData.get("id") ?? "");
  const dir = Number(formData.get("dir"));
  if (!id || (dir !== -1 && dir !== 1)) {
    return { error: "El movimiento no es válido." };
  }
  const res = await adminSend(`/api/admin/categories/${encodeURIComponent(id)}/move`, "POST", { dir });
  if (!res.ok) return { error: res.error };
  revalidatePath("/admin/categorias");
  revalidatePath("/");
  return { error: "", notice: "Orden actualizado" };
}

export async function createSubcategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const parent = parentID(formData);
  if (!parent) return { error: "Elige una categoría." };
  const res = await adminSend("/api/admin/categories", "POST", {
    name: String(formData.get("name") ?? ""),
    parent_id: parent,
  });
  if (!res.ok) return { error: res.error };
  revalidatePath("/admin/subcategorias");
  return { error: "", notice: "Subcategoría creada", ok: true };
}

export async function updateSubcategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = String(formData.get("id") ?? "");
  const parent = parentID(formData);
  if (!parent) return { error: "Elige una categoría." };
  const res = await adminSend(`/api/admin/categories/${encodeURIComponent(id)}`, "PATCH", {
    name: String(formData.get("name") ?? ""),
    parent_id: parent,
  });
  if (!res.ok) return { error: res.error };
  revalidatePath("/admin/subcategorias");
  return { error: "", notice: "Cambios hechos" };
}

export async function deleteProduct(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = String(formData.get("id") ?? "");
  const res = await adminSend(`/api/admin/products/${encodeURIComponent(id)}`, "DELETE");
  if (!res.ok) return { error: res.error };
  revalidatePath("/admin/productos");
  revalidatePath("/", "layout");
  return { error: "", notice: "Producto eliminado" };
}

export async function deleteCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = String(formData.get("id") ?? "");
  const res = await adminSend(`/api/admin/categories/${encodeURIComponent(id)}`, "DELETE");
  if (!res.ok) return { error: res.error };
  revalidatePath("/admin/categorias");
  revalidatePath("/admin/subcategorias");
  revalidatePath("/admin/productos");
  revalidatePath("/", "layout");
  return { error: "", notice: "Categoría eliminada" };
}

export async function createStaff(_prev: FormState, formData: FormData): Promise<FormState> {
  const res = await adminSend("/api/admin/staff", "POST", {
    username: String(formData.get("username") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!res.ok) return { error: res.error };
  revalidatePath("/admin/cuentas");
  return { error: "", notice: "Cuenta creada", ok: true };
}

export async function updateStaffPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = String(formData.get("id") ?? "");
  const res = await adminSend(`/api/admin/staff/${encodeURIComponent(id)}`, "PATCH", {
    password: String(formData.get("password") ?? ""),
  });
  if (!res.ok) return { error: res.error };
  return { error: "", notice: "Contraseña actualizada", ok: true };
}

export async function deleteStaff(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = String(formData.get("id") ?? "");
  const res = await adminSend(`/api/admin/staff/${encodeURIComponent(id)}`, "DELETE");
  if (!res.ok) return { error: res.error };
  revalidatePath("/admin/cuentas");
  return { error: "", notice: "Cuenta borrada" };
}

export async function deleteSubcategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = String(formData.get("id") ?? "");
  const res = await adminSend(`/api/admin/categories/${encodeURIComponent(id)}`, "DELETE");
  if (!res.ok) return { error: res.error };
  revalidatePath("/admin/subcategorias");
  return { error: "", notice: "Subcategoría eliminada" };
}
