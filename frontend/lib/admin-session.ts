import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAdminHost, publicAdminPath } from "@/lib/admin-path";
import { apiURL } from "@/lib/api";

const cookieName = "cvz_admin";

export type Actor = {
  token: string;
  username: string;
  role: "owner" | "staff";
};

function adminPassword() {
  return process.env["ADMIN_PASSWORD"] ?? "";
}

function same(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function readToken(token: string): Actor | null {
  const secret = adminPassword();
  if (!secret || !token) return null;
  const parts = token.split(".");
  if (parts.length !== 4 || (parts[1] !== "owner" && parts[1] !== "staff")) return null;
  const payload = `${parts[0]}.${parts[1]}.${parts[2]}`;
  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  if (!same(parts[3], expected)) return null;
  const exp = Number(parts[2]);
  if (!Number.isInteger(exp) || exp < Math.floor(Date.now() / 1000)) return null;
  const username = Buffer.from(parts[0], "base64url").toString("utf8");
  if (!username) return null;
  return { token, username, role: parts[1] };
}

export async function hasSession() {
  return readToken((await cookies()).get(cookieName)?.value ?? "") != null;
}

export async function adminHref(internal: string) {
  return publicAdminPath((await headers()).get("host") ?? "", internal);
}

export async function requireActor() {
  const actor = readToken((await cookies()).get(cookieName)?.value ?? "");
  if (!actor) redirect(await adminHref("/admin/login"));
  return actor;
}

export async function requireAdmin() {
  return (await requireActor()).token;
}

export async function requireOwner() {
  const actor = await requireActor();
  if (actor.role !== "owner") redirect(await adminHref("/admin/productos"));
  return actor;
}

export async function startSession(username: string, password: string) {
  let res: Response;
  try {
    res = await fetch(apiURL("/api/admin/login"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
      cache: "no-store",
    });
  } catch {
    return null;
  }
  if (!res.ok) return null;
  const data = (await res.json()) as { token?: string };
  const actor = readToken(data.token ?? "");
  if (!actor) return null;
  const host = (await headers()).get("host") ?? "";
  (await cookies()).set(cookieName, actor.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isAdminHost(host),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return actor;
}

export async function endSession() {
  (await cookies()).delete(cookieName);
}
