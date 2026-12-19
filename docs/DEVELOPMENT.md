# Working on Unified Tools

Start with [AGENTS.md](../AGENTS.md). Run `node scripts/context.mjs <topic> [section] --brief` for the relevant sources and instructions. `node scripts/context.mjs --guide <name>` prints instructions alone. Use the source index below for cross-cutting changes. Keep the topic tags with their headings.

## Development tools
<!-- for: development -->

- The development checks run the release scope, browser plan, local server and reporting tests plus source validation. `--sync-agents` only updates marked lists from `tools.json`, `scripts/owners.mjs` and `scripts/locales.mjs`. `--check` warns on stale lists and fails on broken sources, anchors or guidance. Keep hand-written rules outside generated lines.
- Maintain these instructions as part of the change. Use verified sources, tests and workflows to resolve stale guidance. Preserve unrelated rules, saved data, privacy and compatibility. Never revert valid work just to match old guidance. New tools need real entry points, checks and guidance in the map.
- The development allowlist excludes runtime files. Check public build inputs, Workers and catalog generators before adding a helper. Exercise both standalone and mixed changes in `scripts/check-release-scope.mjs`. The `changes` job syntax-checks modified modules. Keep deployment and full site jobs skipped on ordinary development changes.

## Interface and languages
<!-- for: ui -->

- Keep the clean theme, hollow icons, concise labels and shared controls. Resolve CSS URLs from stylesheets. Keep large images out of code. Test icons, dropdowns, focus, keyboard, touch and back navigation. For navigation or tours read the `hub` brief. For new tools or locales also read `--guide extend`.
- Use `codexResolvedLanguage()` with English fallback, browser detection via `auto`, `zh`, `zh-Hant`, Arabic RTL and localized language names. Keep player and preset names intact. Prefer official terms. Check live language changes for all locales in both modes, including accessible names, labels, tooltips, errors, dialogs, notifications and patch notes.
- Keep one language selector, one timezone selector and the 12/24-hour clock control. Use `codexTime` helpers. Preserve independent clock and timezone edits across tabs.

## Adding tools or locales
<!-- for: extend -->

- For a new tool, add a stable ID, dependencies, template, icon, visibility styles, translated strings and browser assertions. Reuse the card and back controls. Register CSS in `templates/shell.html` and nonstandard offline assets in the build. Initialize once and handle later view, language and timezone changes. Keep Nightwave's early hub updates and the shared bundle order.
- Cover every locale in AGENTS.md. English is the base language. `auto` detects the browser language. Keep `scripts/locales.mjs`, `templates/home.html`, startup detection, runtime support, signed-in validation and tests in sync when adding locales.
- Keep dictionary precedence in `scripts/locale-maps.js` and precache every locale in the worker. Update `tools.json` and `scripts/owners.mjs` for new tools and document entry points and checks.

## Sign-in, preferences and sync
<!-- for: accounts preferences sharing -->

- Keep guest data local. Use `js/preferences.js` for preference changes and cross-tab coordination. Keep the signed-in calculator in its opaque frame with in-memory storage. Validate messages at both ends of each private channel. Restrict catalog requests to the public drops and loadouts catalogs. Share static caches across modes. Exclude credentials, raw storage, feedback, custom audio, game sessions and live snapshots from cloud preferences. Never cache private responses.
- Use revision checks for signed-in edits. Test simultaneous writes, stale tabs, retries, review of conflicts and sign-out. Keep optional public usernames and mutual friends in the existing Portau directory. Use change signals and authenticated reads for inbox updates. Avoid idle account polling.

## Friends, inbox and shared setups
<!-- for: sharing -->

- Validate shares in the Worker, channel and receiving tool. Preserve titles and preview Riven setups, Arbitration filters and plans, Loadout exclusions and Fissure or Bounty groups before applying them. Finish acceptance after successful sync. Saving a group and adding favorites are separate actions. Confirm preset deletion.

## Portau
<!-- for: portau -->

