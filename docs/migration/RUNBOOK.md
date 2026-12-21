# Unified Tools release and recovery

## Hold point

Verify the [deployment record](README.md) and current releases. The owner approved 9.6.0 and the original 10.0.0 launch at 84e651d separately. Later production releases require their own approval. Preserve the existing domain bindings, GitHub schedules, Supabase project, OAuth callback, Durable Objects, KV, signing keys and player data.

Cloudflare serves the app at [unified-tools.com](https://unified-tools.com/). The www host and GitHub Pages filter old links before forwarding. Retain only public tool routes, mode selectors and validated setup fragments. Never carry authentication material in a redirect.

## Reproduce

1. Compare the tested source to actual main. Bring any later changes, including catalog-only releases, into the isolated branch. Check workflow triggers and Cloudflare branch controls before pushing. Require the complete suite on the final commit. Never force a branch update.
2. Run `npm ci --no-audit --no-fund --ignore-scripts`, install Chromium with Playwright and use Python with beautifulsoup4 4.14.3 as in the release workflow. Run `npm run check`, `npm test`, `npm run production`, `python3 scripts/test_catalogs.py` and the exact account workflow including the headed browser at 4096×2400, Worker runtime and dry runs. Require the relevant Portau and coin jobs.
3. Run the [hosting checks](../../.github/workflows/migration.yml), including the production root against workerd, the www relay, same-version catalog updates, recovery and the old installation handoff. Run `node hosting/build-redirect.mjs`, `node hosting/check-redirect.mjs` and `node hosting/browser-redirect.mjs` after the source and browser fixtures are built. Use an approved test identity for any real sign-in.
4. Test signed-out and signed-in use at 393×900, 1440×900 and 3840×2160. Check shared links, saved preferences, conflicts, refresh, offline startup, Portau reconnects and notification controls.

### Temporary preview

Use only the `unified-tools-check` Worker with repository root, branch `staging/unified-tools`, branch previews disabled, and no custom domain. Fast-forward this separate ref only after all applicable jobs are green for the same commit. The build runs `npm ci --ignore-scripts --no-audit --no-fund`. Its deploy command checks for the exact staging branch before invoking `node hosting/deploy-preview.mjs`. The script verifies Cloudflare's branch and SHA, builds the restricted target, checks the public file list and deploys only `dist/` with the preview config.

This is a temporary automated preview. Every path needs the build's random authorization value. Only a digest and expiration go into the Worker. The build compares the responses to the local files, verifies that unauthorized requests are denied and then discards its access. The maximum window is nine minutes from the start of deployment. Never publish access values or add a wildcard Worker hostname to a service. A later 404 is intentional. The hosted preview has no live provider access. Data races, sign-in and notification delivery are exercised with isolated fixtures.

Cloudflare's [static asset limits](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) apply. The check enforces fewer than 20,000 files and at most 25 MiB each. The preview runs code on every request. The public design uses asset-first delivery except for the root rewrite and a separate www relay. Check free request and build budgets before rollout. The observed account usage during review was 1,502 of 100,000 requests that day.

## Approved release

1. Check the tested SHA, current main, Worker build references, active versions, quotas, TLS and rollback identifiers. Use a non-forced update with the expected branch head. Keep the existing service bindings.
2. With `UNIFIED_TOOLS_LIVE` enabled, the release workflow waits for verification, account and hosting checks. Before advancing `hosting/unified-tools`, `deploy-root` runs `node hosting/verify-live.mjs account`. This anonymous OPTIONS check confirms the separate account Worker accepts the signed-in load headers from the root site. Keep this support for installed clients across rollbacks. Confirm the job then verified the public files, service worker, catalogs and visit totals. The plain-text `offline-shell.txt` must match the final pinned `index.html` byte for byte. A worker uses it only to recover a changed copy of the same release and checks its digest before caching. An unchanged ref does not start another Cloudflare build.
3. The `publish` job checks both refs again before publishing only `redirect-dist/` to GitHub Pages. Confirm the deployed redirect, replacement worker and optional [Stop old alerts](https://unified-codex.github.io/Codex-Calculators/stop-alerts.html) utility. A skipped job is no proof of deployment. Test an old bookmark and a shared setup in a browser.
4. Check real alerts on a consenting device when available. Distinguish provider acceptance, receipt and visible display. Verify that an old-site opt-out leaves new alerts and other devices intact.

## Search pages

Check the [localized search matrix](../../README.md#localized-search-pages) against the production root. The private backing paths under `/_search/` must return 404 on direct requests. Only approved combinations from the URL registry can select those static files. Preserve the public route allowlist in both relays and the identical frame cache key across languages. The root manifest also checks the public sitemap and English, Arabic and Traditional Chinese examples. Inspect those URLs in Search Console after publication. Indexing takes a separate Google crawl.

## Incident response

1. Pause the affected deployment trigger and record failing versions. Preserve open tabs with unsynced edits. Never clear player storage, database rows, signing keys or all service workers as a troubleshooting step.
2. For backend failures restore the last compatible Worker with the same bindings. For frontend failures restore the last working code in a new commit, preserve catalog changes and increase the cache version above every published version. Keep the redirect separate from the app.
3. Run the release suite and recovery rehearsal again. After approval, verify the corrected deployment, cloud revisions, offline reopening, old URLs and alert delivery. Report any unresolved device checks.
