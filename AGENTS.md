# Unified Tools

[Unified Tools](https://unified-tools.com/) is the only app. The www host and Pages forward legacy links. Pages also serves `stop-alerts.html`.

## Start

- Verify root, origin (`Unified-Codex/Codex-Calculators`), branch, HEAD and status. Compare with GitHub or `git ls-remote origin refs/heads/main refs/heads/hosting/unified-tools`. Check current Cloudflare builds, jobs and redirects for site changes.
- Continue related work on its branch. Otherwise start `codex/<name>` or `release/<name>` at live main. Preserve local work, staging and branches. If checkout or authentication fails, use GitHub. Pin the base SHA, read this guide and relevant `scripts/owners.mjs` entries, create a tree and use non-forced updates with `expected_sha`.
- Run `node scripts/context.mjs --sync-agents` at start and before committing. Only these lists are generated. Follow changes through consumers, tests and workflows. Maintain affected docs, anchors and checks together. Stop refreshing once stable. Inspect repeated issues manually. Never start a commit cycle for a list refresh alone.

- **Tools (18)** `dashboard`, `riven`, `weekly`, `fissures`, `arbitrations`, `bounties`, `drops`, `teshin`, `circuit`, `gunco`, `nightwave`, `loadout`, `relic`, `coin`, `duplicate`, `ehp`, `invigorations`, `portau` <!-- context:Tools -->
- **Shared topics (12)** `widescreen`, `themes`, `timezone`, `preferences`, `translations`, `accounts`, `sharing`, `development`, `release`, `offline`, `hub`, `feedback` <!-- context:Shared topics -->
- **Locales (16)** `en`, `ar`, `es`, `pt`, `fr`, `ru`, `de`, `it`, `pl`, `zh`, `ja`, `ko`, `tr`, `uk`, `th`, `zh-Hant` <!-- context:Locales -->

## Keep context small

- Target over 50% less context for equivalent work. Count instructions, excerpts and reports, including failures. Preserve all checks. Reuse verified facts until inputs change. Hand off unrelated work separately with goal, constraints, branch/SHA, changes, checks and next step.
- Start with `node scripts/context.mjs <topic> [section] --brief`. Follow its instructions. Use `--find "literal"` or `--index`, then expand around matches. See the [source index](docs/DEVELOPMENT.md#source-index). Edit sources and rebuild. Avoid dumping generated files, artwork, catalogs or translation tables.
- Use [compact checks](README.md#compact-checks), e.g. `node scripts/report.mjs test`. Inspect warnings, skips, failures and traces in the local log. Never log secrets. Filter GitHub responses or use `node scripts/ci-summary.mjs <sha> <branch> [previous-state]`. Recheck pending jobs at sensible intervals. Prefer targeted assertions and cropped visuals. Expand when needed. Report milestones and changes briefly.

## Protect users

- Run `node scripts/context.mjs --guide ui` for UI or language changes. Preserve all locales, routes, storage keys and saves. Only edit the AI Disclaimer on explicit owner request, limited to approved wording and translations.
- Keep guests local and signed-in calculators in opaque frames with memory-only storage. Validate both channel ends and revisions. Never cache private responses. Read `accounts` or `sharing` briefs as applicable. Preserve aggregate GoatCounter. Use disposable fixtures. No new tracking, credentials, real feedback or payments.
- Test formulas against known values. Only guarantees reach 100%.

## Verify and deliver

- Use Node 22+. Follow `scripts/release-scope.mjs` and `.github/workflows/verify-translations.yml` for the entire change. Unknown paths or missing history require full checks. Read `node scripts/context.mjs --guide performance` for context or performance work.
- Development only — run `node scripts/report.mjs development`, syntax-check changed JS helpers and run applicable unit or catalog tests. Verify the push's `changes` job. Skip publication and version bumps. Test new allowlist entries alone and in mixed changes.
- Site or mixed — follow `node scripts/context.mjs --guide site`. For an approved release follow the `release` brief and prepare the version and translated notes before final validation. Never substitute focused tests for required suites.
- **Automatically commit and push the candidate.** Review the diff, stage only intended files and check CI on the exact push SHA and branch. Resolve failures from the change. Report tested SHA and gaps.
- **Production and DNS require specific owner approval.** Require full site verification and both manifests. Recheck live main. Integrate and retest if it moved. Fast-forward only to the tested SHA. Never force-push. Verify deployment and public files.
