// Step 3. Install the project from its own files, plus pytest.

import { PYTHON, REPO, type Workshop } from "./workshop";
import { Coal } from "./types";

const CAP_MS = 75_000;

// Runs inside the sandbox. $1 is the Python of a fresh virtual environment.
const SCRIPT = `
set -e
last=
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
# Many projects never list what their tests need. Let pytest name the missing package, and add it.
for try in 1 2 3 4 5; do
  missing=$(PYTHONDONTWRITEBYTECODE=1 timeout 12 "$PYTHON" -m pytest --collect-only -q -p no:cacheprovider -o addopts= 2>&1 | sed -nE "s/.*ModuleNotFoundError: No module named '([A-Za-z0-9_]+).*/\\1/p" | head -1 || true)
  case "$missing" in
    "" | "$last") break ;;
    yaml) name=pyyaml ;;
    dateutil) name=python-dateutil ;;
    bs4) name=beautifulsoup4 ;;
    PIL) name=pillow ;;
    *) name=$missing ;;
  esac
  last=$missing
  pip "$name" || break
done
`;

export async function install(shop: Workshop): Promise<void> {
  const ran = await shop.run("bash", ["-c", SCRIPT, "install", PYTHON], { capMs: CAP_MS, cwd: REPO });
  if (ran.timedOut) throw new Coal("The project took too long to install.", ran.output);
  if (ran.code !== 0) throw new Coal("The project wouldn't install.", ran.output);
  await shop.goOffline();
}

