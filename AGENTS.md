# Codex Calculators

Read this first, including when using the GitHub connector without a checkout. The only app is https://unified-tools.com/. GitHub Pages forwards old bookmarks and hosts an optional stop-alerts.html utility. Verify main, hosting/unified-tools, the active Cloudflare builds, the release checks and the public redirects before editing. Deployment records are historical. Prefer small direct GitHub updates over manual ZIP handoffs. Preserve unrelated edits.

## Verify the application and legacy links

The account Worker serves the API, OAuth redirects and legacy install metadata. Read docs/migration/README.md and docs/migration/RUNBOOK.md before changing hosting. Exercise signed-out and signed-in modes on codex/** branches from mobile through native 4K. Test old bookmarks, the retirement worker and device-specific opt-out. Run the release, account and migration workflows. Only promote the tested revision after approval. A staging build never authorizes a production release or DNS change.

Preserve the opaque signed-in frame. Only validated settings and fixed public catalogs cross its private channel. Keep account credentials, raw storage, feedback, custom audio and live snapshots out of cloud preferences. Test overlapping edits, stale tabs, duplicate alerts and sign-out. Portau opens in the current view. Its multiplayer channel uses portau-link.html. Share static caches across modes. Never cache account responses or add idle account polling.

## Find the smallest source file

| Change | Edit |
| --- | --- |
| Tools, order, English labels, scripts in dependency order | tools.json |
| Card, icon, hub, tool markup | templates/card.html, templates/icons/<id>.html, templates/home.html, templates/<id>.html |
| Page shell, global dialogs, script order | templates/shell.html |
| Startup, default page, history, lazy scripts, hide/drag | js/calculatorRouteBoot.js, js/calculatorRouter.js, js/tool-loader.js, js/homeToolPersonalizationScript.js |
| Theme and timezone | js/themes.js, js/codexTimezoneController.js, css/themes.css |
| Tool behavior | tools/<id>.js, tools/duplicate-crit.js, tools/roll-cost.js |
| Riven stats, grades, results, choices | tools/riven/stats.js, grades.js, render.js, options.js |
| Riven names, search, saved setups, sharing, copy | tools/riven.js and tools/riven/{picker,saved,dialog,codes,restore,export}.js |
| Riven base and splice tables | tools/riven/tables.js, data/riven-stats-and-weapons.js |
| Weekly task definitions | data/weekly.js |
| Shared language, individual tools, equipment | i18n/rivenI18n.js, i18n/locales/<lang>.js, i18n/tools/<id>.js, i18n/equipment.js, i18n/interface.json |
| Release, patch history, offline updates | version.js, data/patchNotesData.js, js/offline.js, templates/sw.js |
| Scheduled checks | scripts/watch_patches.py (two hours, read only), scripts/build_drop_database.py and scripts/build_loadout_catalog.py (four hours), scripts/check-refresh.sh and their workflows |
| Build, tests and deployment | scripts/{build,check,browser,production,release}.mjs and .github/workflows/verify-translations.yml |
| Pages redirects, old worker and optional alert shutdown | hosting/{build-redirect,check-redirect,browser-redirect}.mjs, hosting/retire-sw.js, stop-alerts.html, js/legacy-alerts.js, css/legacy-alerts.css |
| Account sync, conflicts, alerts and hosting | accounts/{account,identity,routes}.mjs, js/{push-controls,desktop}.js, hosting/, feedback/, .github/workflows/migration.yml |

Do not hand-edit index.html, js/registry.js or sw.js. They are ignored build outputs, along with css/bundle.css, build-assets.json, dist/ and redirect-dist/. Rebuild them. Skip data/drops.json, data/loadouts.json, embedded artwork and generated files in routine searches. Keep full file contents, large patches and logs out of chat. Print short matches or summaries. For large GitHub responses filter inside the tool before returning text. Current source in GitHub takes precedence over old ZIPs.

## Keep routine changes focused

- Start with `node scripts/context.mjs <tool>`. For a narrower answer use a section such as `riven grades`, `bounties rewards`, `loadout import`, `weekly pulses` or `offline catalogs`. The output gives source locations and a test command. Keep scripts/owners.mjs current. CI checks every anchor.
- With only the GitHub connector, pin the commit once. Read scripts/owners.mjs for the relevant section, then filter for the named functions and nearby tests before returning text. Avoid fetching whole directories. Each tool has scripts/browser/<tool>.mjs. Add --index to a context command for function line numbers. Use scripts/browser/preferences.mjs for cross-tab coverage and js/preferences.js for preference notifications.
- Edit locale sources, never i18n/generated-*.js. scripts/locale-maps.js sets dictionary precedence at build time. i18n/rivenI18n.js loads the selected language and translates changed subtrees. The worker precaches every language.
- R8 codes use RV1, R0 uses RV2, and ranks 1–7 use RV3 with an explicit rank byte. Missing rank in saved setups means R8. Preserve all three formats and run scripts/check-riven.mjs.
- For a tool fix, build and run `node scripts/browser.mjs --tool <id>`. Add `--dist` after building production to exercise the minified version. Full browser and release checks still run in CI.
- Browser failures report the tool or test phase, viewport and trace path. Read the summary first and inspect traces only when needed.
- Measure a representative change with `node scripts/context.mjs arbitrations --measure` and compare `node scripts/browser.mjs --metrics` with `node scripts/browser.mjs --tool arbitrations --metrics` against the same build. Source bytes are the upper bound if reading the entire listed set. Manifest bytes are actual default command output. For connector reads, count the UTF-8 bytes of the excerpts actually returned to the model. None of these metrics measure billing or usage limits.

## Editing rules

- Edit the AI Disclaimer only when the site owner explicitly requests a disclaimer change. Limit edits to the requested wording and its translations.

- Start on Live Dashboard and show its introduction once, including for returning players. Respect direct routes, shared Rivens and subsequent default choices. The v8 hub order uses codex-tool-order-v2. Preserve existing storage keys, saved builds, shared URLs and the frozen RV1 code dictionary.
- Follow the existing clean theme, minimal labels and hollow icons. Avoid extra headings, redundant copy and per-tool selectors. Check desktop and narrow iPhone layouts, dropdowns and back navigation.
- Preserve the single language and timezone selectors, browser Auto detection and RTL behavior. Use codexResolvedLanguage and existing timezone helpers. Cover en, es, pt, fr, ru, de, it, pl, zh, ja and ar. Prefer official game terms. Check dynamic text, tips, errors and patch text as well as labels.
- Keep non-guaranteed probabilities below 100%. Preserve Riven category restrictions, mutually exclusive stats and rank scaling. Test any changed formula with known values.
- Keep user data local. Preserve the existing aggregate GoatCounter counter. Do not add tracking or credentials. Do not submit real feedback in tests.
- CSS URLs resolve from the stylesheet. Check every icon in a browser. Do not paste large images into code.
- For a new tool add a stable ID in tools.json, its template and icon, visibility styles, translated text, dependencies and browser assertions. Reuse the card and back controls. Register CSS in templates/shell.html. Tool scripts initialize once and handle later view, language and timezone changes. The router opens legacy setup fragments in Rivens. Nightwave updates home labels early. scripts/bundles.mjs lists the shared and patch bundles. Edit source files only, never js/generated-*.js or css/generated-*.css. Include new nonstandard offline assets in the build.
- Keep patch notes concise and user facing. Preserve history. The version display is independent of notes. Never publish a new feature with the same cache version.

Keep catalog downloads outside the startup path. js/offline.js schedules them after load and templates/sw.js shares downloads with both tools. Test first use offline after visiting only the hub.

Live Dashboard uses tools/dashboard-data.js for visible-only polling, tools/dashboard-panels.js for panel data, tools/dashboard-layout.js for saved panel settings and tools/dashboard.js for the view. Reuse tracker models and local preferences. Keep audio controls in the individual trackers. Enabled favorites continue monitoring across views through js/alerts.js. Test dashboard-first and tracker-first loading with synthetic feeds.

Void Fissures uses tools/fissure-model.js, tools/fissures.js, css/fissures.css and i18n/tools/fissures.js. The latter registers hub strings before the shared translator starts. Both paths use one Railjack rotation and share one favorite per node. Keep non-Railjack modes separate. Use fixtures for deterministic browser tests. Favorites are keyed by path and node. Keep private audio in IndexedDB, use tools/fissure-audio.js for synthesized sounds and data/fissure-nodes.js only for suggestions.

Arbitration Tracker is independent of Fissures. Use tools/arbitrations.js for UI and preferences, tools/arbitration-schedule.js for hourly parsing, data/arbitrations.js for the compact offline snapshot and i18n/tools/arbitrations.js for UI text. The shared audio factory is stateless. Preserve separate storage and the credits in templates/arbitrations.html. Unknown grades use ?, never an automatic F. See README for source checks.

## Release workflow

1. Start on current main. Use node scripts/context.mjs <tool> for a focused file list. Read tools.json and the relevant source only. Data validators and packing live in scripts/catalog.mjs. The browser decoder is js/drop-codec.js. Shared formulas are in js/calculator-math.js.
2. Use Node 22+. Run node scripts/release.mjs patch, minor or an explicit higher version once per site release. With the GitHub connector, edit version.js directly. Keep CODEX_VERSION increasing for cached clients. Update CODEX_DISPLAY_VERSION for the public release and use CODEX_VERSION as releaseOrder when the public version uses different numbering. Commit source only. The release workflow builds the generated files.
3. Run npm run check (no dependencies). For browser coverage use npm ci, npx playwright install --with-deps chromium, npm test and npm run production. For Python tests install beautifulsoup4==4.14.3 and run python3 scripts/test_catalogs.py.
4. Push a release/<short-name> or codex/<short-name> candidate. For the GitHub connector create a tree based on current main, commit it and use non-forced ref updates with expected_sha. Query Actions with event push. Check verify and inspect only short excerpts on failure. No generated-file bot commit is required.
5. For authorized releases fast-forward main only to the tested SHA. If main moved, integrate its changes and retest. Never force-push. Confirm deploy-root verified the Cloudflare app and then publish verified the Pages redirect. Check affected tools, update behavior and icons. Report any gaps.
6. Scheduled catalog updates stage a temporary candidate ref. The shared release workflow tests that exact commit once, fast-forwards main, and uses the same Cloudflare-first release order. Concurrent main updates are retried against current main on the next poll. The four-hour release schedule also retries publication after a deploy failure. No ZIP unless requested.
