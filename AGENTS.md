# Unified Tools

Only [unified-tools.com](https://unified-tools.com/) hosts the app. www and Pages forward links. Pages serves `stop-alerts.html`.

- Verify root, GitHub origin (`Unified-Codex/Codex-Calculators`), status, branch and HEAD. Compare with live main and hosting/unified-tools. For site changes check Cloudflare builds, jobs and redirects.
- Preserve branches, edits and staging. Continue related work or branch `codex/` or `release/` from live main. If checkout or auth fails, use GitHub, a pinned SHA, current guide, `scripts/owners.mjs` and tree updates with `expected_sha`. Never force.
- Run `node scripts/context.mjs --sync-agents` now and before commits. Only these lists regenerate. Never commit just to refresh.

- **Tools (18)** dashboard riven weekly fissures arbitrations bounties drops teshin circuit gunco nightwave loadout relic coin duplicate ehp invigorations portau <!-- context:Tools -->
- **Shared topics (12)** widescreen themes timezone preferences translations accounts sharing development release offline hub feedback <!-- context:Shared topics -->
- **Locales (16)** en ar es pt fr ru de it pl zh ja ko tr uk th zh-Hant <!-- context:Locales -->

## Work

- Follow `node scripts/context.mjs <topic> [section] --brief [topics/guides]`. Include `ui` for interfaces/languages, `performance` for context/speed, `accounts` or `sharing` as applicable. Append `--find "literal"` or use `--index [name]`, then `--lines file:start-end`.
- Target >50% fewer tokens including instructions, excerpts and failures. Reuse stable evidence. Crop visuals and inspect recurring issues manually. Keep updates brief. Separate handoffs with goal, constraints, branch/SHA, changes, checks and next step.
- [Edit sources](docs/DEVELOPMENT.md#source-index), rebuild and update consumers, docs, anchors, tests and workflows. Avoid dumping generated files, data or artwork.
- Preserve locales, routes, keys, saves and aggregate GoatCounter. AI Disclaimer edits require explicit owner request and approved wording and translations. Keep guests local and signed-in frames opaque and memory-only. Validate both channel ends and revisions. Never cache private responses. Disposable fixtures only. No new tracking, credentials, real feedback or payments. Test known values. Only guarantees reach 100%.

## Delivery

- Node 22+. Apply `scripts/release-scope.mjs` and `.github/workflows/verify-translations.yml` to all changes. Unknown paths or missing history require full checks. Inspect [compact logs](README.md#compact-checks) for warnings, skips, failures and traces. Never log secrets.
- For development only, run `node scripts/report.mjs development`, check changed JS syntax, applicable unit/catalog tests and push job `changes`. Test allowlist additions alone and mixed. No publication or version bump.
- For site or mixed changes include `site`. For approved releases follow `release` and prepare version and translated notes before final validation. Keep all suites.
- Review, stage intended files only, **automatically commit and push candidates**. Check exact SHA/branch via filtered GitHub or `scripts/ci-summary.mjs`. Space out pending checks. Fix regressions. Report tested SHA and gaps.
- **Production and DNS require specific owner approval.** Require full verification and both manifests. Recheck main, integrate and retest changes. Fast-forward only to tested SHA. Verify deployment and public files.
