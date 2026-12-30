import { setShared } from "@/lib/runs";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const body = (await request.json().catch(() => null)) as { isPublic?: unknown } | null;
  if (typeof body?.isPublic !== "boolean") return Response.json({ error: "Say true or false." }, { status: 400 });
  const isPublic = await setShared((await params).slug, body.isPublic);
  return isPublic === null ? Response.json({ error: "This one can't be shared." }, { status: 404 }) : Response.json({ isPublic });
}
