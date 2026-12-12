# Optional Google and Discord accounts

The signed-in site runs on the separate codex-accounts Cloudflare Worker. It returns 503 until enabled with its own secrets. Keep Portau and feedback on their current services. The guest site links to the account site beside Themes. Opening Patch Notes requests only a public total with credentials omitted. This GET endpoint returns just the lifetime count, initialized from existing accounts when the migration runs. Account removal does not decrement it.

## Security boundary

- The outer page owns sign-in. Session operations accept JSON POST requests from its exact HTTPS origin with a custom header. It checks rate limits, disables HTTP caching, keeps provider tokens in expiring private Durable Objects and issues a random host-only HttpOnly cookie. A separate per-session binding rejects writes from stale tabs after an account switch.
- Google and Discord use a one-time PKCE verifier with a ten-minute lifetime. Redirects go only to the configured callback. The Worker checks the requested provider against the user's verified identities. It never asks for a password, stores an email directory or issues reset codes. Supabase handles account identities.
- Only explicitly allowed settings enter the sandboxed calculator frame. It has opaque origin, no persistent preference storage, no account credentials and a one-use message channel. Guest settings remain on GitHub Pages. Audio files, feedback, logins, game sessions, downloads and feed caches are excluded from sync. Avoid sensitive information in saved configuration names. Portau uses normal in-page navigation. The shell passes a dedicated game channel to a hidden, cross-origin Pages frame at portau-link.html. Only that frame connects to the multiplayer service, using an anonymous tab-specific seat separate from guest play. It receives no account data. Feedback still opens the guest site. The signed-in build needs connectivity for startup and saving. Unsaved changes live in the tab. On session expiry the parent removes the calculator and holds the draft only in memory. A fresh sign-in in another tab can restore it after a server check using a random, per-tab challenge. Sign-out and account changes discard the draft. Built-in Bounty sound and volume share the existing database key with Bounty rules. The Worker reads older list-only rows without a database migration. A collision on the same setting pauses writes until the user loads the latest version or signs out.
- Every database request runs as the verified user. The settings row is protected by row-level security and an owner ID assigned by the database. Updates compare a revision to prevent stale writes. No Supabase administrative key is needed.

## Reproduce checks from the repository root

The release workflow checks the guest and signed-in builds at the same commit before publication, including scheduled catalog changes. Run Node 22 or newer and install the repository dependencies with npm ci. Browser tests require Chromium from Playwright and OpenSSL. They use a temporary loopback TLS server, synthetic credentials and an in-process Supabase and storage fixture. No provider or live account is contacted.

```sh
node scripts/build.mjs
node accounts/build.mjs
node --test accounts/test.mjs
node accounts/browser.mjs
npx wrangler deploy --dry-run --config accounts/wrangler.jsonc
```

Apply schema.sql, oauth-only.sql and account-lifecycle.sql in order, once per project. All three are installed on the dedicated Supabase project. Keep codex_private outside the exposed Data API schemas. Run isolation.sql and test-lifecycle.sql in a transaction-capable SQL editor to check ownership, guest denial, deletion and the counter. Both test scripts roll back.

Deletion requires the current session binding and typed confirmation. The Worker and database independently limit confirmation to ten minutes from sign-in. The database takes the subject from the authenticated token, checks its matching session, and deletes only that subject. Foreign keys remove settings and sessions. The Worker clears its session and cookies on success. Expired and revoked sessions on other devices are rejected on their next authenticated operation.

## Deployment and checks

1. Use a separate Worker and restrict test access before enabling it. Set the build command to `node scripts/build.mjs && node accounts/build.mjs` and the deploy command to `npx wrangler deploy --config accounts/wrangler.jsonc` with repository root as working directory. Use the tested commit and keep provider credentials out of builds. The config supplies the account origin and Google/Discord allowlist. Keep previews and request-body logging off.
2. In Cloudflare, store SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY as runtime secrets for this Worker only. Never use a service role or administrative key. Keep ENABLED unset until the private launch check. Protect management accounts with MFA.
3. In Supabase set Site URL to the account origin, allow its exact /callback URL, and disable email, anonymous and other unused sign-ins. Configure Google and Discord with the callback shown by Supabase in each provider console. Store client secrets only in Supabase Auth provider settings. Review verified email linking and rate limits.
4. Set the Worker secret ENABLED to yes for testing behind access controls. Check real sign-ins on both providers, cancellation, replay, logout, refresh, settings, different users, mobile and desktop, log redaction, live tracker feeds, privacy disclosures and the account removal process. Guest settings are separate and are never transferred automatically.
5. Publish the guest release only after the account hostname works. For rollback, disable the Worker by removing ENABLED and remove the link from the guest site. Revoke affected sessions separately.
