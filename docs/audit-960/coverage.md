# Codex Calcs 9.6.0 coverage checklist

The rows follow [tools.json](../../tools.json) in registry order. For each ID, the entry point is `tools/<id>.js`, the view is `templates/<id>.html` and the focused test is `scripts/browser/<id>.mjs`. The registry lists additional scripts in load order. Nightwave loads with the hub through `scripts/bundles.mjs`.

After a source build, run `node scripts/browser.mjs --tool riven` with the desired ID. Add `--dist` after building production. Run the full suite as well for cross-tool navigation, shared storage and offline recovery. This checklist describes test coverage. The release record tracks results for the integrated commit.

## All 17 tools

| Tool and ID | Key dependencies | Boundary checks |
| --- | --- | --- |
| Live Dashboard · `dashboard` | `tools/dashboard-*.js`, tracker models, world and Oracle feeds | Dashboard first and tracker first, stale fallback timestamps, newer empty feeds, shared weekly edits and corrected schedules. |
| Rivens · `riven` | `tools/riven/`, `data/riven-stats-and-weapons.js`, `tools/kuva-model.js`, `tools/roll-cost.js` | R0–R8 grades, physical stat restrictions, RV1–RV3 and legacy links, export, stale replacement and unreadable saves. Kuva tests cover equivalent slots, impossible targets, locks, splicing, early prices and budgets. |
| Weekly Tracker · `weekly` | `data/weekly.js`, shared preferences and clock | Independent Friday and Monday resets, hidden tasks, five shared Search Pulses, simultaneous changes and dashboard agreement. |
| Void Fissures · `fissures` | `tools/fissure-*.js`, `data/fissure-nodes.js`, world and standalone feeds | Path-specific stars, shared Railjack rotation, Tau, expired and empty lists, recovery, local clips and sound controls. |
| Arbitration Tracker · `arbitrations` | `tools/arbitration-schedule.js`, `data/arbitrations.js`, shared audio | Hour change, malformed schedules, unknown grades, filters, configurations, concurrent stars, plans, sounds and Discord copy limits. |
| Bounty Tracker · `bounties` | `tools/bounty-*.js`, `data/bounty-*.js`, `data/bounties.js`, Fornax and Oracle | Nested locations, three Tau hubs, reward expansion, pins versus mission favorites, delayed boards and fallback freshness. |
| Drop Database · `drops` | `data/drops.json`, `js/drop-codec.js`, `js/drop-hotfix.js`, catalog validator | Packed data round trip, enemy chance products, distinct reward tables, empty search, future cache timestamp and offline access. |
| Steel Path Honors · `teshin` | `data/incarnon.js`, `tools/weekly-rotations.js` | Reward, cost and purchase flag immediately before and at reset, full eight-week repeat and Steel Essence artwork. |
| Circuit Calendar · `circuit` | `data/incarnon.js`, `tools/weekly-rotations.js` | Normal and Steel Path rotations, simultaneous wishlist changes, reload, selected path and keyboard focus. |
| Galvanized Gunco Chart · `gunco` | `data/guncoData.js`, Riven weapon names | Search, no matches, clear, stance values, keyboard filters and localized headings. |
| Nightwave Rank ETA · `nightwave` | `i18n/tools/nightwave.js`, `js/codexTimezoneController.js` | Standing and act limits, same-day completion, immediately before and at Monday UTC, stale results and daylight saving transitions. |
| Loadout Randomizer · `loadout` | `data/loadouts.json`, starter catalog, `tools/loadout-families.js`, Incarnon data | Family identity, linked equipment, locks, exclusions, legacy and malformed imports, challenge controls and refresh without saving defaults. |
| Relic Probability · `relic` | `js/calculator-math.js`, saved settings | Refinement and rarity pairs, squad sizes, staggered versus shared copies, invalid runs, malformed settings and the 99.99% display ceiling. |
| Coin Toss · `coin` | `assets/lotus.webp`, `assets/natah.webp`, `assets/void.png` | Controlled outcomes, both faces during a flip, ten-flip history, reduced motion and automatic language changes. |
| Melee Duplicate · `duplicate` | `js/calculator-math.js`, `tools/duplicate-crit.js` | Damage optimum across critical tiers, normal and heavy attacks, mod ranks, zero and negative inputs, recovery after invalid input. |
| Helminth Invigorations · `invigorations` | `tools/invigoration-model.js`, `data/invigorations.js`, frame catalog and Oracle fixtures | Personal and public views, optional local memory, manual corrections, unknown IDs, partial responses and Monday rollover. |
| Portau · `portau` | `tools/portau-*.js`, `accounts/portau-connection.js`, `portau-server/` | Solo play, scoring, card conservation, trades, rematches, deadlines, silent connections and seat recovery without replaying a move. |

