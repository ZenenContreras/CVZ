import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { adminProxy, isAdminHost, requestHost } from "@/lib/admin-path";

export function proxy(request: NextRequest) {
  const host = requestHost(request.headers);
  const action = adminProxy(host, request.nextUrl.pathname);
  const response =
    action.type === "next"
      ? NextResponse.next()
      : action.type === "rewrite"
        ? rewrite(request, action.path)
        : NextResponse.redirect(new URL(`${action.path}${request.nextUrl.search}`), 308);
  if (isAdminHost(host)) response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

function rewrite(request: NextRequest, path: string) {
  const url = request.nextUrl.clone();
  url.pathname = path;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\..*).*)", "/robots.txt", "/sitemap.xml"],
};
