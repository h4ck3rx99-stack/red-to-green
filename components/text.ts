// Small helpers that pick real lines out of a run. They never write new ones.

export const shortSha = (sha: string) => sha.slice(0, 7);

const SAFE_REPO = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;

/** A GitHub link, but only when the parts look like a repo and a commit. */
export function githubUrl(repo: string, sha?: string | null): string | null {
  if (!SAFE_REPO.test(repo)) return null;
  return `https://github.com/${repo}${sha && /^[0-9a-f]{7,64}$/i.test(sha) ? `/commit/${sha}` : ""}`;
}

const filled = (text: string) => text.split("\n").filter((line) => line.trim() !== "");

/** The lines where pytest says what went wrong, or the end of the output. */
export function redLines(output: string, max = 4): string[] {
  const lines = filled(output);
  const errors = lines.filter((line) => /^E\s/.test(line));
  return errors.length > 0 ? errors.slice(0, max) : lines.slice(-max);
}

/** pytest's closing summary, without the row of = signs around it. */
export const greenLines = (output: string): string[] =>
  filled(output).slice(-1).map((line) => line.replace(/^=+ | =+$/g, ""));

export type DiffLine = { kind: "file" | "hunk" | "add" | "remove" | "same"; text: string };

/** Reads a unified diff. Hunk sizes are counted, so a removed "-- x" line isn't mistaken for a header. */
export function readDiff(diff: string): DiffLine[] {
  const out: DiffLine[] = [];
  let before = 0;
  let after = 0;
  let oldName = "";
  for (const line of diff.replace(/\n$/, "").split("\n")) {
    if (before > 0 || after > 0) {
      const text = line.slice(1);
      if (line.startsWith("+")) after--, out.push({ kind: "add", text });
      else if (line.startsWith("-")) before--, out.push({ kind: "remove", text });
      else if (!line.startsWith("\\")) before--, after--, out.push({ kind: "same", text });
      continue;
    }
    const hunk = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/.exec(line);
    if (hunk) {
      before = Number(hunk[1] ?? 1);
      after = Number(hunk[2] ?? 1);
      out.push({ kind: "hunk", text: line });
    } else if (line.startsWith("--- ")) oldName = line.slice(4).replace(/^a\//, "");
    else if (line.startsWith("+++ ")) {
      const name = line.slice(4).replace(/^b\//, "");
      out.push({ kind: "file", text: name === "/dev/null" ? `${oldName} (deleted)` : name });
    }
  }
  return out;
}
