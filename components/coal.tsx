import Link from "next/link";
import type { RunView } from "@/lib/view";
import { Checks } from "./checks";
import { Code } from "./code";
import { Source } from "./shell";

function Lump() {
  return (
    <svg className="lump" viewBox="0 0 220 170" aria-hidden="true">
      <ellipse cx="112" cy="150" rx="88" ry="10" fill="#1d1a16" opacity=".16" />
      <path fill="#24211e" d="M28 112 L44 62 L86 28 L138 22 L184 58 L198 108 L170 146 L92 152 L46 140 Z" />
      <path fill="#3a3632" d="M44 62 L86 28 L100 70 L62 92 Z" />
      <path fill="#54504a" d="M86 28 L138 22 L144 58 L100 70 Z" />
      <path fill="#2f2b28" d="M138 22 L184 58 L150 88 L144 58 Z" />
      <path fill="#1a1816" d="M184 58 L198 108 L160 118 L150 88 Z" />
      <path fill="#45413c" d="M100 70 L144 58 L150 88 L122 112 L92 104 Z" />
      <path fill="#2a2724" d="M62 92 L100 70 L92 104 L70 126 Z" />
      <path fill="#1f1c1a" d="M28 112 L44 62 L62 92 L70 126 L46 140 Z" />
      <path fill="#33302c" d="M92 104 L122 112 L128 150 L92 152 L70 126 Z" />
      <path fill="#151312" d="M122 112 L150 88 L160 118 L170 146 L128 150 Z" />
      <path fill="none" stroke="#8a857c" strokeWidth="1.5" strokeLinecap="round" d="M88 30 L136 24 M102 71 L142 60" />
    </svg>
  );
}

export function Coal({ run }: { run: RunView }) {
  const result = run.result;
  const reasons = result?.coalReasons ?? [];
  return (
    <article className="run">
      <div className="coal-top">
        <Lump />
        <div className="note">
          <h1>It&apos;s coal this time.</h1>
          {reasons.length > 0 ? (
            reasons.map((reason) => <p key={reason} className="reason">{reason}</p>)
          ) : (
            <p className="reason">This run ended without saving a reason.</p>
          )}
          <p>No proof, no gift. Nothing in the repo was changed.</p>
        </div>
      </div>

      <div className="details">
        <section aria-labelledby="wished">
          <h2 id="wished">The wish</h2>
          <p className="explanation">{run.wish}</p>
          <Source repo={run.repo} sha={run.commitSha} recorded={run.isRecorded} />
        </section>

        {result && result.tried.length > 0 && (
          <section aria-labelledby="tried">
            <h2 id="tried">What was tried</h2>
            <ol className="tried">{result.tried.map((step, i) => <li key={i}>{step}</li>)}</ol>
            {result.seconds !== null && <p className="muted">The whole run took {Math.round(result.seconds)} seconds.</p>}
          </section>
        )}

        {result?.lastOutput && (
          <section aria-labelledby="last">
            <h2 id="last">The last useful output</h2>
            <Code text={result.lastOutput} label="Last useful output" />
          </section>
        )}

        {result && result.checks.length > 0 && (
          <section aria-labelledby="gate">
            <h2 id="gate">How it did against the rules</h2>
            <p>A gift needs all of these. Rules this run never reached aren&apos;t listed.</p>
            <Checks checks={result.checks} />
          </section>
        )}

        <section aria-labelledby="again">
          <h2 id="again">Try another wish</h2>
          <p>Wishes work best when they name one thing that goes wrong and what should happen instead.</p>
          <Link className="button" href="/#wish">Make another wish</Link>
        </section>
      </div>
    </article>
  );
}
