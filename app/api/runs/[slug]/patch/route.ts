import { getRun } from "@/lib/runs";

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const run = await getRun((await params).slug);
  const patch = run?.status === "gift" ? run.result?.patch : null;
  if (!patch) return new Response("There's no patch at this link.\n", { status: 404 });
  return new Response(patch, {
    headers: {
      "content-type": "text/x-patch; charset=utf-8",
      "content-disposition": 'attachment; filename="red-to-green.patch"',
      "x-content-type-options": "nosniff",
    },
  });
}
