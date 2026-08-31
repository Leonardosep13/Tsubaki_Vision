#!/usr/bin/env bash
# tensorflow[and-cuda]'s pip wheels aren't on the loader path by default; add them.
set -euo pipefail

SITE_PACKAGES="$(python -c "import site; print(site.getsitepackages()[0])")"
NVIDIA_LIBS="$(find "$SITE_PACKAGES/nvidia" -maxdepth 2 -type d -name lib 2>/dev/null | tr '\n' ':')"
export LD_LIBRARY_PATH="${NVIDIA_LIBS}${LD_LIBRARY_PATH:-}"

exec "$@"
