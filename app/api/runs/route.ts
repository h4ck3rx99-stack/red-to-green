import { after } from "next/server";
import { claimRun, executeRun } from "@/lib/runs";
import { checkWish } from "@/lib/santa/wish";
import type { StartResponse } from "@/lib/view";

// The loop stops itself at 240 seconds. Vercel Hobby allows 300.
export const maxDuration = 300;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { url?: unknown; wish?: unknown } | null;
  const wish = checkWish(body?.url, body?.wish);
  if ("error" in wish) {
    return Response.json({ ok: false, message: wish.error, recorded: [] } satisfies StartResponse, { status: 400 });
  }
  // Vercel sets this header itself, so a visitor can't fake it there.
  const ip = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
  const { response, id } = await claimRun(wish, ip);
  if (id) after(() => executeRun(id, wish).then(() => undefined));
  return Response.json(response, { status: response.ok ? 200 : 429 });
}
