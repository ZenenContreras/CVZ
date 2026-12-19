export const adminHost = "admin.cacharreriazuluaga.com";
export const storeHost = "cacharreriazuluaga.com";

const storeHosts = new Set([storeHost, `www.${storeHost}`]);

const panelRoots = ["/login", "/productos", "/categorias", "/subcategorias", "/cuentas", "/actividad"];

export function bareHost(host: string) {
  return host.split(":")[0].toLowerCase();
}

// Traefik/Dokploy a veces deja el Host interno; el dominio público va en x-forwarded-host.
export function requestHost(headers: { get(name: string): string | null }) {
  const forwarded = headers.get("x-forwarded-host");
  if (forwarded) return forwarded.split(",")[0].trim();
  return headers.get("host") ?? "";
}

export function isLocalHost(host: string) {
  const name = bareHost(host);
  return name === "localhost" || name === "127.0.0.1";
}

export function isAdminHost(host: string) {
  return bareHost(host) === adminHost;
}

export function isAdminSurface(host: string, path: string) {
  return isAdminHost(host) || path === "/admin" || path.startsWith("/admin/");
}

export function publicAdminPath(host: string, internal: string) {
  if (!isAdminHost(host)) return internal;
  if (internal === "/admin") return "/";
  if (internal.startsWith("/admin/")) return internal.slice("/admin".length) || "/";
  return internal;
}

export function storeHref(host: string, path: string) {
  const href = path.startsWith("/") ? path : `/${path}`;
  if (isAdminHost(host)) return `https://${storeHost}${href}`;
  return href;
}

export function adminEntry(host: string) {
  if (isAdminHost(host)) return "/";
  if (storeHosts.has(bareHost(host))) return `https://${adminHost}/`;
  return "/admin";
}

function stripAdminPrefix(pathname: string) {
  if (pathname === "/admin") return "/";
  if (pathname.startsWith("/admin/")) return pathname.slice("/admin".length) || "/";
  return pathname;
}

function isPanelPublicPath(pathname: string) {
  if (pathname === "/") return true;
  return panelRoots.some((root) => pathname === root || pathname.startsWith(`${root}/`));
}

export type AdminProxy =
  | { type: "next" }
  | { type: "redirect"; path: string }
  | { type: "rewrite"; path: string };

export function adminProxy(host: string, pathname: string): AdminProxy {
  if (isLocalHost(host)) return { type: "next" };
  if (isAdminHost(host)) {
    if (pathname === "/admin" || pathname.startsWith("/admin/")) {
      return { type: "redirect", path: `https://${adminHost}${stripAdminPrefix(pathname)}` };
    }
    // shortcut: /api e /imagenes no son pantallas del panel; reescribirlas las rompe.
    if (pathname === "/imagenes" || pathname.startsWith("/imagenes/")) return { type: "next" };
    if (pathname === "/api" || pathname.startsWith("/api/")) return { type: "next" };
    if (pathname === "/robots.txt" || pathname === "/sitemap.xml") return { type: "next" };
    if (isPanelPublicPath(pathname)) {
      return { type: "rewrite", path: pathname === "/" ? "/admin" : `/admin${pathname}` };
    }
    return { type: "redirect", path: `https://${storeHost}${pathname}` };
  }
  if (storeHosts.has(bareHost(host)) && (pathname === "/admin" || pathname.startsWith("/admin/"))) {
    return { type: "redirect", path: `https://${adminHost}${stripAdminPrefix(pathname)}` };
  }
  if (bareHost(host) === `www.${storeHost}`) {
    return { type: "redirect", path: `https://${storeHost}${pathname}` };
  }
  return { type: "next" };
}
