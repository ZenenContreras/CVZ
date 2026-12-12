"use server";

import { redirect } from "next/navigation";
import { adminSend, adminUpload } from "@/lib/admin-api";
import { endSession, startSession } from "@/lib/admin-session";
import type { FormState } from "@/lib/form-state";

function checked(formData: FormData, name: string) {
  return formData.get(name) === "1";
}

function categoryID(formData: FormData) {
  const raw = String(formData.get("category_id") ?? "");
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!(await startSession(username, password))) {
    return { error: "Usuario o contraseña incorrectos." };
  }
  return { error: "", ok: true };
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
  const minQty = Number(formData.get("min_qty"));
  if (!Number.isInteger(minQty) || minQty < 1) {
    return { error: "El mínimo de compra debe ser 1 o más." };
  }
  const body = {
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    price,
    min_qty: minQty,
    available: checked(formData, "available"),
    active: checked(formData, "active"),
    category_id: categoryID(formData),
    code: String(formData.get("code") ?? ""),
  };
  const path = id > 0 ? `/api/admin/products/${id}` : "/api/admin/products";
  const res = await adminSend(path, id > 0 ? "PATCH" : "POST", body);
  if (!res.ok) return { error: res.error };
  const saved = res.data as { id: number };
  const file = formData.get("image");
  if (file instanceof File && file.size > 0) {
    const upload = new FormData();
    upload.set("image", file);
    const img = await adminUpload(`/api/admin/products/${saved.id}/image`, upload);
    if (!img.ok) return { error: img.error };
  }
  redirect("/admin/productos");
}

function parentID(formData: FormData) {
  const raw = String(formData.get("parent_id") ?? "");
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function createCategory(formData: FormData) {
  const res = await adminSend("/api/admin/categories", "POST", {
    name: String(formData.get("name") ?? ""),
    parent_id: parentID(formData),
  });
  if (!res.ok) redirect(`/admin/categorias?error=${encodeURIComponent(res.error)}`);
  redirect("/admin/categorias");
}

export async function updateCategory(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const res = await adminSend(`/api/admin/categories/${encodeURIComponent(id)}`, "PATCH", {
    name: String(formData.get("name") ?? ""),
    parent_id: parentID(formData),
  });
  if (!res.ok) redirect(`/admin/categorias?error=${encodeURIComponent(res.error)}`);
  redirect("/admin/categorias");
}

export async function deleteCategory(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const res = await adminSend(`/api/admin/categories/${encodeURIComponent(id)}`, "DELETE");
  if (!res.ok) redirect(`/admin/categorias?error=${encodeURIComponent(res.error)}`);
  redirect("/admin/categorias");
}
