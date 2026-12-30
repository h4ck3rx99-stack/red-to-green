// Previews with sample data. They don't exist in production.
import { notFound } from "next/navigation";
import { Landing } from "@/components/landing";
import { RunScreen } from "@/components/run-screen";
import { Shell } from "@/components/shell";
import { sampleRuns, sampleWall } from "@/lib/sample-runs";

export default async function Preview({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (process.env.NODE_ENV === "production") notFound();
  if (kind === "landing") return <Landing sample gift={{ ...sampleRuns.gift, isRecorded: true }} wall={sampleWall} />;
  if (kind === "landing-empty") return <Landing sample gift={null} wall={{ counts: { runs: 0, gifts: 0, coal: 0 }, shared: [] }} />;
  if (kind !== "gift" && kind !== "coal" && kind !== "running") notFound();
  return (
    <Shell sample>
      <RunScreen initial={sampleRuns[kind]} live={false} />
    </Shell>
  );
}
