# Codex Calculators

[Open Unified Tools](https://unified-tools.com/). This is a community project unaffiliated with Digital Extremes. Warframe and its assets belong to their respective owners.

## Site and support

Cloudflare hosts the app at [unified-tools.com](https://unified-tools.com/). Old GitHub Pages bookmarks forward to the corresponding tool. Sign in with the same Google or Discord account to access synced settings. See the [player guide](docs/migration/PLAYERS.md), [deployment history](docs/migration/README.md) and [release checklist](docs/migration/RUNBOOK.md).

## Develop

With Node 22 or newer, run `npm run dev` from the repository root and open [the local site](http://127.0.0.1:8000/). No package install is needed. You can also run `node scripts/dev.mjs` directly.

- Save a source file to rebuild and reload the page. A failed build leaves the last working version available. Fix the error in the terminal output and save again. Stop the server with Ctrl+C.
- To pick another port, use `npm run dev -- --port 8080`. The server listens only on this machine and serves the public build files. Live reload runs with the offline worker disabled.
- For an optimized build with offline support, run `npm ci` once, then `npm run preview` and open [the preview](http://127.0.0.1:4173/). Restart it to rebuild. Keep the two ports separate so the preview worker cannot control the development page.
- Both modes use the isolated preview configuration. Use guest mode locally. Real sign-in, feedback and analytics are disabled.

Run `npm run check` to build and validate registration, translations, math and both data catalogs. Use `node scripts/context.mjs drops` to locate a tool. See [artwork and audio](assets/README.md) for icon sources and [AGENTS.md](AGENTS.md) for tests and releases.

### Compact checks

Start with `node scripts/context.mjs <topic> [section] --brief`. Use `--list` alone for tool IDs, shared topics and locales. Append related topics or guides to a brief to get shared paths, checks and instructions once. For example, `node scripts/context.mjs accounts sync --brief preferences timezone ui site` includes the account sync test and site checklist.

| To find | Run after `node scripts/context.mjs` |
| --- | --- |
| A feature and its checks | `weekly writes --brief` |
| Guidance and matching lines in one call | `weekly --brief ui --find natahgasa` |
| A function by part of its name | `accounts --index merge` |
| A function and its checklist | `accounts --brief site --index merge` |
| Known lines and relevant instructions | `arbitrations sharing --brief ui site --lines tools/arbitrations.js:458-491` |
| Specific source lines from those results | `--lines tools/weekly.js:109-125 scripts/browser/weekly.mjs:1-4` |
| Instructions alone | `--guide ui site` |

`--find` is literal and case-sensitive. It shows up to two hits per file and eight total, with an omitted count. `--index` ignores case. `--lines` accepts up to 48 lines from mapped sources and marks lines clipped at 240 characters with an ellipsis. In a brief, each lookup replaces the source list and keeps the checks and guidance. Supply a name for `--index` and limit excerpts to the requested topics and section. Widen the search or inspect the original source when needed. See the [source index](docs/DEVELOPMENT.md#source-index).

| Local command | Work performed |
| --- | --- |
| `node scripts/report.mjs development` | Development tests and source map validation |
| `node scripts/report.mjs check` | `npm run check` |
| `node scripts/report.mjs test` | `npm test` |
| `node scripts/report.mjs production` | `npm run production` |
| `node scripts/report.mjs scripts/browser.mjs --tool weekly --metrics` | Focused browser checks after a build |
| `node scripts/report.mjs --test accounts/test.mjs` | A Node test file |
| `node scripts/report.mjs --status abc123 def456` | Read two local checks without rerunning them |

Append `--parallel` to the `test`, `production` or focused browser commands above to run independent browser widths concurrently on a machine with spare CPU and memory. The same checks, per-width order, offline reloads, failure traces and exit codes apply. Run source and production commands separately because they share build outputs. Direct npm equivalents are `npm test -- --parallel` and `npm run production -- --parallel`. Omit the flag for serial execution, CI shards, wide-only checks or a shared Portau fixture.

The wrapper prints `test-results/check-<id>/output.log` at startup and preserves the exit code and complete log. Pass the six-character IDs to `--status` for compact progress or results. It returns the first recorded failure, 2 for missing exit records (running, interrupted or earlier checks), or 0 when every check passed. Inspect diagnostics, skips and traces in the original log. Keep logs local and use disposable fixtures. Never log personal data, secrets or authenticated sessions.

For one read of public GitHub Actions metadata use `node scripts/ci-summary.mjs <full-sha> <branch> [previous-state]`. Supply the state from the preceding read to shorten unchanged pending results. It filters by push, SHA and branch, uses no credentials and never triggers a job. Exit 0 means the reported workflows succeeded, 2 means incomplete or pending, and 1 means failure or unavailable evidence. Inspect any missing or skipped jobs against the [release checklist](docs/migration/RUNBOOK.md). A successful development check alone cannot confirm a deployment.

For a single final report, use `--wait` in place of the previous state. It checks immediately and then once per minute while pending, up to ten waits. At the limit it returns the full pending report and exits 2. Failure and API errors stop the wait. Each read checks fresh job lists for up to three workflows at a time. Reordered results keep the same state. Failed jobs show their IDs and up to two failing steps. Verify conflicting evidence on the run page before acting.

### Measure signed-in startup

After `npm ci`, `npx playwright install chromium` and `npm run build`, run `node accounts/browser.mjs --audit-startup` with OpenSSL on your path. Chromium signs in to a local HTTP/2 fixture over HTTPS with a disposable identity. The audit times navigation through the dashboard's ready signal on desktop and phone layouts. Each sample starts with an empty cache and repeats after the offline worker and catalogs are ready.

The defaults are five samples, 40 ms per static response and 200 ms of general account delay. The general delay is outside both backend calls. To model the calls independently, split the delays explicitly.

```sh
node accounts/browser.mjs --audit-startup --samples 10 --asset-ms 40 --load-ms 50 --auth-ms 150 --settings-ms 100 --preflight-ms 50
```

`--preflight-ms` delays each browser permission check for the account load. It defaults to zero. Chromium can reuse a valid CORS permission for a return visit. Each visit still makes a new authenticated POST, and the request and response both specify `no-store`. Add `--refresh-ms 100` to expire the disposable access token before each measured open and simulate its refresh.

To compare builds, copy the contents of the previous `node scripts/production.mjs --root` output to a separate directory. Its top level should contain the optimized `index.html`. Add its matching `build-assets.json` and `templates/sw.js` there preserving paths, then pass `--baseline <directory>`. The audit alternates the client builds against the same local account fixture. It rebuilds the current `dist/` and reports per-open timings and medians in milliseconds. These measurements simulate returning sessions and exclude interactive Google or Discord login.

| Field | Meaning |
| --- | --- |
| `ready` | Navigation to the dashboard ready signal |
| `loadStart`, `loadEnd`, `loadMs` | Start, finish and total elapsed time of the one session request, including transport |
| `preflights` | Count of OPTIONS requests to authorize that POST in each sample |
| `refresh`, `identity`, `settings` | Token refresh if needed, then two parallel reads for user verification and settings |
| `vault`, `service`, `vaultWait` | Round trip to the session vault, handling time inside it, and the remaining time including transport and queueing |
| `authOnly`, `authOnlyPct` | Refresh plus any verification time beyond the parallel settings read, in ms and as a percentage of `ready` |
| `afterLoad` | Time from the account response to dashboard readiness |

For example, a 150 ms identity check alongside a 100 ms settings read adds 50 ms to the account request when no refresh is needed. Public assets can still be loading during those 50 ms. To measure the effect on the dashboard, compare `ready` with a run using `--auth-ms 0` and the same other delays. Authentication still runs in both cases.

For a real return after updating both the site and account Worker, record a page reload in the browser's Performance panel. Use the time from navigation to the top page's `codex-launch-ready` mark. The Network panel shows the **Server-Timing** header on the same successful `POST /api/load`. Calculate `100 × (refresh + max(0, identity − settings)) / ready` with all four values in milliseconds. This estimates the share of the launch interval spent on authentication beyond the settings read. Public files may load during that interval.

The mark has no payload and stays in the current document. The app never saves or uploads these timings. Avoid sharing cookies, request bodies, settings or network captures.

Normal reloads can open a verified public shell while the browser revalidates the release. **Update now** still waits for pending account changes. A forced reload can fetch the published page directly. For the account-specific checks, run `node accounts/browser.mjs --shard upgrades` after building the app and legacy metadata. See the [isolated placement trial](accounts/README.md#optional-vault-placement-trial) for testing provider latency separately.

### Check all localized layouts

With the same prerequisites, run `node accounts/browser.mjs --audit-layout` separately. This rebuilds the optimized root site, then opens the hub and every tool in Chromium as both a guest and a disposable signed-in user. It checks live language switches, text direction, the latest patch translation, visible control labels, overflow and Back navigation at nine widths from 320 to 3840 pixels. The sweep uses local feed fixtures and blocks service workers. Run the normal browser and account suites separately for calculator behavior, offline updates and native input.

### Localized search pages

Run `node scripts/context.mjs release seo --brief` for the relevant sources. The production root serves the working app at `/?tool=riven&lang=es` and equivalent URLs generated from `tools.json` and `scripts/languages.mjs`. Each has its own canonical URL, localized metadata, breadcrumbs and visible guidance. Each document links to every translation. The `zh` URL uses the `zh-Hans` search language code, `zh-Hant` is Traditional Chinese and `x-default` selects English.

An explicit link selects a language for that visit without writing guest storage or the account profile. A later picker or synchronized change takes precedence. Old tool links retain Auto or the saved choice. Navigation still works in the app and the opaque signed-in frame still loads its shared verified shell. The installed app uses its existing language packs for offline visits. Never add the generated HTML variants to the service worker's install list.

After `node scripts/build.mjs` and `node scripts/production.mjs --root`, run `node scripts/check-search.mjs` and `node scripts/browser-search.mjs --all`. The migration workflow checks all generated files, exercises representative browser entries, and verifies the production routing Worker. The full browser option visits each combination at desktop and phone widths.

Only the production root publishes `/sitemap.xml`. It includes the homepage and one preferred URL per tool and locale. Private, guest, tracking and setup variants are excluded. The origin adds just the sitemap address to `/robots.txt` so Cloudflare can continue to manage crawler policies. Release checks verify that address, the sitemap and representative public documents. After an approved deployment, confirm that the sitemap is live before submitting it in Search Console.

## Install and update

Install through your browser's app menu or Add to Home Screen. Let the first online visit finish. After the first page loads, the app saves both catalogs in the background, even if you stay on the hub. Allow the downloads to finish before disconnecting. The app checks again after a day on the next online visit or when you request a refresh. Browser storage can be cleared or evicted. Accept the site's update prompt to activate a new release.

## Data and privacy

Settings, saved builds and weekly progress use browser storage. The site uses Google Fonts and GoatCounter for the typeface and aggregate visits. Feedback uses Cloudflare Turnstile and a feedback endpoint. Signed-in feedback includes your public username if you have one. Check **Submit anonymously** to omit it. These services receive normal network requests. Do not include sensitive information in feedback.

Every four hours GitHub Actions checks [DE drop tables](https://www.warframe.com/droptables), [WFCD equipment](https://github.com/WFCD/warframe-items) and DE Public Export. The equipment job runs at minute 17 and drops at minute 43 UTC. New Riven entries must match the two equipment feeds by name, internal ID and category. Existing stat bases and manual exceptions are preserved. The frame catalog can fill a gap in the randomizer when all three frame component blueprints are in the drop tables. Changed catalogs are staged on a temporary branch. The release workflow verifies the exact commit, fast-forwards main, deploys and verifies Unified Tools on Cloudflare, then publishes and verifies the Pages redirect. The scheduled release retries a failed deployment. Data updates are independent of site versions.

Every two hours a read-only job checks the [PC patch index](https://www.warframe.com/en/patch-notes/pc). The **Check Warframe PC patches** run summary shows new notes and changes to the latest two notes. GitHub caches the version numbers and content hashes. A missing cache establishes a fresh baseline. The job never executes note text or submits changes. When reviewing a patch, verify data against primary sources and check outstanding overrides in `js/drop-hotfix.js`. Tables can lag hotfixes. Leave unknown rates unset and review changes to mechanics separately.

## 6.25

[Arbitration Tracker](https://unified-tools.com/?tool=arbitrations) is a standalone planner within the hub. It reads the [browse.wf schedule](https://browse.wf/arbys.txt) on opening when its local copy needs a six-hour refresh, or on manual refresh. It does not send preferences or contact Discord. Times are forecasts. Copy puts timestamps on the clipboard.

Credit goes to [browse.wf](https://browse.wf/about), [Calamity, Inc. and AMelonInsideLemon](https://github.com/calamity-inc/warframe-public-export-plus) for game metadata, [Arbitration Goons](https://discord.gg/arbitrations) for grades, and the unidentified author of the community Arbitration Schedule v2.1 for inspiration. The corresponding MIT notices are included in data/arbitrations.js. Warframe belongs to Digital Extremes.

At release all 44,056 source slots agreed with [arbi.wf.wiki](https://arbi.wf.wiki/), which may use the same upstream data. The two sites use different grading scales. Only the 41 explicit browse.wf Arbitration Goons grades are used. WFCD solNodes matched all 88 locations. Lares uses Infested, Tyana Pass lists both factions and Zariman shows the two possible factions. Run `node scripts/verify-arbitrations.mjs` to compare complete schedules, metadata, and grades against public sources. A match across sites does not prove that they collect data independently. The snapshot stores one character per hour from December 2026, indexing the immutable node list. Rebuild the snapshot and recheck external metadata if node IDs change. Never replace a healthy schedule with a partial response.

## 6.24.1

Search the current mode or star a node for future rotations. Suggestions use [WFCD node data](https://github.com/WFCD/warframe-worldstate-data) under the MIT license included in data/fissure-nodes.js. A suggestion does not guarantee a fissure. Stars match the selected path across all tiers. Keep the tracker open for audio. Background tabs can be suspended. Preview enables browser audio. Personal clips are stored only in this browser, up to 2 MiB and 12 seconds.

## 6.24

Void Fissures checks the [WFCD feed](https://api.warframestat.us/pc/fissures) once per minute while visible. This sends a request to WarframeStat.us without credentials or a referrer. Railjack shows the shared Void Storm rotation for both paths. Live updates require a connection.

## 6.23.1

On-demand catalogs, faster repeated searches, more precise Melee Duplicate results, improved navigation and offline caching. Releases now build from tested source with locked dependencies.
