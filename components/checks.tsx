import type { Check } from "@/lib/santa/types";

/** Gate rules in ink. Red and green stay with the tests themselves. */
export function Checks({ checks }: { checks: Check[] }) {
  return (
    <ul className="checks">
      {checks.map((check) => (
        <li key={check.rule} data-met={check.passed}>
          <strong>{check.passed ? "Met" : "Not met"}</strong>
          <span>{check.rule}</span>
        </li>
      ))}
    </ul>
  );
}
