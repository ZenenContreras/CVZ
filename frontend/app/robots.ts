import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { isAdminHost, requestHost } from "@/lib/admin-path";
import { SITE_ORIGIN } from "@/lib/seo";

export default async function robots(): Promise<MetadataRoute.Robots> {
  if (isAdminHost(requestHost(await headers()))) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/pedido", "/buscar"],
    },
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
  };
}
