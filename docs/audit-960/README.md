# Codex Calcs 9.6.0 stabilization review

**December 14, 2026 · Candidate for the existing GitHub Pages site.** Production needs owner approval. The separate domain launch remains a later decision.

[Tool and service checklist](coverage.md) · [Reproductions, impact and fixes](findings.md) · [Storage inventory](storage.md) · [Branch checks](https://github.com/Unified-Codex/Codex-Calculators/actions?query=branch%3Acodex%2Faccounts-stabilization-960)

## Release notes for players

- Interrupted saves get better recovery. If the session expires, keep the original tab open and sign back into the same account to recover a draft. Review conflicts before discarding changes.
- Newer edits to saved Rivens, weekly tasks, Circuit rewards, Arbitration plans and favorites have more protection against stale tabs.
- **Quiet hours have been removed. Enabled alerts may arrive at any hour, including on previously muted devices.** To stop a tracker, open **Alerts while closed** on that device. To schedule silence, use device Focus or Do Not Disturb. The Arbitration schedule display filter still works independently.
- After changing favorites on one device, reopen the app on the others, let the save load and check the tracker shows **On**. A signed-in device with alerts enabled checks for changes when you return, even after a brief absence. A device that stays closed cannot update its watch list. Each device needs its own enrollment. Push subscriptions stay separate from account data. A test notification checks one route and does not verify a scheduled match.
- When both local notifications and push are on, an open tracker can back up a new match after 15 seconds without a successful push display receipt. Background timers may be delayed. Closed or suspended apps depend on Web Push.
- The update also improves recovery of missing offline files, stale live rotations, stalled Portau games, keyboard controls and Arabic navigation. Existing codes, storage keys, guest isolation and credits are preserved.

## Baseline and operational review

The public Tools page, version source and [successful deployment](https://github.com/Unified-Codex/Codex-Calculators/actions/runs/49303177833) agreed on [9.5.11 at 6d3f057](https://github.com/Unified-Codex/Codex-Calculators/commit/6d3f057b7cfcb2dba59066c3f31461e9e2530ed2). The app uses the Pages subpath. No later GitHub release superseded it. Seven dependency updates were open at intake and were kept separate. Catalog workflows run at minutes 17 and 43 every four hours UTC. The release check runs at minute 23 every four hours and the patch watcher at minute 7 every two hours. These are schedules, not guaranteed execution times. Check for intervening automated commits before release.

- GitHub publishes from main. The isolated branch runs verification without authorizing publication. The two relevant Workers track main separately. Check both deployment records, even after a successful Pages build. The Portau server and feedback backend are outside this patch. No change to provider settings, DNS, signing keys, billing, analytics or database schema is included.
- Account review covered the opaque frame, provider callbacks, session renewal, logout, stale proofs, owner checks and preference allowlist. Read-only database metadata showed row-level security with owner-scoped settings and OAuth session checks. No real player rows were needed. Database advisor follow-up includes per-row policy evaluation and reviewing password protections if password login is ever enabled. Real identities and destructive database lifecycle tests were excluded.
- Feedback tests use a substituted Turnstile and response endpoint. Review covered the browser client, deployment information and failure paths. The private feedback backend and actual Discord delivery remain unverified. No feedback or external test messages were sent. Aggregate visit snapshots stay outside the offline shell.

## Controlled evidence

- Baseline and candidate used the same source build process, Windows Chrome, Node 24.24.0, localhost gzip, no HTTP cache, external traffic blocked. Run `node scripts/audit-startup.mjs <built-directory>` from this checkout for each tree. Five fresh profiles per size and build, one warm reload each. Timing measures the hub readiness probe. Install traffic includes deferred catalogs and service worker installation. Bytes count response bodies served locally. These timings vary with other work on the host and cannot predict public network latency.
- The geometry sweep covered 18 views, 11 languages and eight sizes from 320 × 568 through 5120 × 1440, 1,584 observations per build. Arabic handle overlaps fell from 136 to zero. Fissure picker overruns fell from 22 to zero. Neither build had page overflow above two pixels. Small internal scroll extents remained in 258 observations without established clipping. Touch emulation, focus checks and direct links supplement the suite. Native accessibility and physical iPhone behavior require separate checks.
- Model checks covered 8,514 Riven grades, 22,752 layout and rank cases, and an independent 71,910 single-stat code round trips. A seeded 4,000-trial Kuva simulation averaged 12,400,956 against a model estimate of 12,484,349. Melee Duplicate matched 298,149 independent cases. Relic matched 240 combinations. Nightwave crossed both New York daylight changes. The test assumptions and uncertainty limits are in the checklist.
- Catalog checks covered 494 equipment families, 45 Genesis entries, grouped drops and offline use. Portau model tests ran 150 bot games. A dropped response recovered the saved seat without replaying a command. Removing the idle countdown reduced menu and solo ticks from four to zero over 2.1 seconds. Feedback no longer wakes every second with the dialog closed.
- A three-window race delivered 100 distinct synthetic notices for 300 attempts. In 13 controlled Arbitration scenarios per build, the SQLite dispatcher, disposable encrypted transport, mock provider and notification worker were exercised together. A legacy mute reduced two eligible submissions to one on 9.5.11. The candidate submitted both. Simulated provider failures still produced zero push displays. The open-page fallback has separate coverage. No result here proves that a real operating system showed a notification.
- Initial integration exposed a race between storage propagation and an assertion, a live-clock rollover inside a fixture, a stale local notification ledger, incomplete cache repair and an asynchronous test double finishing early. Tests now check converged state, use a controlled clock, simulate stale reads and refused cache writes, and wait for actual results. Rebuild in an unchanged checkout to avoid testing mixed asset hashes.

## Measurements

| Hub measure | 9.5.11 | 9.6.0 |
| --- | ---: | ---: |
| Median install requests / gzip bytes | 144 / 2,166,249 | 144 / 2,176,503 |
| Median repeat requests / gzip bytes | 2 / 25,958 | 2 / 25,955 |
| Catalog downloads, install / repeat | 2 / 0 | 2 / 0 |
| Six seconds idle, local / external requests | 4 / 0 | 4 / 0 |
| Listeners after warm-up / 32 further switches | 359 / 359 | 361 / 361 |
| DOM nodes after warm-up / 32 further switches | 5,892 / 5,892 | 5,892 / 5,892 |
| JS heap bytes after GC, warm-up / final at 1440 × 900 | 3,480,092 / 3,594,856 | 3,438,308 / 3,601,620 |

The install grew by 10,254 compressed bytes (0.47%). The first cycle visited Relic, Duplicate, GunCO and Weekly. Eight more cycles kept listener and node counts stable. A short sample cannot exclude a longer-term leak.

### Display coverage through 4K

The shared functional suite now tests 393 × 900, 1440 × 900 and **3840 × 2160**, checking the browser viewport, screen size and pixel ratio. Run it against both source and production. The wide-layout sweep adds live resizing, ultrawide screens through 5120 × 1440 and 4K equivalents at 150% and 200% scaling. The account suite includes desktop and phone profiles plus a 4K restart, multi-tab synchronization and update tests. These are browser fixtures. Physical monitor, device notification and touch behavior require separate evidence.

Earlier candidate runs were slower than baseline at some sizes, so the timing differences below are insufficient evidence of a speedup. Median request and byte counts matched the table at all sizes. No idle external requests or listener growth appeared after the switches.

| CSS pixels | 9.5.11 cold / warm | 9.6.0 cold / warm |
| --- | ---: | ---: |
| 393 × 900 | 118 / 61 ms | 105 / 52 ms |
| 1440 × 900 | 128 / 68 ms | 115 / 55 ms |
| 3840 × 2160 | 204 / 119 ms | 120 / 55 ms |

In additional Chrome fixtures at each size, new Fissure and Bounty matches without push produced two fallback banners with tags verified against the Worker parsers. Removing both favorites before the delay or receiving successful push receipts produced zero fallback banners. The timers and notification surfaces in that comparison were simulated.

For Worker measurements run `node push/build.mjs` in each checkout and `node scripts/audit-alerts.mjs ../baseline .` from the candidate. One synthetic profile watches all three trackers for six simulated hours. Statement counts are distinct from billable rows.

| Scenario | 9.5.11 | 9.6.0 |
| --- | --- | --- |
| Healthy | 370 alarms, 365 feeds, 22 sends | 370 alarms, 365 feeds, 22 sends |
| Healthy SQL reads / writes | 16,847 / 1,948 | 17,221 / 1,970 |
| First world board delayed one minute | 4 world reads, 3 Bounty sends | 5 world reads, 4 Bounty sends |
| Continually incomplete provider | 4 world reads, 0 Bounty sends | 36 world reads, 0 Bounty sends |

Recovery trades additional requests during provider damage for fewer missed rotations. Backoff limits ongoing retries. Aggregate dispatch outcomes cost one update per claimed batch. Only temporary counts are needed to distinguish skipped jobs, cancellations, unsuccessful sends and provider acceptance. They cannot identify a person or prove receipt.

## Integration and recovery rehearsal

The first integrated build at [dd3c2e1](https://github.com/Unified-Codex/Codex-Calculators/commit/dd3c2e11367a5e33dc66be967c1a67d5128dd100) passed [Portau multiplayer](https://github.com/Unified-Codex/Codex-Calculators/actions/runs/49319126223) and [Firefox, WebKit and Edge coin checks](https://github.com/Unified-Codex/Codex-Calculators/actions/runs/49319126226). The [first integrated account job](https://github.com/Unified-Codex/Codex-Calculators/actions/runs/49319126238) stopped during the guest upgrade probe. Its subscription stub existed in one window while other tabs in that profile could read the same local registration. With two sibling tabs, the missing subscription produced an immediate opt-out in the isolated test. Sharing one simulated subscription restored the original confirmation with siblings both visible and hidden. Separately, headed Chromium sometimes dropped a pointer event in an inactive frame. Use concurrent keyboard activation for that signed-in step and keep pointer coverage for guests.

The [revised application and Worker source](https://github.com/Unified-Codex/Codex-Calculators/commit/f05a7c6fa432d7001079ec6388c82761bd922b4b) also guards against a temporarily unavailable service worker during startup. The combined Node checks include 73 dispatcher and transport cases, 55 client push cases, 16 desktop cases and 24 account cases. Use branch checks for the final commit including the rehearsal script and documentation.

The [expanded run at 7522416](https://github.com/Unified-Codex/Codex-Calculators/actions/runs/49321912695) surfaced two more failures. At 4K the Bounty assertion ran before the preference lock had committed a board pin. Tests now wait for the edit before reading it. During an upgrade the new document loaded while the older service worker remained in control. The fresh tab now requests one activation after startup and rechecks the identity of both workers first. The account check still requires the expected version from the controlling worker within ten seconds, with no reload of older tabs. Both phone and 4K passed twice in the local activation experiment. See the branch checks for production-build results.

The [account and upgrade job at 8eed277](https://github.com/Unified-Codex/Codex-Calculators/actions/runs/49323829960/job/151774090035) passed both controller transitions, the native notification checks under a virtual display and both Worker dry runs. The next two-device regression showed that returning to a previously open signed-in tab could still leave its alert filters stale. The updated local fixture passed at all three sizes with two separate subscriptions, a single favorite edit and a subsequent expiry on one device. After the edit, the second device made one account read and one subscription update. The first remained enrolled after the second session expired. Neither subscription contacted a real provider.

**Local recovery rehearsal passed at 393 × 900, 1440 × 900 and 3840 × 2160.** Build the candidate. In a separate disposable checkout of 6d3f057, set both fields in `version.js` to a higher test-only version (9.6.1 in this rehearsal) and run `node scripts/build.mjs`. From the candidate run `node scripts/audit-rollback.mjs . ../recovery-preview` with the path to that built checkout. The script creates a fresh guest browser on loopback, saves an R4 setup, one weekly pulse and an Arbitration favorite, then offers the prior app logic through the real service worker update flow. It compares all three saves before and after the change, disconnects and opens the setup and weekly progress again. Also run `node scripts/audit-rollback.mjs ../baseline .` with the actual 9.5.11 checkout as the starting build to verify the forward update. The temporary recovery build is never published. This covers browser recovery on the existing path. It does not exercise a live Worker rollback, provider login or a transfer between sites.

## Release checkpoint and recovery

1. Resolve `codex/accounts-stabilization-960` to the exact commit under review. Verify its parent history against main and its checks by SHA. The final review in the owner handoff records that SHA. If main has moved, integrate the new head, rebuild and retest. Never force-push.
2. Require the pinned Linux release checks, account workflow, multiplayer and coin matrix. The release workflow runs Node 22, Beautiful Soup 4.14.3, catalog tests, source checks, dependency installation, Chromium source and production suites and the public snapshot. The account job includes both builds, account tests, local workerd alarms, headed Chromium and both Wrangler 4.173.1 dry runs. Keep publishing and promotion skipped on this branch.
3. After explicit approval for stabilization only, fast-forward main to the verified commit. Record Worker and Pages deployment identifiers. Confirm the compatible alerts Worker before relying on new behavior. Both client generations send the old fields and the new client always sends neutral values. The previous UI may show an obsolete quiet window until refreshed.
4. Verify the visible version and policy pages, existing guest saves, both provider journeys, same-owner restoration, offline upgrade, catalogs, Portau and alert links. On consenting installations test real saved Arbitration, Fissure and Bounty rotations in foreground, closed and locked states. Record scheduled match, provider response, browser receipt, actual display and tap destination separately. Check for duplicates and cancellation. Stop on abnormal failures or lost settings.
5. For a serious issue, stop rollout and preserve user data. For bad dispatches use the [push pause procedure](../../push/README.md) and verify health. Restore the recorded compatible Worker version if needed, keeping storage, session data and signing keys. Restore the previous frontend logic on a new branch with a cache version higher than the failing build. Include any intervening catalog changes. Recheck both modes and require approval for the corrective release. Never reset saves or clear all caches. Existing neutral settings cannot recreate a former quiet period automatically.
6. This is a recovery plan. A production rollback was not executed. Begin the restricted domain preview only after stabilization is verified. Use one codebase and isolated services, validate both paths, offer reversible guest transfer, protect existing cloud saves and verify a post-transfer save in a rollback rehearsal. Domain and www changes require separate launch approval.
