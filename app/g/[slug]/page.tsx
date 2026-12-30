import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RunScreen } from "@/components/run-screen";
import { Shell } from "@/components/shell";
import { getRun } from "@/lib/runs";

// The link is the only key to this page, so search engines stay out.
export const metadata: Metadata = {
  title: "A wish on Red to Green",
  robots: { index: false, follow: false },
};

export default async function RunPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const run = await getRun(slug);
  if (!run) notFound();
  return (
    <Shell>
      <RunScreen key={run.slug} initial={run} />
    </Shell>
  );
}
