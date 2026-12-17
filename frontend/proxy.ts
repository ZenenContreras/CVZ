import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { adminProxy } from "@/lib/admin-path";

export function proxy(request: NextRequest) {
  const host = request.headers.get("host") ?? "";
  const action = adminProxy(host, request.nextUrl.pathname);
  if (action.type === "next") return NextResponse.next();
  if (action.type === "rewrite") {
    const url = request.nextUrl.clone();
    url.pathname = action.path;
    return NextResponse.rewrite(url);
  }
  return NextResponse.redirect(new URL(`${action.path}${request.nextUrl.search}`));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\..*).*)"],
};
