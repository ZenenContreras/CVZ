import { apiURL } from "@/lib/api";

export async function GET(req: Request) {
  try {
    const ids = new URL(req.url).searchParams.get("ids") ?? "";
    const res = await fetch(apiURL(`/api/products/ids?ids=${encodeURIComponent(ids)}`), {
      cache: "no-store",
    });
    return new Response(await res.text(), {
      status: res.status,
      headers: { "content-type": "application/json" },
    });
  } catch {
    return Response.json({ error: "No se pudieron cargar los productos." }, { status: 502 });
  }
}
