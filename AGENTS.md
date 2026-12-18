# Unified Tools

[Unified Tools](https://unified-tools.com/) is the only app. The GitHub repository is `Unified-Codex/Codex-Calculators`. The www host and GitHub Pages forward old bookmarks. Pages also serves the optional `stop-alerts.html` utility.

## Start work and commit fixes

- Verify the Git root, origin, branch, HEAD and working tree. Compare with live `main` and `hosting/unified-tools` using `git ls-remote origin refs/heads/main refs/heads/hosting/unified-tools` or GitHub. For site changes, check current Cloudflare builds, release jobs and public redirects. Deployment records are historical.
- Start new work from current `main` on a `codex/<short-name>` or `release/<short-name>` candidate. Continue related work on its existing branch. Preserve other branches, staged changes and unrelated edits.
- **Automatically commit completed fixes and push the candidate.** Run relevant checks, inspect the diff, stage only the intended changes and make focused commits as work is ready. No separate prompt is needed for commits, candidate pushes or follow-up fixes. Check CI on the pushed SHA, resolve failures caused by the change and report the tested commit and remaining gaps.
- If the checkout or local Git authentication is unavailable, use the connected GitHub repository. Pin the base SHA, read this guide and the relevant parts of `scripts/owners.mjs`, then create a tree from that base. Use non-forced ref updates with `expected_sha`. Prefer direct GitHub updates over ZIP handoffs. Keep private paths out of published files.

## Keep this guide current

Run `node scripts/context.mjs --sync-agents` at the start of a coding task and before committing changes to tools, languages, project structure or workflows. It refreshes only the three marked lists below from `tools.json`, `scripts/owners.mjs` and `scripts/locales.mjs`. Keep hand-written guidance outside those lines. The normal `--check` warns about stale lists without editing files or blocking work.

- **Tools (18)** `dashboard`, `riven`, `weekly`, `fissures`, `arbitrations`, `bounties`, `drops`, `teshin`, `circuit`, `gunco`, `nightwave`, `loadout`, `relic`, `coin`, `duplicate`, `ehp`, `invigorations`, `portau` <!-- context:Tools -->
- **Shared topics (10)** `widescreen`, `themes`, `timezone`, `preferences`, `translations`, `development`, `release`, `offline`, `hub`, `feedback` <!-- context:Shared topics -->
- **Locales (16)** `en`, `ar`, `es`, `pt`, `fr`, `ru`, `de`, `it`, `pl`, `zh`, `ja`, `ko`, `tr`, `uk`, `th`, `zh-Hant` <!-- context:Locales -->

**Review this guide recursively as part of the task.** Follow affected references from the changed source through its consumers, tests and release jobs. Update stale paths, commands and rules in the same change, including these maintenance instructions when the process changes. For a new tool type, document its actual entry points and checks. Adapt older conventions that no longer fit.

Follow current user instructions for intent and verified source, tests and workflows for implementation facts. Correct stale guidance or a broken refresh command and continue the requested work. Preserve unrelated guidance, saved data, privacy, compatibility and release safeguards. Never revert a valid change just to match old instructions. Recheck affected instructions and rerun the command until the diff stabilizes. Stop on an unchanged result. If the same problem repeats, use a targeted manual check and report any remaining gap. A guide refresh alone never starts another task or commit cycle.

## Find the smallest source file

Start with `node scripts/context.mjs <topic> [section]`. Use a tool ID from `tools.json` or a shared topic such as `translations`, `preferences`, `offline` or `release`. Try `dashboard feeds`, `riven sharing`, `bounties rewards`, `fissures sharing`, `teshin alerts`, `loadout import` or `weekly writes`. Add `--index` for function locations. Keep `scripts/owners.mjs` current and validate its anchors with `node scripts/context.mjs --check`.

| Change | Source |
| --- | --- |
| Tool IDs, hub order, English labels and dependencies in load order | `tools.json`, `templates/card.html`, `templates/icons/<id>.html`, `templates/home.html`, `templates/<id>.html` |
| Shell, global dialogs, styles and bundles | `templates/shell.html`, `scripts/{build,bundles,shell}.mjs`, `css/` |
| Channel support dialog and links | `templates/{home,shell}.html`, `js/{channelSupport,supportDialog}.js`, `css/{hub,support}.css`, `accounts/{bridge.js,account.mjs}`, `scripts/browser/{sitewide,locale-layout}.mjs` |
| Local development and artwork | `scripts/{dev,check-dev,prepare-icons}.mjs`, `assets/README.md`, `assets/source/`, `assets/icons/` |
| Startup, routes, default page, lazy loading, hide and reorder | `js/{account-hints,launch,calculatorRouteBoot,calculatorRouter,tool-loader,homeToolPersonalizationScript}.js` |
| Appearance, local preferences and time | `js/{preferences,theme-preference,themes,codexTimezoneController}.js`, `css/themes.css` |
| Shared, Riven, tool and account translations | `i18n/{rivenI18n,rivenDisplayTranslations,equipment,codex_game_terms}.js`, `i18n/locales/<lang>.js`, `i18n/tools/`, `i18n/{interface,archimedea}.json`, `accounts/words.mjs` |
| Tool behavior, shared math and browser tests | `tools/<id>.js`, `js/calculator-math.js`, `scripts/browser/<id>.mjs` |
| Riven stats, grades, results, choices and tables | `tools/riven/{stats,grades,render,options,tables}.js`, `data/riven-stats-and-weapons.js` |
| Riven picker, saves, sharing, import and copy | `tools/riven.js`, `tools/riven/{picker,saved,dialog,codes,restore,export}.js` |
| Kuva costs, Melee Duplicate and Helminth forecasts | `tools/{kuva-model,roll-cost,duplicate-crit,invigoration-model,invigorations}.js`, `data/invigorations.js` |
| EHP Calculator and unmodded rank 30 presets | `templates/ehp.html`, `data/ehp-frames.js`, `tools/{ehp-model,ehp}.js`, `css/ehp.css`, `i18n/tools/ehp.js`, `scripts/{check-ehp,browser/ehp}.mjs` |
| Weekly tasks, Circuit and Steel Path Honors | `data/{weekly,incarnon}.js`, `tools/{weekly,weekly-rotations,circuit,teshin}.js` |
| Drops, equipment and bounty tables | `scripts/catalog.mjs`, `js/{catalog-validation,drop-codec,drop-hotfix}.js`, `tools/{drops,drop-odds,loadout,loadout-families,bounty-rewards}.js` |
| Account shell, authentication, sync and conflict handling | `accounts/{account,identity,routes,preferences,worker}.mjs`, `accounts/bridge.js`, `js/accountLink.js` |
| Guest introductions, account menu and disclaimers | `js/{rivenShareVisitGuard,shareWelcomeController,accountLink,channelSupport,aiDisclaimerLogic}.js`, `accounts/{account.css,shares.html,privacy.html,privacy.md,terms.html,terms.md}`, `scripts/browser/{startup,disclaimers}.mjs` |
| Friends, inbox and shared presets | `accounts/{shares.html,shares.css,shares.mjs,share-words.mjs,share-protocol.js}`, `portau-server/{social,share-formats}.mjs`, `tools/favorite-groups.js` |
| Version, patch history and offline updates | `version.js`, `data/patchNotesData.js`, `i18n/rivenPatchTranslation.js`, `js/{version-display,updates,offline}.js`, `templates/sw.js` |
| Hosting, redirects and alert retirement | `hosting/{site,www,targets,build-redirect,verify-live}.mjs`, `hosting/retire-sw.js`, `stop-alerts.html`, `js/legacy-alerts.js`, `css/legacy-alerts.css` |

Edit sources and rebuild. Generated outputs include root `index.html`, `privacy.html`, `terms.html`, `sw.js`, `js/registry.js`, `css/bundle.css`, `data/bounty-rewards.js`, `build-assets.json`, `generated-*` bundles in `js/`, `css/` and `i18n/`, `accounts/public/`, `push/generated.mjs`, `dist/` and `redirect-dist/`. The root policy pages come from `accounts/`.

Skip generated files, embedded artwork, `data/drops.json` and `data/loadouts.json` in routine searches. Filter large GitHub responses before returning text. Show short matches and summaries in chat.

## Interface and language coverage

- Keep the clean theme, minimal labels, hollow icons and shared controls. Avoid redundant headings and per-tool selectors. Resolve CSS URLs from the stylesheet. Check icons in a browser, dropdowns, keyboard focus, touch and back navigation. Keep large images out of code.
- Default to Live Dashboard. Keep guest introductions in the first visit only, ending with the Support the Channel tip after the account tip. Preserve existing tour markers for returning players. Respect explicit routes, legacy Riven fragments, shared setups and subsequent default choices. Preserve saved builds, URLs, storage keys and `codex-tool-order-v2`.
- For a new tool, add a stable ID, dependencies, template, icon, visibility styles, translated strings and browser assertions. Reuse the card and back controls. Register CSS in `templates/shell.html` and nonstandard offline assets in the build. Initialize once and handle later view, language and timezone changes. Keep Nightwave's early hub updates and the shared bundle order.
- Cover every locale listed above. English is the base language. `auto` detects the browser language. Keep `scripts/locales.mjs`, `templates/home.html`, startup detection, runtime support, signed-in validation and tests in sync when adding locales.
- Use `codexResolvedLanguage()`. Preserve Simplified Chinese (`zh`), Traditional Chinese (`zh-Hant`), Arabic RTL and localized language names. Keep player and preset names intact. Prefer official game terms. Check live changes to labels, accessible names, tooltips, errors, dialogs, notifications and patch notes in both modes. `scripts/locale-maps.js` sets dictionary precedence. The worker precaches every locale.
- Keep one language selector, one timezone selector and the 12/24-hour clock control. Use `codexTime` helpers. Preserve independent clock and timezone edits across tabs.
- Edit the AI Disclaimer only when the site owner explicitly requests a disclaimer change. Limit edits to the requested wording and its translations.

## Protect accounts, sharing and local data

- Keep guest data local. Use `js/preferences.js` for preference changes and cross-tab coordination. Keep the signed-in calculator in its opaque frame with in-memory storage. Validate messages at both ends of each private channel. Restrict catalog requests to the public drops and loadouts catalogs. Share static caches across modes. Exclude credentials, raw storage, feedback, custom audio, game sessions and live snapshots from cloud preferences. Never cache private responses.
- Use revision checks for signed-in edits. Test simultaneous writes, stale tabs, retries, review of conflicts and sign-out. Keep optional public usernames and mutual friends in the existing Portau directory. Use change signals and authenticated reads for inbox updates. Avoid idle account polling.
- Validate shares in the Worker, channel and receiving tool. Preserve titles and preview Riven setups, Arbitration filters and plans, Loadout exclusions and Fissure or Bounty groups before applying them. Finish acceptance after successful sync. Saving a group and adding favorites are separate actions. Confirm preset deletion.
- Keep Portau in the current view. Use `portau-link.html` for signed-in multiplayer, with `accounts/portau-connection.js`, `tools/portau-{connection,link,social}.js` and `portau-server/worker.mjs`. Scope saved seats to the login. Test mouse and touch moves, invite cancellation, reconnects and rematches. Only verified friend matches count toward records.
- Load the Ko-fi panel only when a visitor opens Support the Channel. Keep it outside the signed-in calculator sandbox and unload it on close. Preserve the direct link for blocked embeds. Use a local fixture in automated checks and never submit a payment.
- Preserve the aggregate GoatCounter counter. Do not add tracking or credentials. Use fixtures and disposable accounts. Keep feedback tests local with `feedback/test.mjs`, `scripts/browser.mjs` and `accounts/browser.mjs --shard profiles`. In `js/feedbackScript.js`, use only the public handle for a signed-in signature. Omit the signature when anonymous, unnamed or signed out. Never submit real feedback.

## Preserve tool behavior

- For EHP, use the player armor formula and separate damage layers. Overguard benefits from damage redirection and ignores armor and ordinary reduction. Spend a limited redirection pool only once across Overguard, active shields and health in that order. Check rank 30 presets against the individual Warframe profiles, including variant and rank bonuses. Keep comparison builds in memory. Run `node scripts/check-ehp.mjs` and, after building, `node scripts/browser.mjs --tool ehp`.

- Keep non-guaranteed probabilities below 100%. Test formula changes against known values. Preserve Riven category restrictions, mutually exclusive stats, rank scaling and the frozen RV1 dictionary. R8 uses RV1, R0 uses RV2 and ranks 1–7 use RV3 with an explicit rank byte. Missing rank means R8. Run `node scripts/check-riven.mjs`.
- Live Dashboard polls only while visible. Use `tools/dashboard-{data,panels,details,layout}.js` and `tools/dashboard.js`. Reuse tracker models and local preferences. For public recovery see `js/rotations.js`, `accounts/{rotations,rotation-recovery}.mjs` and `push/missions.mjs`. Preserve each section's source time and expiry. Test partial feeds, delayed responses, outages and both loading orders with `scripts/browser/{feeds,recovery}.mjs`.
- Keep enabled favorites monitoring across views through `js/alerts.js`. Match the fixed adapters in `js/alert-tools.js`, `js/{desktop,push,push-controls}.js`, `templates/sw.js` and `push/`. Cover Fissures, Bounties, Arbitrations and starred Steel Path Honors. Check opt-outs, accurate deep links and one alert per occurrence across tabs and providers. Keep tracker audio controls local, user clips in IndexedDB and bundled clips in `assets/alerts/`.
- For Void Fissures use `tools/fissure-{model,favorites,audio,clips}.js` and `tools/fissures.js`. Both paths share the Railjack rotation and one favorite per node. Key other favorites by path and node. Open the matching tab for saved favorites. Preserve Tau node identities in `data/fissure-nodes.js`. Register hub labels before the shared translator starts.
- Keep Arbitration storage separate, the shared audio factory stateless and the credits in `templates/arbitrations.html`. Unknown grades use `?`. See `tools/arbitration-schedule.js` and `data/arbitrations.js` for the offline schedule.
- Preserve exact bounty level ranges for reward lookup and search all drop tables. Keep Helminth Invigorations marked Beta. Preserve platform-aware names, visit history and separate accuracy for frames and buff slots.
- Defer large catalogs until after startup. Share downloads via `js/offline.js` and `templates/sw.js`. Test first use offline after only visiting the hub and catalog updates without a site version bump.

## Verify the candidate

Check the change type first. `scripts/release-scope.mjs` selects the checks for `.github/workflows/verify-translations.yml`. Pushes to candidate branches and pull requests include the entire proposed change. Pushes to `main` include all commits since the previous tip.

- Use `npm run dev` for local edits and live reload. Use `npm run preview` after `npm ci` for an optimized local build with its service worker. Both use the public file list and isolated preview endpoints. Test sign-in with the account fixtures. See `node scripts/context.mjs offline startup` and README for the startup benchmark. Vary identity, settings and token refresh independently. Keep one verified load on ordinary returns and discard pending replies on a guest transition or login change. Check the production handoff with the `upgrades` shard.
- **For development-only changes**, use `node scripts/context.mjs development`. Run `node --test scripts/check-release-scope.mjs scripts/check-browser-plan.mjs scripts/check-dev.mjs`, `node scripts/context.mjs --check` and syntax checks on changed JavaScript helpers. Test changes also run the applicable dependency-free or Python checks. Verify the `changes` job on the pushed SHA. Guide, documentation and context helper edits are complete when this passes and the full suites and deployment jobs are skipped. No browser install, version bump or site publication is needed.
- **For site or mixed changes**, follow the full checks below. Unknown paths and missing comparison history use this path. When adding a development helper, verify it cannot affect shipped files, Workers or catalog generation before adding it to the allowlist. Cover both standalone and mixed edits in `scripts/check-release-scope.mjs`.

1. Use Node 22+. Run `npm run check` for build, source anchors, translations, math, data and regression checks. The dependency-free equivalent is `node scripts/build.mjs` followed by `node scripts/check.mjs`. For catalog tests use `beautifulsoup4==4.14.3` and `python3 scripts/test_catalogs.py`.
2. Install browser dependencies with `npm ci --ignore-scripts` and `npx playwright install --with-deps chromium`. After building, run `node scripts/browser.mjs --tool <id>`. Add `--dist` after `node scripts/production.mjs` for minified output. Run `npm test` and `npm run production` for full coverage. Check signed-out and signed-in views from narrow iPhone to native 4K. Include `scripts/browser/preferences.mjs` for cross-tab changes. Read failure summaries before opening traces.
3. Check GitHub Actions for `event: push` on the exact candidate SHA. The full workflow runs `build`, browser jobs, `accounts.yml` and `migration.yml` in parallel. Before promotion, `verify` requires all of them and both release manifests. Check `portau.yml` and `coin-browsers.yml` when their path filters match, including test edits. Skip waiting for filtered workflows and main-only deployment jobs on candidates. Account and migration coverage includes the isolated frame, alert runtime, old bookmarks, retirement worker, per-device opt-out, offline rollout and recovery. Distinguish simulated checks from tests on physical devices.
4. For context or performance work, compare `node scripts/context.mjs arbitrations --measure` and full versus focused `node scripts/browser.mjs --metrics` runs on the same build using `--tool arbitrations` for the latter. Source bytes bound full reads. Manifest bytes measure default output. For connector reads count UTF-8 excerpt bytes. These figures do not measure billing.

### Browser coverage and timing

- Run `node accounts/browser.mjs --audit-layout` for the optional guest and signed-in language sweep in `scripts/browser/locale-layout.mjs`. It rebuilds the optimized root site. Run it separately from other commands that use `dist/`.

- Use a `codex/benchmark/<name>` candidate to explicitly run all release checks for CI-only changes without deploying. Ordinary development branches and `main` still use their own diffs. Compare elapsed time for the entire workflow against a comparable candidate, including runner startup. Check the separate account and migration jobs as well as `verify`.
- `scripts/browser/plan.mjs` defines the matrix. Each build runs every tool in order at every functional size. Only independent browser contexts run concurrently. The smallest size also runs the separate layout suite. Reproduce a job with `node scripts/browser.mjs --shard 1440 --metrics` and add `--dist` for the minified build. Preserve shared state through offline reloads. Failure traces are grouped by build, width and attempt.
- `.github/actions/setup-chromium/action.yml` caches the headless shell separately from full Chromium. Use `full: true` for headed tests. When measuring speed, report whether the cache was populated and compare total runner time separately from elapsed time.
- After building the site and running `node accounts/build.mjs`, use `node accounts/browser.mjs --shard sync` for a focused account run. The other groups are `profiles` and `upgrades`. Keep the headed Chromium environment from `accounts.yml` for native notification tests. Omitting `--shard` runs the original complete sequence in either runner. Update `scripts/check-browser-plan.mjs` with any coverage changes.

## Release and recovery

- Read `docs/migration/README.md` and `docs/migration/RUNBOOK.md` before changing hosting. Follow the owner's production and DNS instructions. Preserve the account Worker's API, OAuth callbacks and legacy install metadata. Forward only validated public routes, modes and setup fragments. Keep authentication data out of redirects.
- For site releases, run `node scripts/release.mjs patch`, `minor` or an explicit higher version once. With only the connector edit `version.js` directly. Increase `CODEX_VERSION` for cached clients, set `CODEX_DISPLAY_VERSION` for users and use the cache version as `releaseOrder` if numbering differs. Keep patch notes concise, translated and historical. Documentation-only fixes need no site version bump.
- Fast-forward `main` only to the tested SHA. If `main` moved, integrate and retest. Never force-push. Development-only commits can leave `hosting/unified-tools` behind `main`. For an authorized site release, confirm `deploy-root` checked the account Worker's load preflight, advanced the hosting branch and verified the Cloudflare app before `publish` verified the Pages redirect. The root build's generated `dist/offline-shell.txt` must exactly match the final `dist/index.html`. Recheck affected tools, updates and icons.
- Manual runs and catalog candidates use the full release checks. The four-hour retry compares `main` with the hosting branch. When only development files differ or the refs match, it checks both public bundles against local manifests. Failed verification or pending site changes trigger the full recovery path.
- `scripts/watch_patches.py` checks patches every two hours. The four-hour catalog workflows use `scripts/build_drop_database.py` and `scripts/build_loadout_catalog.py`. They stage a temporary candidate, run the shared release workflow and use `scripts/check-refresh.sh` to verify parent and paths before promotion. Preserve retries for concurrent changes and failed publications.
