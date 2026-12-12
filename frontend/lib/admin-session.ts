import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const cookieName = "cvz_admin";

function adminPassword() {
  return process.env.ADMIN_PASSWORD ?? "";
}

function sign(password: string) {
  return createHmac("sha256", password).update("cvz-admin").digest("base64url");
}

function same(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export async function requireAdmin() {
  const password = adminPassword();
  const got = (await cookies()).get(cookieName)?.value ?? "";
  if (!password || !same(got, sign(password))) redirect("/admin/login");
  return password;
}

export async function startSession(password: string) {
  const expected = adminPassword();
  if (!expected || !same(password, expected)) return false;
  (await cookies()).set(cookieName, sign(expected), {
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
