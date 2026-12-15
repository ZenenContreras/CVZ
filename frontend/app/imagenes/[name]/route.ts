import { apiURL } from "@/lib/api";

// c = categoría, v = variación; igual que el API
const namePattern = /^[cv]?[1-9]\d*\.(jpg|png|webp)$/;

export async function GET(_request: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  if (!namePattern.test(name)) {
    return new Response("No encontrado.", { status: 404 });
  }
  const res = await fetch(apiURL(`/imagenes/${name}`), { cache: "no-store" });
  if (!res.ok || !res.body) {
    return new Response("No encontrado.", { status: 404 });
  }
  return new Response(res.body, {
    headers: {
      "Content-Type": res.headers.get("Content-Type") ?? "application/octet-stream",
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
