#!/bin/bash
# Build the UAT preview: /tandem/preview/ serves this branch's index.html against the test board data/uat-board.json
# (in the tasks repo), with a Feedback button. Run from the repo root, then commit preview/index.html.
set -euo pipefail
cd "$(dirname "$0")/.."
cp index.html preview/index.html
echo "preview/index.html built from $(git rev-parse --short HEAD)$(git diff --quiet index.html || echo '+changes')"