- Keep Portau in the current view. Use `portau-link.html` for signed-in multiplayer, with `accounts/portau-connection.js`, `tools/portau-{connection,link,social}.js` and `portau-server/worker.mjs`. Scope saved seats to the login. Test mouse and touch moves, invite cancellation, reconnects and rematches. Only verified friend matches count toward records.

## Hub, introductions and support
<!-- for: hub -->

- Default to Live Dashboard. Keep guest introductions in the first visit only, ending with the Support the Channel tip after the account tip. Preserve existing tour markers for returning players. Respect explicit routes, legacy Riven fragments, shared setups and subsequent default choices. Preserve saved builds, URLs, storage keys and `codex-tool-order-v2`.
- Load the Ko-fi panel only when a visitor opens Support the Channel. Keep it outside the signed-in calculator sandbox and unload it on close. Preserve the direct link for blocked embeds. Use a local fixture in automated checks and never submit a payment.

## Feedback
<!-- for: feedback -->

- Preserve the aggregate GoatCounter counter. Do not add tracking or credentials. Use fixtures and disposable accounts. Keep feedback tests local with `feedback/test.mjs`, `scripts/browser.mjs` and `accounts/browser.mjs --shard profiles`. In `js/feedbackScript.js`, use only the public handle for a signed-in signature. Omit the signature when anonymous, unnamed or signed out. Never submit real feedback.

## Riven
<!-- for: riven -->

- Keep non-guaranteed probabilities below 100%. Test formula changes against known values. Preserve Riven category restrictions, mutually exclusive stats, rank scaling and the frozen RV1 dictionary. R8 uses RV1, R0 uses RV2 and ranks 1–7 use RV3 with an explicit rank byte. Missing rank means R8. Run `node scripts/check-riven.mjs`.

## Dashboard
<!-- for: dashboard -->

- Live Dashboard polls only while visible. Use `tools/dashboard-{data,panels,details,layout}.js` and `tools/dashboard.js`. Reuse tracker models and local preferences. For public recovery see `js/rotations.js`, `accounts/{rotations,rotation-recovery}.mjs` and `push/missions.mjs`. Preserve each section's source time and expiry. Test partial feeds, delayed responses, outages and both loading orders with `scripts/browser/{feeds,recovery}.mjs`.

## Tracker alerts and audio
<!-- for: fissures bounties arbitrations teshin offline -->

- Keep enabled favorites monitoring across views through `js/alerts.js`. Match the fixed adapters in `js/alert-tools.js`, `js/{desktop,push,push-controls}.js`, `templates/sw.js` and `push/`. Cover Fissures, Bounties, Arbitrations and starred Steel Path Honors. Check opt-outs, accurate deep links and one alert per occurrence across tabs and providers. Keep tracker audio controls local, user clips in IndexedDB and bundled clips in `assets/alerts/`.

## Fissures
<!-- for: fissures -->

- For Void Fissures use `tools/fissure-{model,favorites,audio,clips}.js` and `tools/fissures.js`. Both paths share the Railjack rotation and one favorite per node. Key other favorites by path and node. Open the matching tab for saved favorites. Preserve Tau node identities in `data/fissure-nodes.js`. Register hub labels before the shared translator starts.

## Arbitrations
<!-- for: arbitrations -->

- Keep Arbitration storage separate, the shared audio factory stateless and the credits in `templates/arbitrations.html`. Unknown grades use `?`. See `tools/arbitration-schedule.js` and `data/arbitrations.js` for the offline schedule.

## Bounties, drops and Invigorations
<!-- for: bounties drops invigorations -->

- Preserve exact bounty level ranges for reward lookup and search all drop tables. Keep Helminth Invigorations marked Beta. Preserve platform-aware names, visit history and separate accuracy for frames and buff slots.

## Offline catalogs
<!-- for: drops loadout offline -->

- Defer large catalogs until after startup. Share downloads via `js/offline.js` and `templates/sw.js`. Test first use offline after only visiting the hub and catalog updates without a site version bump.

