"use client";

import { useState } from "react";
import type { RunView } from "@/lib/view";
import { Checks } from "./checks";
import { Code, TestOutput } from "./code";
import { Source } from "./shell";
import { TakeGift } from "./take-gift";
import { ShareToggle } from "./share-toggle";
import { Unwrap } from "./unwrap";
import { Wish } from "./wish";

export function Gift({ run }: { run: RunView }) {
  const [opened, setOpened] = useState(false);
  const result = run.result;

  return (
    <article className="run">
      <Unwrap
        run={run}
        openLabel="Open this gift"
        tag={`For ${run.repo}`}
        onOpened={() => setOpened(true)}
        intro={
          <>
            <Wish text={run.wish} />
            <Source repo={run.repo} sha={run.commitSha} recorded={run.isRecorded} />
          </>
        }
      />

      {opened && result && (
        <div className="details">
          <TakeGift slug={run.slug} sha={run.commitSha} hasPatch={!!result.patch} />

          <section aria-labelledby="outputs">
            <h2 id="outputs">The same test, before and after</h2>
            <div className="pair">
              <TestOutput result="FAIL" when="before the fix" text={result.redOutput} />
              <TestOutput result="PASS" when="after the fix" text={result.greenOutput} />
            </div>
            {result.testCode && (
              <details>
                <summary>Read the test{result.testPath ? <code>{result.testPath}</code> : null}</summary>
                <Code text={result.testCode} label="The test's code" />
              </details>
            )}
          </section>

          <section aria-labelledby="gate">
            <h2 id="gate">The proof</h2>
            <Checks checks={result.checks} />
            {!!result.nearby?.length && (
              <details>
                <summary>{result.nearby.length} nearby things that stayed the same</summary>
                <ul className="nearby">{result.nearby.map((c, i) => <li key={i}>{c.about}</li>)}</ul>
              </details>
            )}
            {result.baseline && (
              <p>
                {result.baseline.before === 0
                  ? "The repo had no passing tests of its own to compare against."
                  : `${result.baseline.before} of the repo's own tests passed before the fix, and ${result.baseline.after} of them still pass after it.`}
              </p>
            )}
            {result.seconds !== null && <p className="muted">The whole run took {Math.round(result.seconds)} seconds.</p>}
          </section>

          {!run.isRecorded && <ShareToggle slug={run.slug} initial={run.isPublic} />}
        </div>
      )}
    </article>
  );
}
