"use client";

import { useEffect } from "react";
import { Shell } from "@/components/shell";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <Shell>
      <div className="message">
        <h1>This page didn&apos;t load.</h1>
        <p>The problem is on our side. If you had a run going, it carries on without this page.</p>
        <button type="button" className="button" onClick={() => retry()}>Try again</button>
      </div>
    </Shell>
  );
}