## Site checks
<!-- for: site -->

1. Use `npm run dev` for local edits or `npm run preview` after `npm ci` for optimized offline behavior. Keep sign-in tests on isolated account fixtures. For startup work see `--guide startup`.
2. Run `npm run check` (or `node scripts/build.mjs` then `node scripts/check.mjs`) for build, anchors, translations, data, math and regressions. Run `python3 scripts/test_catalogs.py` with `beautifulsoup4==4.14.3`.
3. Set up with `npm ci --ignore-scripts` and `npx playwright install --with-deps chromium`. After building run `node scripts/browser.mjs --tool <id>`. For `--dist` first run `node scripts/production.mjs`. Run both `npm test` and `npm run production`. Check signed-out and signed-in layouts from narrow iPhone to native 4K and cross-tab preferences. Distinguish simulations from devices. For browser matrix changes, shards or retries read `--guide browser`.
4. Require push CI on the exact SHA. `verify` must cover build, browsers, accounts, migration and both manifests. Check `portau.yml` and `coin-browsers.yml` when paths match, including tests. Skip filtered and main-only jobs on candidates. Development changes can leave hosting behind main.

## Startup and account performance
<!-- for: startup -->

- See `node scripts/context.mjs offline startup` and README for the startup benchmark. Vary identity, settings and token refresh independently. Keep one verified load on ordinary returns and discard pending replies on a guest transition or login change. Check the production handoff with the `upgrades` shard.

## Browser matrix, shards and retries
<!-- for: browser widescreen -->

- Run `node accounts/browser.mjs --audit-layout` for the optional guest and signed-in language sweep in `scripts/browser/locale-layout.mjs`. It rebuilds the optimized root site. Run it separately from other commands that use `dist/`.
- `scripts/browser/plan.mjs` defines the matrix. Each build runs every tool in order at every functional size. Only independent browser contexts run concurrently. The smallest size also runs the separate layout suite. Reproduce a job with `node scripts/browser.mjs --shard 1440 --metrics` and add `--dist` for the minified build. Preserve shared state through offline reloads. Failure traces are grouped by build, width and attempt.
- After building the site and running `node accounts/build.mjs`, use `node accounts/browser.mjs --shard sync` for a focused account run. The other groups are `profiles` and `upgrades`. Keep the headed Chromium environment from `accounts.yml` for native notification tests. Omitting `--shard` runs the original complete sequence in either runner. Update `scripts/check-browser-plan.mjs` with any coverage changes.
- Account and migration tests cover isolated frames, alerts, bookmarks, worker retirement, per-device opt-out, offline rollout and recovery. Review failure summaries before opening traces.

## Measuring changes
<!-- for: performance -->

- Compare `node scripts/context.mjs arbitrations --measure` and full versus focused `node scripts/browser.mjs --metrics` on one build. Add `--tool arbitrations` for the focused run. Source bytes bound full reads. Manifest bytes measure default output. Count UTF-8 excerpt bytes for connectors.
- Measure context on identical work, including the guide, excerpts and diagnostics. Compare raw and compact output from the same run. Record the tokenizer. Separate elapsed time, text volume and billing. For CI timings read `--guide ci`.

## CI timing
<!-- for: ci -->

- Use a `codex/benchmark/<name>` candidate to explicitly run all release checks for CI-only changes without deploying. Ordinary development branches and `main` still use their own diffs. Compare elapsed time for the entire workflow against a comparable candidate, including runner startup. Check the separate account and migration jobs as well as `verify`.
- `.github/actions/setup-chromium/action.yml` caches the headless shell separately from full Chromium. Use `full: true` for headed tests. When measuring speed, report whether the cache was populated and compare total runner time separately from elapsed time.

## Production releases
<!-- for: release -->

