#!/usr/bin/env bash
# Assert the catalog parent and tracked paths before promoting the verified commit.
set -euo pipefail
test "$(git rev-parse HEAD)" = "$TESTED_SHA"
test "$(git rev-parse HEAD^)" = "$GITHUB_SHA"
git diff --exit-code HEAD^ HEAD -- . ':!data/drops.json' ':!data/loadouts.json' ':!data/riven-stats-and-weapons.js'
git push origin HEAD:refs/heads/main
