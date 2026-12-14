# Unified Tools release checkpoint

[Unified Tools](https://unified-tools.com/) is the sole application. GitHub Pages redirects old bookmarks and offers an optional [Stop old alerts](https://unified-codex.github.io/Codex-Calculators/stop-alerts.html) page. Check the [release checklist](RUNBOOK.md) for current procedures. The deployment identifiers below are historical.

## Launch record

**December 14, 2026**. The owner approved [10.0.0 at 84e651d](https://github.com/Unified-Codex/Codex-Calculators/commit/84e651ddb2a65ea1c8d6591db116844fd851fd36) after [isolated verification](https://github.com/Unified-Codex/Codex-Calculators/actions/runs/49340243054). [Unified Tools](https://unified-tools.com/) went live alongside the [original site](https://unified-codex.github.io/Codex-Calculators/).

- The two hosting builds use only `hosting/unified-tools`. HTTPS is enforced. The apex handles the app and www uses a filtered browser redirect. Both workers.dev endpoints are disabled. Turnstile retained the original host and gained the apex.
- Initial live versions were apex `308fab1a`, www `467ac95a`, accounts `b8174dee`, alerts `ce2f6a3a`, Portau `030b7dc4` and feedback `3e25614e`. [Public checks](https://github.com/Unified-Codex/Codex-Calculators/actions/runs/49347192104) verified both service interfaces, 133 root resources, catalog hashes and a disposable catalog promotion with stale-head rejection.
- [The first Pages release attempt](https://github.com/Unified-Codex/Codex-Calculators/actions/runs/49344500353) stopped twice at the 4K Dashboard check. Pages still served 9.6.0 at that checkpoint. A delayed local Arbitration write could leave the current tab showing stale search results. The signed-in frame also could not paint five root icons because the host omitted anonymous CORS for the mask files. The follow-up branch `codex/launch-polish-1001` adds regression tests for both and corrects the 10.0.0 Major card.
- For later releases, verify approval and checks on the exact revision. The workflow verifies the Cloudflare app before publishing and checking the Pages redirect.
- Physical alerts and real identity-provider sign-in still require separate evidence. Preserve the opaque account frame and scope artwork headers to public icons. Never share private responses across sites.

## Pre-launch evidence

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

## Evidence and remaining checks

- Manifest icons, share URLs, scoped workers, legacy Riven fragments and offline recovery have browser checks. The 512-pixel icon was present in source but absent from the old production asset list. Every manifest icon now enters the build with its declared dimensions checked.
- An earlier feedback Worker at `25549c15` accepted only the original origin and skipped Siteverify. The replacement checks the challenge hostname and requires a confirmed receipt. Preserve the encrypted bindings and namespace.

Use the latest commit's actual check conclusions. A previously green run never certifies later edits. A Linux fixture left the Bounty Tracker before the hidden-board lock finished. The test now waits for persisted state. A second Linux pass found the manifest-only icon gap described above.

The migration suite uses actual browser storage, controls and service workers with temporary identities and feeds. The live provider consent screens, mobile Home Screen installation, real feedback receipt, and OS display of scheduled alerts require separate evidence. The owner deferred physical-device testing. Never infer visibility from a test push, a successful provider status or a workerd simulation.
