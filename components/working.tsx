"use client";

import { useEffect, useState } from "react";
import type { RunView } from "@/lib/view";
import { Source } from "./shell";
import { Wish } from "./wish";

const clock = (ms: number) => {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

/** Runs stop themselves at 4 minutes, so well past that something has gone wrong. */
const TOO_LONG = 6 * 60_000;

export function Working({ run, offline, live }: { run: RunView; offline: boolean; live: boolean }) {
  const start = Date.parse(run.createdAt);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [live]);
  const waited = now === null ? null : now - start;

  return (
    <article className="run">
      <Wish text={run.wish} />
      <Source repo={run.repo} sha={run.commitSha} recorded={run.isRecorded} />

      <section className="working" aria-labelledby="steps-title">
        <div className="working-head">
          <h2 id="steps-title">{run.status === "queued" ? "Waiting for a free workbench" : "In the workshop"}</h2>
          {waited !== null && <span className="clock" aria-hidden="true">{clock(waited)}</span>}
        </div>
        {run.events.length > 0 ? (
          <ol className="steps">
            {run.events.map((event, i) => (
              <li key={event.id} aria-current={i === run.events.length - 1 ? "step" : undefined}>
                <span className="step-time">{clock(Date.parse(event.at) - start)}</span>
                <span>{event.message}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p>Your wish is in. The first step will show up here.</p>
        )}
        {offline && <p className="problem">The connection dropped. Your run is still going, and this page keeps trying to catch up.</p>}
        {waited !== null && waited > TOO_LONG && (
          <p className="problem">This is taking longer than it should, so the run may have stopped. You can <a href="/#wish">make the wish again</a>.</p>
        )}
      </section>
      <p className="muted">A run takes up to 4 minutes. This page has its own private link, so you can close it and come back.</p>
    </article>
  );
}
