# Optional Google and Discord accounts

GitHub Pages and the Unified Tools release candidate use one application. The codex-accounts Worker handles authentication, sync, public fallback data and redirects for existing links. Both sites include the account controls, Privacy Policy and Terms of Service. The Supabase project, verified users and settings row stay in place. Each site has a separate login.

## Security boundary

- The outer page owns the account controls. Browser API requests require an exact client origin, JSON POST and a custom header. Only `https://unified-codex.github.io` and `https://unified-tools.com` are production client origins. Keep every project under each hostname trusted. Leave `PAGES` and `ROOT_SITE` unset in production. The loopback fixture supplies its own pair. Never authorize preview origins against real accounts. The Worker rate limits requests and disables HTTP caching for account data. The signed-in parent runs no analytics or other third-party scripts.
- The provider flow keeps its original Worker callback and ten-minute PKCE verifier. A one-use return code expires in 60 seconds and requires a second verifier from the initiating Pages tab. The Worker holds provider tokens in expiring private Durable Objects. The separate Pages session cookie is Secure, HttpOnly, partitioned and host-only. Account mode requires a browser that accepts this cookie. An authenticated load or save extends the Pages cookie and matching server expiry to 400 days at most once per day, with no keepalive requests. The original sign-in time still governs deletion. Active seven-day Pages sessions upgrade on their next successful request. A session binding rejects stale writes after an account switch.
- The calculator iframe has opaque origin, a private channel and an in-memory preference adapter. It cannot access persistent guest preferences or account credentials. Public assets and validated catalogs use the shared Pages cache. The frame can request only the named drops and loadouts catalogs. Audio files, feedback, logins, game sessions, downloads and feed caches are excluded from sync. Portau uses a separate game-only channel to portau-link.html. Feedback opens guest mode.
- Every database request runs as the verified user. The settings row is protected by row-level security and an owner ID assigned by the database. Updates compare a revision to prevent stale writes. No Supabase administrative key is needed.

## Moving signed-in players

1. On the original site, **Move to Unified Tools** flushes pending edits, asks other open tabs about unsaved work and checks the cloud revision and settings. **Review changes** shows this tab and the cloud side by side. **Keep my edits** confirms and conditionally writes just the listed settings. A newer revision requires another review. Other pending edits wait for **Retry**. **Load latest** asks before discarding unsaved edits. Cancelling leaves the draft in this tab and the cloud copy intact.
2. Confirm to open the new site. The two pages check each other's origin and window before sharing a ten-minute comparison challenge, provider name, scoped identity proof and digest of the revision and settings. The destination keeps this check only in tab storage. The comparison cannot sign anyone in. A blocked popup can be retried or the user can sign in separately on the new site.
3. The Worker binds OAuth returns and claims to the selected site. Older clients still default to Pages. The callback remains unchanged. A move requires the same provider and identity before the Worker sets a separate root session cookie. A cancellation, stale revision or mismatched account stops the move. An existing different account must sign out separately.
4. The destination checks the matching cloud row again after reloading. Only then can tools open and save. On success the browser removes the comparison and shows the restored setting count. Verify saved builds and favorites. Enable new alerts and verify them before retiring old ones on that device. Sign out separately on each site.
5. For rollback preserve the database, Worker storage, signing keys and both site sessions. Retain the dual-origin account service while either frontend uses it. If an emergency rollback requires the Pages-only Worker, the original site remains the recovery path for all synced changes, including saves created on the new site.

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
5. After launch approval coordinate both frontends and the account Worker at the same tested commit. Verify redirects, warm-cache startup, guest use offline, sign-in, alerts and recovery from each site. Publish the original site's move action only after the destination is ready. No account data needs to be removed.
