# Optional background mission notifications

The GitHub Pages shell owns enrollment. The separate Cloudflare Worker `codex-alerts` has no account API, identity database, login credentials or paid dependencies. Use the existing GitHub repository, the `push` directory as build root and `npx wrangler@4.173.1 deploy`. Wrangler runs the model builder before bundling. The SQLite Durable Object generates its Web Push signing key once. Never export the private key, device secrets or subscription URLs. Disable preview deployments and request logging.

## Stop or undo

1. In Cloudflare Workers & Pages, open **codex-alerts → Settings → Variables and Secrets**. Set the text variable **PAUSED** to **yes** and deploy. Check that `/health` returns `enabled: false`. New registrations, tests and scheduled deliveries stop. An already submitted notification can still arrive within its TTL (at most five minutes). Unsubscribe still works. The paused object only wakes for housekeeping. Set **PAUSED** to **no** to resume within an hour. Do not delete the Durable Object or rotate the signing key to pause.
2. On an individual device, expand **Alerts while closed** and choose **Stop all push alerts**. Existing local desktop and sound settings are independent. Removing the last tracker also unsubscribes. If offline, reopen while connected to finish removal.
3. To remove the release, pause first. Revert only the feature changes in Git, advance the cache version beyond the published version, run both workflows and publish. Leave the service paused for expiry or roll it back independently. No account migrations or save resets are required.

## Delivery and limits

Only changing favorites, enrollment, explicit tests and weekly renewals on opening the site call this API. Reopen devices after changing synced favorites elsewhere. Each browser supports one push profile at a time. Device quiet times use the phone's local time zone, with identical start and end meaning no quiet period. Turning on push for a tracker gives it ownership of banners on that device to prevent duplication. Sound previews remain local. Expire records after 90 days without renewal.

There is no permanent cron. SQLite indexes map mission IDs to devices. An alarm checks only feeds with watchers. It samples fissures once per minute, uses the hourly arbitration schedule, and revisits bounty feeds at expiry. First snapshots are silent. No history is backfilled deliberately. The worker claims up to 12 recipients per batch, with four concurrent sends, at most 2,500 provider attempts per UTC day including tests and 1,000 browser subscriptions. It budgets 24,000 estimated registration write units per UTC day. These are application limits, not billing guarantees. Keep an eye on shared account quotas. Provider failures are best effort to avoid retry storms. 404/410 remove dead subscriptions. The alert worker accepts only known push providers. It never accepts a URL to open or a user-supplied message.

Run `node --test push/test.mjs` on Node 22.13+ and `node accounts/browser.mjs` after building. The tests use disposable data, local TLS, simulated subscriptions, real Web Crypto, and a SQLite adapter. For a device smoke test, subscribe from the installed Home Screen app on iOS, or Chrome on Android, then use **Test notification**. Check the lock screen, tap the alert, then unsubscribe.
