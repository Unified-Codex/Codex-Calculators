#!/usr/bin/env bash
# Called only after a scheduled catalog build produced a real change.
set -euo pipefail
python3 scripts/test_catalogs.py
npm run check
npm ci --no-audit --no-fund --ignore-scripts
npx playwright install --with-deps chromium
node scripts/browser.mjs
node scripts/production.mjs
node scripts/browser.mjs --dist
# The tests must exercise the exact tracked files about to be committed.
git diff --exit-code --quiet
