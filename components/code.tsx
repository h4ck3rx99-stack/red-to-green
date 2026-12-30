import { readDiff } from "./text";

/** Untrusted text. It scrolls inside itself, and a keyboard can scroll it too. */
export function Code({ text, label }: { text: string; label: string }) {
  return (
    <pre className="code" tabIndex={0} role="region" aria-label={label}>
      {text}
    </pre>
  );
}

/** Test output with its result spelled out. The only place besides the unwrap that uses red and green. */
export function TestOutput({ result, when, text }: { result: "FAIL" | "PASS"; when: string; text: string | null }) {
  return (
    <figure className="output" data-result={result}>
      <figcaption>
        <strong>{result}</strong> <span>{when}</span>
      </figcaption>
      {text ? <Code text={text} label={`${result}, ${when}: test output`} /> : <p className="output-none">No output was saved.</p>}
    </figure>
  );
}

const SIGN = { add: "+", same: " " };

/** Added and removed lines are told apart by sign, weight and paper, because red and green belong to tests. */
export function Diff({ diff, label = "The fix, as a diff" }: { diff: string; label?: string }) {
  const lines = readDiff(diff);
  if (lines.length === 0) return <Code text={diff} label={label} />;
  return (
    <div className="code diff" tabIndex={0} role="region" aria-label={label}>
      <div className="diff-lines">
        {lines.map((line, i) => (
          <div key={i} className={`diff-${line.kind}`}>
            {line.kind === "file" || line.kind === "hunk" ? (
              line.text
            ) : line.kind === "remove" ? (
              <>- {/^\s*/.exec(line.text)![0]}<del>{line.text.trimStart()}</del></>
            ) : (
              `${SIGN[line.kind]} ${line.text}`
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
