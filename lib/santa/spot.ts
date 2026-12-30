// Step 5. Find the spot: choose which code the model gets to read.
// No model call. Files are cut into whole functions, scored by how well they match the wish, and packed
// into a fixed size. Once a test has failed, the functions it really ran come first.

import { Coal } from "./types";
import { KIT, PYTHON, type Workshop } from "./workshop";

const MAX_CONTEXT = 30_000;

export const FINDER = `
import ast, collections, json, math, os, re, subprocess, sys

wish, limit, ran_file, out = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4]
names = subprocess.run(["git", "ls-files", "-z"], capture_output=True, check=True).stdout.decode("utf-8", "replace").split("\\0")
names = [n for n in names if n and os.path.isfile(n) and not os.path.islink(n)]
ran = {}
if ran_file:
    with open(ran_file, encoding="utf-8") as f:
        for path, line in json.load(f):
            ran.setdefault(path, set()).add(line)

COMMON = set("the and for that this with when should would from have has are was were not but can cannot does into its it wish bug gone please always is in of to an as at be by if on or so do my me we no than then too very just now right same both all any get gets give gives return returns raises call calls value import def self none true false".split())


def tokens(text):
    found = []
    for word in re.findall(r"[A-Za-z_][A-Za-z0-9_]*", text):
        found.append(word.lower())
        parts = [p.lower() for p in re.findall(r"[A-Z]+(?![a-z])|[A-Z]?[a-z]+", word)]
        if len(parts) > 1:
            found.extend(parts)
    return [w[:-1] if len(w) > 4 and w.endswith("s") else w for w in found if len(w) > 1]


words = {w for w in tokens(wish) if w not in COMMON}


def is_test(n):
    b = os.path.basename(n).lower()
    dirs = n.lower().split("/")[:-1]
    return b.startswith("test") or b.endswith("_test.py") or b == "conftest.py" or "tests" in dirs or "test" in dirs


# A unit is one function, one method, or one run of other statements.
units = []


def add(path, name, start, end, lines, kind):
    text = "\\n".join(lines[start - 1:end])
    if text.strip():
        units.append({"path": path, "name": name, "start": start, "end": end, "text": text, "kind": kind, "words": collections.Counter(tokens(text))})


def first_line(node):
    return min([node.lineno] + [d.lineno for d in getattr(node, "decorator_list", [])])


def cut(path, body, lines, prefix, start, end):
    """Split a module or class body into units that cover every line from start to end."""
    at = start
    for node in body:
        if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            # Long tables get their own unit, so they can't crowd out their neighbours.
            if node.end_lineno - node.lineno > 25:
                if node.lineno > at:
                    add(path, prefix, at, node.lineno - 1, lines, "code")
                add(path, prefix, node.lineno, node.end_lineno, lines, "code")
                at = node.end_lineno + 1
            continue
        begin = first_line(node)
        if begin > at:
            add(path, prefix, at, begin - 1, lines, "code")
        name = prefix + node.name
        if isinstance(node, ast.ClassDef) and node.end_lineno - begin > 40:
            cut(path, node.body, lines, name + ".", begin, node.end_lineno)
        else:
            add(path, name, begin, node.end_lineno, lines, "def")
        at = node.end_lineno + 1
    if at <= end:
        add(path, prefix, at, end, lines, "code")


for n in names:
    if not n.endswith(".py") or os.path.getsize(n) > 1_000_000:
        continue
    with open(n, encoding="utf-8", errors="replace") as f:
        text = f.read()
    lines = text.split("\\n")
    try:
        cut(n, ast.parse(text).body, lines, "", 1, len(lines))
    except (SyntaxError, ValueError, RecursionError):
        if len(text) < 8000:
            add(n, "", 1, len(lines), lines, "code")

in_units, in_paths = collections.Counter(), collections.Counter()
for u in units:
    in_units.update(set(u["words"]) & words)
paths = {u["path"] for u in units}
path_words = {p: set(tokens(p.replace("/", " ").replace(".py", ""))) for p in paths}
for p in paths:
    in_paths.update(path_words[p] & words)
rare = {w: math.log(1 + len(units) / (1 + in_units[w])) for w in words}
rare_path = {w: math.log(1 + len(paths) / (1 + in_paths[w])) for w in words}

called = collections.Counter()
for u in units:
    u["ran"] = u["kind"] == "def" and any(u["start"] <= line <= u["end"] for line in ran.get(u["path"], ()))
    if u["ran"]:
        called.update(set(re.findall(r"[A-Za-z_][A-Za-z0-9_]*", u["text"])))

for u in units:
    own = set(tokens(u["name"].split(".")[-1])) if u["kind"] == "def" else set()
    score = sum(rare[w] * (min(u["words"][w], 3) + (4 if w in own else 0)) for w in words if u["words"][w])
    score /= 1 + len(u["text"]) / 6000
    score += sum(3 * rare_path[w] for w in path_words[u["path"]] & words)
    if is_test(u["path"]):
        score *= 0.35
    elif u["ran"]:
        score += 1000
    elif u["kind"] == "code" and ran:
        # Constants and tables that the executed code uses, such as patterns defined at the top of a file.
        set_here = re.findall(r"^\\s*([A-Za-z_][A-Za-z0-9_]*)\\s*(?::[^=\\n]+)?=", u["text"], re.M)
        if u["path"] in ran and any(called[name] for name in set_here):
            score += 500
    u["score"] = score

chosen, total, tests_total = [], 0, 0
for u in sorted(units, key=lambda u: (-u["score"], u["path"], u["start"])):
    size = len(u["text"]) + 60
    if u["score"] <= 0:
        break
    # Once we know what ran, the rest is only background.
    if ran and u["score"] < 500 and total + size > limit * 0.4:
        continue
    if is_test(u["path"]):
        if ran or tests_total + size > limit * 0.15:
            continue
        tests_total += size
    if total + size > limit:
        # One very long piece may still be worth reading in part.
        if limit - total > 4000 and u["score"] >= 1000:
            u["text"] = u["text"][: limit - total - 200] + "\\n[... the rest of this is left out ...]"
            size = len(u["text"])
        else:
            continue
    chosen.append(u)
    total += size

files = []
for path in dict.fromkeys(u["path"] for u in chosen):
    parts, at = [], 1
    for u in sorted((u for u in chosen if u["path"] == path), key=lambda u: u["start"]):
        if u["start"] > at:
            hidden = [v["name"] for v in units if v["path"] == path and v["kind"] == "def" and at <= v["start"] < u["start"]]
            parts.append(f"[... lines {at}-{u['start'] - 1} left out{': ' + ', '.join(hidden)[:300] if hidden else ''} ...]")
        parts.append(u["text"])
        at = u["end"] + 1
    files.append({"path": path, "content": "\\n".join(parts)})
with open(out, "w", encoding="utf-8") as f:
    json.dump({"tree": names[:400], "files": files}, f)
`;

export type Spot = { tree: string[]; files: { path: string; content: string }[] };

/** Pass the trace of a failed test to put the code it ran first. */
export async function findSpot(shop: Workshop, wish: string, traceFile = ""): Promise<Spot> {
  await shop.write(`${KIT}/finder.py`, FINDER);
  const out = `${KIT}/spot.json`;
  const ran = await shop.run(PYTHON, ["-I", `${KIT}/finder.py`, wish, String(MAX_CONTEXT), traceFile, out], { capMs: 20_000 });
  const json = ran.code === 0 ? await shop.read(out) : null;
  if (!json) throw new Coal("I couldn't read the project's files.", ran.output);
  return JSON.parse(json) as Spot;
}

/** What the model sees. The markers make it clear that everything inside is data. */
export function describeSpot(spot: Spot, wish: string): string {
  const files = spot.files.map((f) => `<file path=${JSON.stringify(f.path)}>\n${f.content}\n</file>`).join("\n");
  return `<wish>\n${wish}\n</wish>\n<file_tree>\n${spot.tree.join("\n").slice(0, 3000)}\n</file_tree>\n${files}`;
}