## Shared UI and services

| Area | Source and test paths | Coverage |
| --- | --- | --- |
| Navigation and accessibility | `js/calculatorRouter.js`, `js/homeToolPersonalizationScript.js`, `js/themes.js`, `scripts/browser/startup.mjs`, `scripts/browser/widescreen.mjs` | Direct links, history, defaults, hidden tools, reorder, keyboard focus, themes and touch emulation. Guest layout checks span narrow screens, 4K and ultrawide across 11 locales including Arabic RTL. |
| Shared state and time | `js/preferences.js`, `scripts/browser/preferences.mjs`, `scripts/browser/recovery.mjs`, `scripts/check-dashboard.mjs` | Delayed storage events, multiple tabs, unavailable storage, stale feeds, UTC resets and missing or repeated local hours. |
| Accounts | `accounts/account.mjs`, `accounts/bridge.js`, `accounts/preferences.mjs`, `accounts/identity.mjs`, `accounts/routes.mjs`, `accounts/test.mjs`, `accounts/browser.mjs` | Isolated Google and Discord fixtures, opaque frame, guest separation, renewals, stale revisions, incomplete replies, wrong account, same-owner draft recovery, logout and deletion. Review ownership rules with `accounts/isolation.sql` and `accounts/test-lifecycle.sql`. |
| Mission alerts | `js/alerts.js`, `js/desktop.js`, `js/push.js`, `push/worker.mjs`, `push/missions.mjs`, `push/store.mjs` | Independent devices on one account, updates on return, sign-out during renewal, Arbitration, Fissure and Bounty registration, matching, delayed first scans, expiry, removal, duplicate suppression, removal of quiet hours, retry and click routing. See `scripts/check-desktop.mjs`, `scripts/check-push.mjs`, `scripts/browser/sitewide.mjs`, `push/test.mjs` and `push/runtime-check.mjs`. |
| Feedback and aggregate counts | `js/feedbackScript.js`, `js/siteVisitsCounter.js`, `js/accountCount.js`, `scripts/browser.mjs`, `scripts/check-offline.mjs` | Mock Turnstile failure and retry, pending submission with a newer draft, fallback totals and guest versus signed-in requests. No real feedback submissions. |
| Installation and efficiency | `templates/sw.js`, `js/updates.js`, `scripts/check-offline.mjs`, `scripts/audit-startup.mjs`, `scripts/audit-rollback.mjs`, `accounts/browser.mjs` | Hub-only first visit, offline catalogs, upgrades, damaged shell and script repair, cold and warm loads, idle traffic and repeated tool switches. |
| Builds and data | `scripts/check.mjs`, `scripts/check-riven.mjs`, `scripts/check-kuva.mjs`, `scripts/check-portau.mjs`, `scripts/test_catalogs.py`, `.github/workflows/` | Registry and translations, model tests, source and production builds, catalog conversion, scheduled refresh paths and separate account, browser and multiplayer jobs. |

## Evidence limits

Kuva estimates assume equally likely unlocked layouts and uniform eligible stats. Riven grade bands are community estimates. GunCO reflects the bundled sheet. In-game overrides can affect Invigoration predictions. Fixture checks validate calculations and behavior against supplied data. Current game balance, unlisted drop rates and future rotations require independent confirmation.

Browser emulation and isolated providers leave live OAuth consent, deployed database policies, real notification acceptance, physical lock-screen receipt, installed-app behavior and cross-domain migration for separate verification. Language checks cover switching, layout and selected strings. They do not establish full translation accuracy.
