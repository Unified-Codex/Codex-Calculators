# Codex Calculators

[Open the Warframe tools](https://unified-codex.github.io/Codex-Calculators/). This is a community project unaffiliated with Digital Extremes. Warframe and its assets belong to their respective owners.

## Unified Tools migration candidate

The original address remains available. See the [migration checkpoint](docs/migration/README.md), [player guide](docs/migration/PLAYERS.md) and [release and recovery checklist](docs/migration/RUNBOOK.md). The new address needs separate launch approval. Both build targets use this same app. Keep all site-relative paths and the existing scheduled catalog jobs.

## Develop

Use Node 22 or newer. Run `npm run check` to build the local site and validate registration, translations, math and both data catalogs. Serve the project root on localhost, for example with `python3 -m http.server 8000`. Use `node scripts/context.mjs drops` to locate a tool. See [AGENTS.md](AGENTS.md) for tests and releases.

## Install and update

Install through your browser's app menu or Add to Home Screen. Let the first online visit finish. After the first page loads, the app saves both catalogs in the background, even if you stay on the hub. Allow the downloads to finish before disconnecting. The app checks again after a day on the next online visit or when you request a refresh. Browser storage can be cleared or evicted. Accept the site's update prompt to activate a new release.

## Data and privacy

Settings, saved builds and weekly progress use browser storage. The site uses Google Fonts and GoatCounter for the typeface and aggregate visits. Feedback uses Cloudflare Turnstile and a feedback endpoint. These services receive normal network requests. Do not include sensitive information in feedback.

Every four hours GitHub Actions checks [DE drop tables](https://www.warframe.com/droptables), [WFCD equipment](https://github.com/WFCD/warframe-items) and DE Public Export. The equipment job runs at minute 17 and drops at minute 43 UTC. New Riven entries must match the two equipment feeds by name, internal ID and category. Existing stat bases and manual exceptions are preserved. The frame catalog can fill a gap in the randomizer when all three frame component blueprints are in the drop tables. Changed catalogs are staged on a temporary branch. The release workflow verifies the exact commit, fast-forwards main, and publishes the tested Pages artifact. The scheduled release retries a failed deployment. Data updates are independent of site versions.

Every two hours a read-only job checks the [PC patch index](https://www.warframe.com/en/patch-notes/pc). The **Check Warframe PC patches** run summary shows new notes and changes to the latest two notes. GitHub caches the version numbers and content hashes. A missing cache establishes a fresh baseline. The job never executes note text or submits changes. When reviewing a patch, verify data against primary sources and check outstanding overrides in `js/drop-hotfix.js`. Tables can lag hotfixes. Leave unknown rates unset and review changes to mechanics separately.

## 6.25

[Arbitration Tracker](https://unified-codex.github.io/Codex-Calculators/?tool=arbitrations) is a standalone planner within the hub. It reads the [browse.wf schedule](https://browse.wf/arbys.txt) on opening when its local copy needs a six-hour refresh, or on manual refresh. It does not send preferences or contact Discord. Times are forecasts. Copy puts timestamps on the clipboard.

Credit goes to [browse.wf](https://browse.wf/about), [Calamity, Inc. and AMelonInsideLemon](https://github.com/calamity-inc/warframe-public-export-plus) for game metadata, [Arbitration Goons](https://discord.gg/arbitrations) for grades, and the unidentified author of the community Arbitration Schedule v2.1 for inspiration. The corresponding MIT notices are included in data/arbitrations.js. Warframe belongs to Digital Extremes.

At release all 44,056 source slots agreed with [arbi.wf.wiki](https://arbi.wf.wiki/), which may use the same upstream data. The two sites use different grading scales. Only the 41 explicit browse.wf Arbitration Goons grades are used. WFCD solNodes matched all 88 locations. Lares uses Infested, Tyana Pass lists both factions and Zariman shows the two possible factions. Run `node scripts/verify-arbitrations.mjs` to compare complete schedules, metadata, and grades against public sources. A match across sites does not prove that they collect data independently. The snapshot stores one character per hour from December 2026, indexing the immutable node list. Rebuild the snapshot and recheck external metadata if node IDs change. Never replace a healthy schedule with a partial response.

## 6.24.1

Search the current mode or star a node for future rotations. Suggestions use [WFCD node data](https://github.com/WFCD/warframe-worldstate-data) under the MIT license included in data/fissure-nodes.js. A suggestion does not guarantee a fissure. Stars match the selected path across all tiers. Keep the tracker open for audio. Background tabs can be suspended. Preview enables browser audio. Personal clips are stored only in this browser, up to 2 MiB and 12 seconds.

## 6.24

Void Fissures checks the [WFCD feed](https://api.warframestat.us/pc/fissures) once per minute while visible. This sends a request to WarframeStat.us without credentials or a referrer. Railjack shows the shared Void Storm rotation for both paths. Live updates require a connection.

## 6.23.1

On-demand catalogs, faster repeated searches, more precise Melee Duplicate results, improved navigation and offline caching. Releases now build from tested source with locked dependencies.
