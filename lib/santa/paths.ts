// Which files the fix may touch.

const CONFIG = new Set([
  "conftest.py", "pytest.ini", ".pytest.ini", "pytest.toml", ".pytest.toml", "tox.ini", "noxfile.py",
  "setup.cfg", "setup.py", "pyproject.toml", "pipfile", "environment.yml", "environment.yaml",
]);

/** Tests, pytest config and dependency files. A fix may never touch these. */
export function isProtected(path: string): boolean {
  const parts = path.toLowerCase().split("/");
  const name = parts.at(-1)!;
  return (
    parts.slice(0, -1).some((dir) => dir === "test" || dir === "tests") ||
    /^test_.*\.py$|_test\.py$|^tests?\.py$/.test(name) ||
    /^(requirements|constraints).*\.(txt|in)$/.test(name) ||
    name.endsWith(".lock") ||
    CONFIG.has(name)
  );
}

/** A plain relative path inside the repo. Symlinks are checked in the sandbox. */
export function isSafePath(path: string): boolean {
  return (
    path.length > 0 &&
    path.length < 300 &&
    !/[\u0000-\u001f\\:]/.test(path) &&
    path.split("/").every((part) => part !== "" && part !== "." && part !== ".." && part.toLowerCase() !== ".git")
  );
}
