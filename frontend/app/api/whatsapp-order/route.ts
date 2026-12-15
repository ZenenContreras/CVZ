import { apiURL } from "@/lib/api";

export async function POST(req: Request) {
  try {
    const res = await fetch(apiURL("/api/whatsapp-order"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: await req.text(),
      cache: "no-store",
    });
    return new Response(await res.text(), {
      status: res.status,
      headers: { "content-type": "application/json" },
    });
  } catch {
    return Response.json({ error: "No se pudo armar el pedido." }, { status: 502 });
  }
}
