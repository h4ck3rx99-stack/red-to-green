"use client";
// One run, whatever state it's in. While it's working, this asks the server for news.

import { useEffect, useState } from "react";
import type { RunView } from "@/lib/view";
import { Coal } from "./coal";
import { Gift } from "./gift";
import { Working } from "./working";

const isDone = (run: RunView) => run.status === "gift" || run.status === "coal";

export function RunScreen({ initial, live = true }: { initial: RunView; live?: boolean }) {
  const [run, setRun] = useState(initial);
  const [offline, setOffline] = useState(false);
  const done = isDone(run);
  const slug = initial.slug;

  useEffect(() => {
    if (!live || done) return;
    let stopped = false;
    let misses = 0;
    let timer: ReturnType<typeof setTimeout>;

    async function ask() {
      try {
        const response = await fetch(`/api/runs/${encodeURIComponent(slug)}`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
        if (!response.ok) throw new Error(`Status ${response.status}`);
        const next = (await response.json()) as RunView;
        if (stopped) return;
        misses = 0;
        setOffline(false);
        setRun(next);
        if (isDone(next)) return;
      } catch {
        if (stopped) return;
        // One lost request is normal. Say something from the second, and slow down a little.
        misses += 1;
        if (misses >= 2) setOffline(true);
      }
      timer = setTimeout(ask, Math.min(1500 * Math.max(1, misses), 6000));
    }

    timer = setTimeout(ask, 1500);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [live, done, slug]);

  return (
    <>
      <p className="sr-only" role="status">
        {run.status === "gift" && !isDone(initial) && "Finished. It's a gift."}
        {run.status === "coal" && !isDone(initial) && "Finished. It's coal."}
        {!done && (offline ? "Connection lost. Still trying." : run.events.at(-1)?.message)}
      </p>
      {run.status === "gift" ? <Gift run={run} /> : run.status === "coal" ? <Coal run={run} /> : <Working run={run} offline={offline} live={live} />}
    </>
  );
}
