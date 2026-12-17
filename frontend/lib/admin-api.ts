import { apiURL, type Product, type ProductPage } from "@/lib/api";
import { requireAdmin } from "@/lib/admin-session";

export async function adminSend(path: string, method: string, body?: unknown) {
  const token = await requireAdmin();
  let res: Response;
  try {
    res = await fetch(apiURL(path), {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return { ok: false as const, error: "No se pudo guardar." };
  }
  if (res.ok) {
    const data = res.status === 204 ? null : await res.json();
    return { ok: true as const, data };
  }
  let error = "No se pudo guardar.";
  try {
    const data = (await res.json()) as { error?: string };
    if (data.error === "not found") error = "No encontrado.";
    else if (data.error === "internal error") error = "Error interno.";
    else if (data.error) error = data.error;
  } catch {
    error = "No se pudo guardar.";
  }
  return { ok: false as const, error };
}

export async function adminUpload(path: string, body: FormData) {
  const token = await requireAdmin();
  let res: Response;
  try {
    res = await fetch(apiURL(path), {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body,
      cache: "no-store",
    });
  } catch {
    return { ok: false as const, error: "No se pudo guardar la imagen." };
  }
  if (res.ok) return { ok: true as const };
  let error = "No se pudo guardar la imagen.";
  try {
    const data = (await res.json()) as { error?: string };
    if (data.error) error = data.error;
  } catch {
    error = "No se pudo guardar la imagen.";
  }
  return { ok: false as const, error };
}

export async function getAdminProducts(opts: { categoria?: string; page?: number; q?: string }) {
  const q = new URLSearchParams();
  if (opts.categoria) q.set("categoria", opts.categoria);
  if (opts.q) q.set("q", opts.q);
  if (opts.page && opts.page > 1) q.set("page", String(opts.page));
  const qs = q.toString();
  const res = await adminSend(`/api/admin/products${qs ? `?${qs}` : ""}`, "GET");
  if (!res.ok) throw new Error(res.error);
  return res.data as ProductPage;
}

export async function getAdminProduct(id: string) {
  const res = await adminSend(`/api/admin/products/${encodeURIComponent(id)}`, "GET");
  if (!res.ok) return null;
  return res.data as Product;
}

export type StatsWindow = {
  label: string;
  views: number;
  visitors: number;
  carts: number;
  carts_without_order: number;
  orders: number;
  orders_total: number;
  orders_average: number;
  cash: number;
  transfer: number;
  pickup: number;
  delivery: number;
  top_products: { name: string; qty: number; total: number }[];
};

export type StaffAccount = { id: number; username: string; created_at: string };

export type AuditEntry = {
  id: number;
  actor: string;
  role: string;
  action: string;
  entity: string;
  entity_id: number;
  label: string;
  created_at: string;
};

export type AuditPage = { items: AuditEntry[]; total: number; page: number; page_size: number };

export async function getAdminStats() {
  const res = await adminSend("/api/admin/stats", "GET");
  if (!res.ok) throw new Error(res.error);
  return res.data as { windows: StatsWindow[] };
}

export async function getAdminStaff() {
  const res = await adminSend("/api/admin/staff", "GET");
  if (!res.ok) throw new Error(res.error);
  return res.data as StaffAccount[];
}

export async function getAdminAudit(page: number) {
  const q = page > 1 ? `?page=${page}` : "";
  const res = await adminSend(`/api/admin/audit${q}`, "GET");
  if (!res.ok) throw new Error(res.error);
  return res.data as AuditPage;
}
