import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const cookieName = "cvz_admin";

function adminUser() {
  return process.env.ADMIN_USER ?? "";
}

function adminPassword() {
  return process.env.ADMIN_PASSWORD ?? "";
}

function sign(user: string, password: string) {
  return createHmac("sha256", `${user}\0${password}`).update("cvz-admin").digest("base64url");
}

function same(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export async function requireAdmin() {
  const user = adminUser();
  const password = adminPassword();
  const got = (await cookies()).get(cookieName)?.value ?? "";
  if (!user || !password || !same(got, sign(user, password))) redirect("/admin/login");
  return password;
}

export async function startSession(username: string, password: string) {
  const expectedUser = adminUser();
  const expectedPassword = adminPassword();
  if (!expectedUser || !expectedPassword) return false;
  if (!same(username, expectedUser) || !same(password, expectedPassword)) return false;
  (await cookies()).set(cookieName, sign(expectedUser, expectedPassword), {
    httpOnly: true,
    sameSite: "lax",
    // shortcut: sin Secure porque el sitio local es HTTP; ponerlo en true cuando haya HTTPS.
    secure: false,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return true;
}

export async function endSession() {
  (await cookies()).delete(cookieName);
}
