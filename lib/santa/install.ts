// Step 3. Install the project from its own files, plus pytest.

import { PYTHON, REPO, type Workshop } from "./workshop";
import { Coal } from "./types";

const CAP_MS = 75_000;

// Runs inside the sandbox. $1 is the Python of a fresh virtual environment.
const SCRIPT = `
set -e
export UV_LINK_MODE=copy
uv venv --quiet --python 3.12 "$(dirname "$(dirname "$1")")"
pip() { uv pip install --python "$PYTHON" "$@"; }
PYTHON=$1
for f in requirements.txt requirements-dev.txt requirements-test.txt requirements/dev.txt requirements/test.txt; do
  if [ -f "$f" ]; then pip -r "$f"; fi
done
if [ -f setup.py ] || { [ -f pyproject.toml ] && grep -qE '^\\[(project|build-system)\\]' pyproject.toml; }; then
  pip -e ".[test,tests,testing,dev]" || pip -e .
fi
for g in test tests dev; do
  if [ -f pyproject.toml ] && grep -qE '^\\[dependency-groups\\]' pyproject.toml; then pip --group "$g" || true; fi
done
"$PYTHON" -c 'import pytest' 2>/dev/null || pip pytest
`;

export async function install(shop: Workshop): Promise<void> {
  const ran = await shop.run("bash", ["-c", SCRIPT, "install", PYTHON], { capMs: CAP_MS, cwd: REPO });
  if (ran.timedOut) throw new Coal("The project took too long to install.", ran.output);
  if (ran.code !== 0) throw new Coal("The project wouldn't install.", ran.output);
  await shop.goOffline();
}

