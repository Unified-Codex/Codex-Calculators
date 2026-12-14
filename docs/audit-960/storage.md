# Storage inventory before migration

These are existing data boundaries. No cross-site transfer is implemented in the stabilization release. Reconcile against both sites before building import and export.

The allowlist in `accounts/preferences.mjs` has **24 keys**. All are strings, many containing JSON. `accounts/identity.mjs` packs Bounty audio and rules into one database field, so the SQL allowlist contains 23 keys. Keep packing internal to the Worker. A cloud save is bounded to 200,000 UTF-8 bytes by the app. Per-field type and semantic checks will also be needed for external file imports.

| Area | Existing keys or payload |
| --- | --- |
| Appearance and navigation | `rc-pal`, `rc-pal-manual`, `riven-language-preference`, `codex-timezone-preference-v1`, `codex-tools-default-page-v1`, `codex-dashboard-intro-v1`, `codex-hidden-tools-v1`, `codex-tool-order-v2`, `codex-dashboard-v1` |
| Weekly, Circuit and Honors | `codex-calcs-weekly-tracker-v1` carries week, friday and counts. `codex-calcs-weekly-hidden-v1`, `codex-teshin-weekly-purchase-v1` with start and bought, `codex-circuit-mode-v1`, `codex-circuit-wishlist-v1`. Validate Monday and Friday UTC reset identifiers independently. |
| Calculators | `riven-calculator-saved-setups-v1`, `codex-calcs-relic-settings-v1`, `codex-loadout-settings-v1` |
| Arbitration | `codex-arbitrations-v1` includes favorites, plans, grades, tones, filters and search. Also `codex-arbitrations-v1-configs` and `codex-arbitrations-v1-palette`. |
| Bounties | `codex-bounties-v1`, `codex-bounties-v1-hidden`, `codex-bounties-v1-audio` |
| Fissures | `codex-fissure-favorites-v1`. A custom clip reference does not contain the audio file. |

Guest-only saved inputs in `codex-invigorations-v1` can include a player name, week, mode and slots. Obtain an explicit transfer choice and preserve the week. Device-only display prompts include `codex-account-tip-v1` and `riven-calculator-share-prompt-seen-v1`. Custom Fissure audio lives in the `codex-fissure-audio` IndexedDB database. Provide separate reimport instructions.

Exclude account resume flags, sign-in proofs, credentials, private push subscriptions and tokens, desktop permissions, alert receipts and deduplication ledgers, feedback cooldown, Portau seats and game tokens, catalog copies, freshness timestamps, rotation snapshots, live boards, counters, caches and cross-tab locks. Re-establish alert enrollment on each device.
