import { getRun } from "@/lib/runs";

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const run = await getRun((await params).slug);
  const headers = { "cache-control": "no-store" };
  return run ? Response.json(run, { headers }) : Response.json({ error: "There's no gift at this link." }, { status: 404, headers });
}
