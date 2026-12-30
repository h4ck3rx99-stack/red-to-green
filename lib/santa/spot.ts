// Step 5. Find the spot: choose which files the model gets to read.
// Simple word matching, no model call. The total is capped, and symlinks are skipped.

import { Coal } from "./types";
import { KIT, PYTHON, type Workshop } from "./workshop";

const MAX_CONTEXT = 40_000;
const MAX_FILE = 12_000;

const FINDER = `
import json, os, re, subprocess, sys

wish, max_total, max_file, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
names = subprocess.run(["git", "ls-files", "-z"], capture_output=True, check=True).stdout.decode("utf-8", "replace").split("\\0")
names = [n for n in names if n and os.path.isfile(n) and not os.path.islink(n)]
common = set("the and for that this with when should would from have has are was were not but can cannot does doesn into its it's wish bug gone please always".split())
words = {w for w in re.findall(r"[a-z_][a-z0-9_]{2,}", wish.lower())} - common
words |= {w[:-1] for w in words if w.endswith("s") and len(w) > 4}

def is_test(n):
    b = os.path.basename(n)
    return b.startswith("test_") or b.endswith("_test.py") or "tests/" in n or n.startswith("test/")

scored = []
for n in names:
    readme = n.lower().startswith("readme")
    if not (n.endswith(".py") or readme) or os.path.getsize(n) > 400_000:
        continue
    with open(n, encoding="utf-8", errors="replace", newline="") as f:
        text = f.read()
    low = text.lower()
    score = sum(6 for w in words if w in n.lower()) + sum(min(low.count(w), 5) for w in words)
    if is_test(n) or readme:
        score *= 0.4
    scored.append((score, n, text))
scored.sort(key=lambda s: (-s[0], len(s[2]), s[1]))

def excerpt(text):
    if len(text) <= max_file:
        return text
    lines = text.split("\\n")
    keep = set(range(min(40, len(lines))))
    for i, line in enumerate(lines):
        if any(w in line.lower() for w in words):
            keep.update(range(max(0, i - 15), min(len(lines), i + 30)))
    parts, last, size = [], -1, 0
    for i in sorted(keep):
        if size + len(lines[i]) > max_file:
            break
        if i != last + 1:
            parts.append("[... lines left out ...]")
        parts.append(lines[i])
        size += len(lines[i]) + 1
        last = i
    return "\\n".join(parts)

files, total = [], 0
for score, n, text in scored:
    body = excerpt(text)
    if total + len(body) > max_total:
        continue
    files.append({"path": n, "content": body})
    total += len(body)
with open(out, "w", encoding="utf-8") as f:
    json.dump({"tree": names[:400], "files": files}, f)
`;

export type Spot = { tree: string[]; files: { path: string; content: string }[] };

export async function findSpot(shop: Workshop, wish: string): Promise<Spot> {
  await shop.write(`${KIT}/finder.py`, FINDER);
  const out = `${KIT}/spot.json`;
  const ran = await shop.run(PYTHON, ["-I", `${KIT}/finder.py`, wish, String(MAX_CONTEXT), String(MAX_FILE), out], { capMs: 15_000 });
  const json = ran.code === 0 ? await shop.read(out) : null;
  if (!json) throw new Coal("I couldn't read the project's files.", ran.output);
  return JSON.parse(json) as Spot;
}

/** What the model sees. The markers make it clear that everything inside is data. */
export function describeSpot(spot: Spot, wish: string): string {
  const files = spot.files.map((f) => `<file path=${JSON.stringify(f.path)}>\n${f.content}\n</file>`).join("\n");
  return `<wish>\n${wish}\n</wish>\n<file_tree>\n${spot.tree.join("\n").slice(0, 6000)}\n</file_tree>\n${files}`;
}
