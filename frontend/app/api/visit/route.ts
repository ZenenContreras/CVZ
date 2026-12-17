import { apiURL } from "@/lib/api";
import { hasSession } from "@/lib/admin-session";

export async function POST(req: Request) {
  if (await hasSession()) return new Response(null, { status: 204 });
  try {
    const res = await fetch(apiURL("/api/visit"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: await req.text(),
      cache: "no-store",
    });
    if (res.status === 204) return new Response(null, { status: 204 });
    return new Response(await res.text(), {
      status: res.status,
      headers: { "content-type": res.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return new Response(null, { status: 204 });
  }
}
