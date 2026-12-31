import Link from "next/link";
import { MAX_FILES, MAX_LINES } from "@/lib/santa/gate";
import type { RunView, Wall } from "@/lib/view";
import { Shell, Source } from "./shell";
import { Unwrap } from "./unwrap";
import { WishForm } from "./wish-form";

const RULES = [
  {
    when: "Before the fix",
    rules: ["A new test fails, twice in a row.", "It fails because of your bug, not because the test itself is broken."],
  },
  {
    when: "The fix",
    rules: [
      "The test stays exactly the same, down to the last character.",
      "The fix can't touch tests, test settings or dependencies.",
      `The fix stays small: ${MAX_FILES} files and ${MAX_LINES} lines at most.`,
    ],
  },
  {
    when: "After the fix",
    rules: ["The same test passes, twice in a row.", "Every test that passed before still passes."],
  },
];

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

export function Landing({
  gift,
  wall,
  failed = false,
  sample = false,
}: {
  gift: RunView | null;
  wall: Wall | null;
  /** The recorded gift couldn't be loaded, which isn't the same as there being none. */
  failed?: boolean;
  sample?: boolean;
}) {
  const headline = <h1>Secret Santa for code, where every bug fix has to come with proof.</h1>;
  const counts = wall
    ? [
        wall.counts.runs > 0 && plural(wall.counts.runs, "wish made", "wishes made"),
        wall.counts.gifts > 0 && plural(wall.counts.gifts, "gift", "gifts"),
        wall.counts.coal > 0 && plural(wall.counts.coal, "lump of coal", "lumps of coal"),
      ].filter((count) => count !== false)
    : [];

  return (
    <Shell sample={sample}>
      <section className="hero">
        {gift ? (
          <Unwrap
            run={gift}
            openLabel="Open a gift"
            tag={gift.wish}
            intro={headline}
            after={
              <div className="parcel-foot">
                <Source repo={gift.repo} sha={gift.commitSha} recorded={gift.isRecorded} />
                <Link href={`/g/${encodeURIComponent(gift.slug)}`}>See the full gift</Link>
              </div>
            }
          />
        ) : (
          <div className="hero-empty">
            {headline}
            <p>
              {failed
                ? "The recorded gift couldn't be loaded. Refresh the page to try again."
                : "No gift has been recorded yet, so there's nothing to open here. You can still make a wish."}
            </p>
            <a className="button" href="#wish">Make your own wish</a>
          </div>
        )}
      </section>

      <section className="band" id="wish" aria-labelledby="wish-title">
        <div className="split">
          <div>
            <h2 id="wish-title">Make your own wish</h2>
            <p>Pick a repo and describe one bug you wish was gone. You&apos;ll get a gift if the fix can be proven, and coal if it can&apos;t.</p>
            <p className="muted">
              It works with public GitHub repos in Python, tested with pytest. A run takes up to 4 minutes. Parts of the repo are sent to
              an AI model, and its code runs on a throwaway machine.
            </p>
          </div>
          <WishForm />
        </div>
      </section>

      <section className="band" aria-labelledby="proof-title">
        <h2 id="proof-title">How the proof works</h2>
        <p className="lede">Eight rules decide, and they&apos;re plain code. The AI doesn&apos;t get a vote. Miss one and it&apos;s coal.</p>
        <div className="rules">
          {RULES.map((group) => (
            <div key={group.when}>
              <h3>{group.when}</h3>
              <ul>{group.rules.map((rule) => <li key={rule}>{rule}</li>)}</ul>
            </div>
          ))}
        </div>
      </section>

      <section className="band" aria-labelledby="wall-title">
        <h2 id="wall-title">The wall</h2>
        {counts.length > 0 && <p className="counts">{counts.join(", ")}.</p>}
        {wall && wall.shared.length > 0 ? (
          <ul className="wall">
            {wall.shared.map((gift) => (
              <li key={gift.slug}>
                <Link href={`/g/${encodeURIComponent(gift.slug)}`}>
                  <span className="wall-wish">{gift.wish}</span>
                  <span className="wall-repo">{gift.repo}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">
            {wall ? "Nobody has shared a gift yet. Gifts stay private unless their owner puts them here." : "The wall couldn't be loaded. Refresh the page to try again."}
          </p>
        )}
      </section>
    </Shell>
  );
}
