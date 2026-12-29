# Working on Unified Tools

Start with [AGENTS.md](../AGENTS.md). Use [compact checks](../README.md#compact-checks) for combined briefs, excerpts and progress. Keep topic tags with their headings. Keep handoffs separate by task and include the goal, constraints, branch, SHA, changes, checks and next step.

## Development tools
<!-- for: development -->

- Run `node scripts/report.mjs development`, syntax-check changed JS and run applicable unit/catalog tests. Verify the push’s `changes` job. No publication or version bump.
- Test allowlist additions alone and mixed in `scripts/check-release-scope.mjs`. Exclude builds, Workers and catalogs. Keep CI syntax checks.
- Maintain maps and instructions with sources. `--check` warns on stale lists and fails on broken guidance, sources or anchors.

## Interface and languages
<!-- for: ui -->

- Keep the theme, hollow icons, shared controls, short labels, stylesheet-relative URLs and external large images. Test icons, dropdowns, focus, keyboard, touch and Back. Include `hub` for navigation/tours, `extend` for new tools/locales.
- Use `codexResolvedLanguage()`, English fallback, browser `auto`, `zh`, `zh-Hant`, Arabic RTL, localized language names and official terms. Preserve player/preset names. Switch every locale live in both modes. Check accessible names, labels, tooltips, errors, dialogs, notifications and patch notes.
- Keep single language, timezone and 12/24-hour controls, `codexTime` and independent cross-tab clock and timezone edits.

## Adding tools or locales
<!-- for: extend -->

- For a new tool, add a stable ID, dependencies, template, icon, visibility styles, translated strings and browser assertions. Reuse the card and back controls. Register CSS in `templates/shell.html` and nonstandard offline assets in the build. Initialize once and handle later view, language and timezone changes. Keep Nightwave's early hub updates and the shared bundle order.
- Cover every locale in the [source index](#source-index). English is the base language. `auto` detects the browser language. Keep `scripts/languages.mjs`, `scripts/locales.mjs`, `templates/home.html`, startup detection, runtime support, signed-in validation and tests in sync when adding locales.
- Keep dictionary precedence in `scripts/locale-maps.js` and precache every locale in the worker. Update `tools.json` and `scripts/owners.mjs` for new tools and document entry points and checks.
- Add one practical tip per tool and locale in `i18n/search-guides.json`. Hub translations supply the public titles and descriptions by default. Use `i18n/search-titles.json` or `i18n/search-descriptions.json` for complete sets of more specific wording. See [localized search pages](../README.md#localized-search-pages).

## Sign-in, preferences and sync
<!-- for: accounts preferences sharing -->

- Use `js/preferences.js` across tabs. Validate both channel ends. Share only static caches. Request only public drops/loadouts catalogs. Never sync credentials, raw storage, feedback, custom audio, game sessions or live snapshots.
- Keep revision checks. Test concurrent writes, stale tabs, retries, conflict review and sign-out. Preserve optional Portau usernames, mutual friends and authenticated inbox reads on change signals without idle polling.
- Validate the combined settings against the 200,000-byte UTF-8 limit before retrying a conditional save. If they do not fit, keep the validated draft in memory. Retry reads the latest revision first. Load latest asks before discarding unsaved changes.
- Weekly Tracker replays unsaved actions under the existing lock against fresh counts. Respect Monday and Friday reset periods separately and recheck the five shared Search Pulses. Test two tabs after a failed write and one click with storage blocked.

## Friends, inbox and shared setups
<!-- for: sharing -->

- Validate in Worker, channel and tool. Preserve titles. Preview Riven setups, Arbitration filters/plans, Loadout exclusions and Fissure/Bounty groups before applying. Accept after successful sync. Separate group saves from adding favorites. Confirm preset deletion.
- Bind each Loadout file read to the selected preset and current settings. Switches, edits, deletions and newer imports must invalidate the old read.

## Portau
<!-- for: portau -->

- Keep Portau in the current view. Use `portau-link.html` for signed-in multiplayer, with `accounts/portau-connection.js`, `tools/portau-{connection,link,social}.js` and `portau-server/worker.mjs`. Scope saved seats to the login. Test mouse and touch moves, invite cancellation, reconnects and rematches. Only verified friend matches count toward records.

## Hub, introductions and support
<!-- for: hub -->

- Default to Live Dashboard. Keep first-visit guest tips ending with account then support. Preserve tour markers, explicit routes, legacy Riven fragments, shared setups, later defaults, saved builds and `codex-tool-order-v2`.
- Change the default only after the hidden tools list saves. A failed hide keeps the card visible and the startup choice intact.
- Keep Ko-fi outside the signed-in sandbox. By default contact it only when opening Support the Channel. Early loading on deliberate hover or press requires the visitor’s opt-in in the outer dialog, expires on reload or sign-out and must never run on startup or during the introduction. Remove unused frames on cancellation or timeout. Keep the direct link visible and the localized loading message behind the frame so a usable form never waits on images. Test with a local fixture only.

## Feedback
<!-- for: feedback -->

- Test locally with `feedback/test.mjs`, `scripts/browser.mjs` and `accounts/browser.mjs --shard profiles`. In `js/feedbackScript.js` sign only with a public handle. Omit anonymous, unnamed and signed-out signatures.

## Riven
<!-- for: riven -->

- Preserve category restrictions, exclusive stats, rank scaling and the frozen RV1 dictionary. R8 uses RV1, R0 uses RV2 and ranks 1–7 use RV3 with a rank byte. Missing rank means R8. Run `node scripts/check-riven.mjs`.

## Dashboard
<!-- for: dashboard -->

- Live Dashboard polls only while visible. Use `tools/dashboard-{data,panels,details,layout}.js` and `tools/dashboard.js`. Reuse tracker models and local preferences. For public recovery see `js/rotations.js`, `accounts/{rotations,rotation-recovery}.mjs` and `push/missions.mjs`. Preserve each section's source time and expiry. Test partial feeds, delayed responses, outages and both loading orders with `scripts/browser/{feeds,recovery}.mjs`.

## Nightwave
<!-- for: nightwave -->

- Keep the hub strings and manual rank forecast in the startup bundle. Load `tools/nightwave-acts.js` only for Nightwave. It reads the [public Nightwave feed](https://api.warframestat.us/pc/nightwave) without credentials or a referrer. The existing dashboard snapshot and public rotation backup can supply still-active acts during an outage.
- Share act names and dates with the Dashboard. The challenge view passes a validated season end to the calculator in memory. Only count resets strictly before that time. Recalculate when the deadline changes and label forecasts without a known season end.
- Use the feed's Standing values and full objectives. For missing descriptions check [Warframe's Nightwave page](https://www.warframe.com/en/nightwave) and [Update 43.5](https://forums.warframe.com/topic/1519693-psn-update-435-amirs-shockwave/). Keep replacements independent of the current rotation. Check both act and season deadlines, including after a suspended tab resumes. Exercise the fixtures in `scripts/browser/{nightwave,feeds,recovery}.mjs`.

## Tracker alerts and audio
<!-- for: fissures bounties arbitrations teshin offline -->

- Monitor enabled favorites across views in `js/alerts.js`. Match `js/{alert-tools,desktop,push,push-controls}.js`, `templates/sw.js` and `push/`. Test Fissures, Bounties, Arbitrations and starred Steel Path Honors for opt-outs, deep links and one alert per occurrence across tabs/providers. Keep audio local, user clips in IndexedDB and bundled clips in `assets/alerts/`.

## Fissures
<!-- for: fissures -->

- For Void Fissures use `tools/fissure-{model,favorites,audio,clips}.js` and `tools/fissures.js`. Both paths share the Railjack rotation and one favorite per node. Key other favorites by path and node. Open the matching tab for saved favorites. Preserve Tau node identities in `data/fissure-nodes.js`. Register hub labels before the shared translator starts.

## Arbitrations
<!-- for: arbitrations -->

- Preserve separate storage, stateless audio and credits in `templates/arbitrations.html`. Unknown grades use `?`. Offline schedule uses `tools/arbitration-schedule.js` and `data/arbitrations.js`.

## Bounties, drops and Invigorations
<!-- for: bounties drops invigorations -->

- Preserve exact bounty level ranges for reward lookup and search all drop tables. Keep Helminth Invigorations marked Beta. Preserve platform-aware names, visit history and separate accuracy for frames and buff slots.

## Offline catalogs
<!-- for: drops loadout offline -->

- Defer large catalogs until after startup. Share downloads via `js/offline.js` and `templates/sw.js`. Test first use offline after only visiting the hub and catalog updates without a site version bump.
- When cache access fails, fetch the public index without query parameters and validate the response against the release. Keep checking each file on use. Only a completed audit can record its time on the build marker. Check the marker, clock and file list before skipping a scan for up to six hours.

## Site checks
<!-- for: site -->

1. Check Cloudflare builds, jobs and redirects. Isolate sign-in fixtures. Use `npm run dev` or offline `npm run preview`. Include `startup` or `browser` for startup, matrix, shard or retry work.
2. Set up `npm ci --ignore-scripts`, `npx playwright install --with-deps chromium` and `beautifulsoup4==4.14.3`. Run `npm run check`, `python3 scripts/test_catalogs.py` and `node scripts/browser.mjs --tool <id>`. Build `node scripts/production.mjs` before `--dist`.
3. Run **both** `npm test` and `npm run production`. Append `-- --parallel` for concurrent local widths. Check both account modes from narrow iPhone to native 4K and cross-tab preferences. Identify simulations.
4. Require exact push `verify` for build, browsers, accounts, migration and both manifests. Check matching `portau.yml` and `coin-browsers.yml` paths including tests. Expect filtered and main-only skips on candidates. Hosting can trail development commits.

## Startup and account performance
<!-- for: startup -->

- See `node scripts/context.mjs offline startup` and README for the startup benchmark. Vary identity, settings and token refresh independently. Keep one verified load on ordinary returns and discard pending replies on a guest transition or login change. Check the production handoff with the `upgrades` shard.
- Set the guest aggregate counter path before starting the optional remote script. Keep it out of the account frame and offline requirements. The deferred version script can offer a localized reload even when the launcher fails. Keep reloads user-initiated.
- See [account placement](../accounts/README.md#session-placement-and-regional-testing). Only new root sessions can receive a placement hint. Test quick reloads during installation and after a complete install. Use identical provider delays across local builds and report regional timing separately.
- A first install waits for readiness or three seconds. Test a first-session disconnect, ordinary and forced reloads, deferred and accepted updates and same-version catalog changes. Only the exact public frame build gets a short browser cache lifetime. Check root and index validators in `hosting/check-runtime.sh`. The edge may strip HTML ETags. Verify that a browser without a service worker revalidates by deployment date and downloads the page again after a deployment or rollback.
- Keep English in home and load one pack after resolving the guest or verified account language. Only a verified handoff can prepare that pack in the parent. Check the first frame, Auto, RTL and offline switches. A stalled pack gets up to 250 ms after the tool is ready before the English fallback opens. Edit the dictionaries listed in `scripts/locales.mjs`.

## Browser matrix, shards and retries
<!-- for: browser widescreen -->

- Run `node accounts/browser.mjs --audit-layout` for the optional guest and signed-in language sweep in `scripts/browser/locale-layout.mjs`. It rebuilds the optimized root site. Run it separately from other commands that use `dist/`.
- On capable machines, `node scripts/browser.mjs --parallel` runs each width in its own context alongside the sitewide and layout checks. It works with `--tool`, `--dist` and `--metrics`. Avoid `--parallel` with a shard, `--wide` or a shared `PORTAU_TEST_ORIGIN`. Keep the serial default for constrained machines.
- `scripts/browser/plan.mjs` defines the matrix. Each build runs every tool in order at every functional size. Only independent browser contexts run concurrently. The smallest size also runs the separate layout suite. Reproduce a job with `node scripts/browser.mjs --shard 1440 --metrics` and add `--dist` for the minified build. Preserve shared state through offline reloads. Failure traces are grouped by build, width and attempt.
- After building the site and running `node accounts/build.mjs`, use `node accounts/browser.mjs --shard sync` for a focused account run. The other groups are `profiles` and `upgrades`. Keep the headed Chromium environment from `accounts.yml` for native notification tests. Omitting `--shard` runs the original complete sequence in either runner. Update `scripts/check-browser-plan.mjs` with any coverage changes.
- Account and migration tests cover isolated frames, alerts, bookmarks, worker retirement, per-device opt-out, offline rollout and recovery. Review failure summaries before opening traces.

## Measuring changes
<!-- for: performance -->

- Compare `node scripts/context.mjs arbitrations --measure` and `node scripts/browser.mjs --metrics` with and without `--tool arbitrations` on one build. Separate source, manifest and UTF-8 excerpt bytes.
- Compare the same work, excerpts and failures. Count each version’s instructions. Compare raw and summarized logs from one run. Name the tokenizer. Separate time, text and billing. See `--guide ci` for CI timings.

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

For an approved release, prepare the final version and translations on the candidate before the complete pass. Use focused checks during editing. Keep required local commands, candidate CI and main deployment checks separate. If any tested input changes, recheck it. Distinguish the tested revision, main, hosting, verified production and redirects.

## Source index

- **Tools (18)** dashboard riven weekly fissures arbitrations bounties drops teshin circuit gunco nightwave loadout relic coin duplicate ehp invigorations portau <!-- context:Tools -->
- **Shared topics (12)** widescreen themes timezone preferences translations accounts sharing development release offline hub feedback <!-- context:Shared topics -->
- **Locales (16)** en ar es pt fr ru de it pl zh ja ko tr uk th zh-Hant <!-- context:Locales -->

Start with `node scripts/context.mjs <topic> [section]`. Use a tool ID from `tools.json` or a shared topic such as `translations`, `preferences`, `offline` or `release`. Try `dashboard feeds`, `riven sharing`, `bounties rewards`, `fissures sharing`, `teshin alerts`, `loadout import` or `weekly writes`. Add `--index` for function locations. Keep `scripts/owners.mjs` current and validate its anchors with `node scripts/context.mjs --check`.

| Change | Source |
| --- | --- |
| Tool IDs, hub order, English labels and dependencies in load order | `tools.json`, `templates/card.html`, `templates/icons/<id>.html`, `templates/home.html`, `templates/<id>.html` |
| Shell, global dialogs, styles and bundles | `templates/shell.html`, `scripts/{build,bundles,shell}.mjs`, `css/` |
| Channel support dialog and links | `templates/{home,shell}.html`, `js/{channelSupport,supportDialog}.js`, `css/{hub,support}.css`, `accounts/{bridge.js,account.mjs}`, `scripts/browser/{sitewide,locale-layout}.mjs` |
| Local development and artwork | `scripts/{dev,check-dev,prepare-icons}.mjs`, `assets/README.md`, `assets/source/`, `assets/icons/` |
| Startup, routes, default page, lazy loading, hide and reorder | `js/{account-hints,launch,calculatorRouteBoot,calculatorRouter,tool-loader,homeToolPersonalizationScript}.js` |
| Appearance, local preferences and time | `js/{preferences,theme-preference,themes,codexTimezoneController}.js`, `css/themes.css` |
| Shared, Riven, tool and account translations | `scripts/{locales.mjs,locale-maps.js}`, `i18n/{rivenI18n,rivenDisplayTranslations,equipment,codex_game_terms}.js`, `i18n/locales/<lang>.js`, `i18n/tools/`, `i18n/{interface,archimedea}.json`, `accounts/words.mjs` |
| Tool behavior, shared math and browser tests | `tools/<id>.js`, `js/calculator-math.js`, `scripts/browser/<id>.mjs` |
| Riven stats, grades, results, choices and tables | `tools/riven/{stats,grades,render,options,tables}.js`, `data/riven-stats-and-weapons.js` |
| Riven picker, saves, sharing, import and copy | `tools/riven.js`, `tools/riven/{picker,saved,dialog,codes,restore,export}.js` |
| Kuva costs, Melee Duplicate and Helminth forecasts | `tools/{kuva-model,roll-cost,duplicate-crit,invigoration-model,invigorations}.js`, `data/invigorations.js` |
| Weekly tasks, Circuit and Steel Path Honors | `data/{weekly,incarnon}.js`, `tools/{weekly,weekly-rotations,circuit,teshin}.js` |
| Drops, equipment and bounty tables | `scripts/catalog.mjs`, `js/{catalog-validation,drop-codec,drop-hotfix}.js`, `tools/{drops,drop-odds,loadout,loadout-families,bounty-rewards}.js` |
| Account shell, authentication, sync and conflict handling | `accounts/{account,identity,routes,preferences,worker}.mjs`, `accounts/bridge.js`, `js/accountLink.js`, `scripts/{audit-account-startup,account-placement}.mjs` |
| Built-in tracker sounds and custom playback | `assets/alerts/`, `scripts/alert-clips.mjs`, `tools/fissure-{audio,clips}.js` |
| Guest introductions, account menu and disclaimers | `js/{rivenShareVisitGuard,shareWelcomeController,accountLink,channelSupport,aiDisclaimerLogic}.js`, `accounts/{account.css,shares.html,privacy.html,privacy.md,terms.html,terms.md}`, `scripts/browser/{startup,disclaimers}.mjs` |
| Friends, inbox and shared presets | `accounts/{shares.html,shares.css,shares.mjs,share-words.mjs,share-protocol.js}`, `portau-server/{social,share-formats}.mjs`, `tools/favorite-groups.js` |
| Version, patch history and offline updates | `version.js`, `data/patchNotesData.js`, `i18n/rivenPatchTranslation.js`, `js/{version-display,updates,offline}.js`, `templates/sw.js` |
| Hosting, redirects and alert retirement | `hosting/{site,www,targets,build-redirect,verify-live}.mjs`, `hosting/retire-sw.js`, `stop-alerts.html`, `js/legacy-alerts.js`, `css/legacy-alerts.css` |

Edit sources and rebuild. Generated outputs include root `index.html`, `privacy.html`, `terms.html`, `sw.js`, `js/registry.js`, `css/bundle.css`, `data/bounty-rewards.js`, `build-assets.json`, `generated-*` bundles in `js/`, `css/` and `i18n/`, `accounts/public/`, `push/generated.mjs`, `dist/` and `redirect-dist/`. The root policy pages come from `accounts/`.

Skip generated files, embedded artwork, `data/drops.json` and `data/loadouts.json` in routine searches. Filter large GitHub responses before returning text. Show short matches and summaries in chat.
