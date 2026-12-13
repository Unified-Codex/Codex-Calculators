# Optional Google and Discord accounts

The original GitHub Pages site serves one application. The codex-accounts Worker handles authentication, sync, public fallback data and redirects for existing links. All pages, including the account controls, Privacy Policy and Terms of Service, live on GitHub Pages. The same Supabase project and verified users keep their previous settings. Existing users may need to sign in again with the same provider. No data reset or migration is needed.

## Security boundary

- The Pages parent owns the account controls. Requests require the exact Pages origin, JSON POST and a custom header. The Worker rate limits requests and disables HTTP caching for account data. Trust applies to the entire Pages origin. Keep every project under that hostname trusted. The signed-in parent runs no analytics or other third-party scripts.
- The provider flow keeps its original Worker callback and ten-minute PKCE verifier. A one-use return code expires in 60 seconds and requires a second verifier from the initiating Pages tab. The Worker holds provider tokens in expiring private Durable Objects. The separate Pages session cookie is Secure, HttpOnly, partitioned and host-only. Account mode requires a browser that accepts this cookie. An authenticated load or save extends the Pages cookie and matching server expiry to 400 days at most once per day, with no keepalive requests. The original sign-in time still governs deletion. Active seven-day Pages sessions upgrade on their next successful request. A session binding rejects stale writes after an account switch.
- The calculator iframe has opaque origin, a private channel and an in-memory preference adapter. It cannot access persistent guest preferences or account credentials. Public assets and validated catalogs use the shared Pages cache. The frame can request only the named drops and loadouts catalogs. Audio files, feedback, logins, game sessions, downloads and feed caches are excluded from sync. Portau uses a separate game-only channel to portau-link.html. Feedback opens guest mode.
- Every database request runs as the verified user. The settings row is protected by row-level security and an owner ID assigned by the database. Updates compare a revision to prevent stale writes. No Supabase administrative key is needed.

## Reproduce checks from the repository root

The release workflow checks both modes of the Pages build at the same commit before publication, including scheduled catalog changes. Run Node 22 or newer and install the repository dependencies with npm ci. Browser tests require Chromium from Playwright and OpenSSL. They use a temporary loopback TLS server, synthetic credentials and an in-process Supabase and storage fixture. No provider or live account is contacted.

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
5. Coordinate Worker and Pages publication at the same tested commit. Confirm redirects, warm-cache startup, guest use offline and sign-in from Pages. For rollback, restore both prior builds together. No account data needs to be removed.
