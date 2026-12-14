# Unified Tools release checkpoint

**December 14, 2026 · Separate launch approval required.** The running product is [Codex Calcs on GitHub Pages](https://unified-codex.github.io/Codex-Calculators/). The branch `codex/unified-tools-preview` prepares version 10.0.0. Keep the original site available. No domain release is implied by creating this branch.

[Audit](../audit-960/README.md) · [Coverage](../audit-960/coverage.md) · [Findings](../audit-960/findings.md) · [Storage inventory](../audit-960/storage.md) · [Player instructions](PLAYERS.md) · [Launch and recovery](RUNBOOK.md) · [Current branch checks](https://github.com/Unified-Codex/Codex-Calculators/actions?query=branch%3Acodex%2Funified-tools-preview)

## Verified live baseline

The owner approved stabilization on the existing site. On December 14 the tested branch `codex/accounts-stabilization-960` was fast-forwarded from the prior main `6d3f057b7cfcb2dba59066c3f31461e9e2530ed2` to [903b533](https://github.com/Unified-Codex/Codex-Calculators/commit/903b533ddb0763835334c24008cee6b210c7b745). This is also the starting point of the migration branch.

| Component | Production evidence for 9.6.0 |
| --- | --- |
| Pages | [Release 49332295428](https://github.com/Unified-Codex/Codex-Calculators/actions/runs/49332295428) verified, checked accounts and published. The catalog-only promotion step was correctly skipped. Deployment ID `903b533ddb0763835334c24008cee6b210c7b745`. |
| Accounts | Version `e042699d-fb36-41a3-b763-65f57d5b6691`, build `eefcaabc-4f21-4e97-9173-f7fe89b14365`, prior prefix `d85bb88f`. |
| Mission alerts | Version `91168618-6105-4aa4-a5d9-c1b172c55891`, build `edb62e55-0976-4813-a662-a6deba8cf2c0`, prior prefix `8d2dee4d`. |
| Portau and coin | [Portau](https://github.com/Unified-Codex/Codex-Calculators/actions/runs/49332295575) and [browser matrix](https://github.com/Unified-Codex/Codex-Calculators/actions/runs/49332295573) passed. Portau server prefix `7e12c0f4` remained unchanged. |
| Feedback | Dashboard-managed Worker `25549c15` remained unchanged. See the follow-up below. |

An open 9.5.11 guest tab offered the update and showed all 17 tools at 9.6.0. The three alert panels no longer displayed Quiet hours. The account picker showed Google and Discord on mobile, desktop and 4K. Public checks included the legacy account route, privacy page, Terms, health responses, a drop search, and the solo Portau entry. Account mutations and physical notifications were deliberately excluded. The checks with populated identities and simulated delivery were isolated.

## Changes in the launch candidate

- One source builds for the original subpath and Cloudflare root. Manifest icons, channel-specific share URLs, scoped workers, legacy Riven fragments and offline recovery have browser checks. The 512-pixel icon was present in source but absent from the old production asset list. Every manifest icon now enters the build with its declared dimensions checked.
- The account Worker restricts return sites and binds the login handoff to the initiating site. A short-lived move proof confirms provider and owner, save contents and revision across reload. Reusable credentials stay on their originating service. Conflicts require a deliberate choice and a current revision. No new account database or signing key is needed.
- Guests get an explicit peer handoff or a private versioned file. All 24 syncable keys, two local introduction preferences and opt-in Invigoration inputs are supported. Credentials, push records, audio files, unrelated storage, caches and game seats stay out. Each conflict has a choice. A journal protects the previous values and checks the reopened copy.
- A device-local stop control helps retire the old notification enrollment without silencing other devices. The existing single dispatcher continues to own all tracker schedules. Both sites can deliver until the old installation is stopped. Reopen other devices after editing synced favorites.
- Follow-up on feedback, high priority before launch. Dashboard code at `25549c15` allows only the old origin and does not call Siteverify, even though the browser requests a challenge. The staged replacement checks both exact origins and the challenge hostname, handles closed failure paths, suppresses mentions and requires a confirmed receipt. Mock tests only. No real feedback sent. Keep both existing encrypted bindings and the existing namespace. No new user identifiers or KV writes.
- GitHub adds mandatory dual-build, catalog, rollback, guest and hosting tests. A separate, disabled-by-default mirror only fast-forwards a verified commit after Pages succeeds. A temporary preview denies anonymous requests and has no live account, database, analytics, push, room or feedback bindings.

## Evidence and remaining checks

Use the latest commit's actual check conclusions. A previously green run never certifies later edits. A Linux fixture left the Bounty Tracker before the hidden-board lock finished. The test now waits for persisted state. A second Linux pass found the manifest-only icon gap described above. Independent review caught compact comparisons in saved names, literal plus signs in older setup URLs, rapid cancel and retry, and recovery after a damaged journal. Each has a focused regression.

The migration suite uses actual browser storage, controls and service workers with temporary identities and feeds. The live provider consent screens, mobile Home Screen installation, real feedback receipt, and OS display of scheduled alerts require separate evidence. The owner deferred physical-device testing. Never infer visibility from a test push, a successful provider status or a workerd simulation.

To resume, check main, the latest migration commit, its GitHub jobs and the isolated Worker build. Compare exact SHAs before using the launch checklist. Keep routing, provider configuration, public Workers, the production mirror and main unchanged until the owner approves the named launch revision.