- Read `docs/migration/README.md` and `docs/migration/RUNBOOK.md` before changing hosting. Follow the owner's production and DNS instructions. Preserve the account Worker's API, OAuth callbacks and legacy install metadata. Forward only validated public routes, modes and setup fragments. Keep authentication data out of redirects.
- For site releases, run `node scripts/release.mjs patch`, `minor` or an explicit higher version once. With only the connector edit `version.js` directly. Increase `CODEX_VERSION` for cached clients, set `CODEX_DISPLAY_VERSION` for users and use the cache version as `releaseOrder` if numbering differs. Keep patch notes concise, translated and historical. Documentation-only fixes need no site version bump.
- Fast-forward `main` only to the tested SHA. If `main` moved, integrate and retest. Never force-push. Development-only commits can leave `hosting/unified-tools` behind `main`. For an authorized site release, confirm `deploy-root` checked the account Worker's load preflight, advanced the hosting branch and verified the Cloudflare app before `publish` verified the Pages redirect. The root build's generated `dist/offline-shell.txt` must exactly match the final `dist/index.html`. Recheck affected tools, updates and icons.
- Manual runs and catalog candidates use the full release checks. The four-hour retry compares `main` with the hosting branch. When only development files differ or the refs match, it checks both public bundles against local manifests. Failed verification or pending site changes trigger the full recovery path.
- `scripts/watch_patches.py` checks patches every two hours. The four-hour catalog workflows use `scripts/build_drop_database.py` and `scripts/build_loadout_catalog.py`. They stage a temporary candidate, run the shared release workflow and use `scripts/check-refresh.sh` to verify parent and paths before promotion. Preserve retries for concurrent changes and failed publications.

For a combined feature and approved release, prepare the final version and translations on the candidate before the complete pass. Use focused checks during editing. Keep required local commands, candidate CI and main deployment checks separate. If any tested input changes, recheck it. Distinguish the tested revision, main, hosting, verified production and redirects.

## Source index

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
| Weekly tasks, Circuit and Steel Path Honors | `data/{weekly,incarnon}.js`, `tools/{weekly,weekly-rotations,circuit,teshin}.js` |
| Drops, equipment and bounty tables | `scripts/catalog.mjs`, `js/{catalog-validation,drop-codec,drop-hotfix}.js`, `tools/{drops,drop-odds,loadout,loadout-families,bounty-rewards}.js` |
| Account shell, authentication, sync and conflict handling | `accounts/{account,identity,routes,preferences,worker}.mjs`, `accounts/bridge.js`, `js/accountLink.js` |
| Guest introductions, account menu and disclaimers | `js/{rivenShareVisitGuard,shareWelcomeController,accountLink,channelSupport,aiDisclaimerLogic}.js`, `accounts/{account.css,shares.html,privacy.html,privacy.md,terms.html,terms.md}`, `scripts/browser/{startup,disclaimers}.mjs` |
| Friends, inbox and shared presets | `accounts/{shares.html,shares.css,shares.mjs,share-words.mjs,share-protocol.js}`, `portau-server/{social,share-formats}.mjs`, `tools/favorite-groups.js` |
| Version, patch history and offline updates | `version.js`, `data/patchNotesData.js`, `i18n/rivenPatchTranslation.js`, `js/{version-display,updates,offline}.js`, `templates/sw.js` |
| Hosting, redirects and alert retirement | `hosting/{site,www,targets,build-redirect,verify-live}.mjs`, `hosting/retire-sw.js`, `stop-alerts.html`, `js/legacy-alerts.js`, `css/legacy-alerts.css` |

Edit sources and rebuild. Generated outputs include root `index.html`, `privacy.html`, `terms.html`, `sw.js`, `js/registry.js`, `css/bundle.css`, `data/bounty-rewards.js`, `build-assets.json`, `generated-*` bundles in `js/`, `css/` and `i18n/`, `accounts/public/`, `push/generated.mjs`, `dist/` and `redirect-dist/`. The root policy pages come from `accounts/`.

Skip generated files, embedded artwork, `data/drops.json` and `data/loadouts.json` in routine searches. Filter large GitHub responses before returning text. Show short matches and summaries in chat.
