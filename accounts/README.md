# Optional Google and Discord accounts

[Unified Tools](https://unified-tools.com/) hosts the account controls, Privacy Policy and Terms of Service. The codex-accounts Worker handles authentication, sync, public fallback data and legacy routes. The Supabase project, verified users and settings rows remain in place.

## Public mission recovery

The Dashboard, trackers and alert dispatcher share `GET /api/rotations`. This route accepts no query parameters. It sends only fixed public requests and never forwards player cookies, account details, subscriptions or favorites. Edge locations can reuse it for 45 seconds. Alongside fissures, boards and the Cetus clock, `dashboard` contains only the public fields used to render each section. Each section carries its own source timestamp. A newer fissure feed cannot make older world data look current. The alternate feed does not include news. Cached news may remain visible during an outage.

The Worker checks WarframeStat and Tenno Tools in parallel. If the world state is stale or incomplete, it also checks the English global feed from [Warframe Nexus](https://github.com/zjm960929/warframe-nexus). The alternate must identify the official game feed as its source and pass both timestamp checks. When sources fail, each tracker can still use confirmed, unexpired records. A field offer or a Tau clock cannot substitute for a regular bounty board.

## Security boundary

- The outer page owns the account controls. Browser API requests require an exact client origin, JSON POST and a custom header. Only `https://unified-codex.github.io` and `https://unified-tools.com` are production client origins. Keep every project under each hostname trusted. Leave `PAGES` and `ROOT_SITE` unset in production. The loopback fixture supplies its own pair. Never authorize preview origins against real accounts. The Worker rate limits requests and disables HTTP caching for account data. The signed-in parent runs no analytics or other third-party scripts.
- The provider flow keeps its original Worker callback and ten-minute PKCE verifier. A one-use return code expires in 60 seconds and requires a second verifier from the initiating tab. The Worker holds provider tokens in expiring private Durable Objects. The site session cookie is Secure, HttpOnly, partitioned and host-only. Account mode requires a browser that accepts this cookie. An authenticated load or save extends the cookie and matching server expiry to 400 days at most once per day, with no keepalive requests. The original sign-in time still governs deletion. Active seven-day sessions upgrade on their next successful request. A session binding rejects stale writes after an account switch.
- The calculator iframe has opaque origin, a private channel and an in-memory preference adapter. It cannot access persistent browser storage or account credentials. Public assets and validated catalogs use the shared app cache. The frame can request only the named drops and loadouts catalogs. Audio files, feedback, logins, game sessions, downloads and feed caches are excluded from sync. Portau uses a separate game-only channel to portau-link.html. The signed-in frame can request the shared feedback dialog. The outer page handles verification and sends feedback without account credentials. A signed-in player’s public username is appended to the message unless they check **Submit anonymously**. Messages from guests and players without a public name have no signature. Treat any signature as user-supplied text.
- **Support the Channel** sends only boolean prepare, cancel or open signals over the private channel. The outer page owns the fixed, no-referrer Ko-fi frame. Preparation stays local unless the visitor enables early loading in that dialog. This choice lives in memory until reload or sign-out. The existing activation check still gates opening the dialog. Closing it removes the frame and restores focus. The calculator sandbox keeps forms disabled. The first-visit tip never loads Ko-fi.
- Every database request runs as the verified user. The settings row is protected by row-level security and an owner ID assigned by the database. Updates compare a revision to prevent stale writes. No Supabase administrative key is needed.

## Returning players

Sign in on Unified Tools with the same Google or Discord identity. The service reads the existing cloud row. The old Pages redirect never forwards sign-in tickets or credentials. If a login was interrupted, restart it on Unified Tools.

On a normal online return, the production page starts its one session request while the public shell loads. The profile controller validates the response before releasing settings to the isolated frame. A login change, sign-out or switch to guest mode discards the early response. The Worker still verifies the current identity on every load. Successful load responses include only elapsed durations in the `Server-Timing` header. See [Measure signed-in startup](../README.md#measure-signed-in-startup) for the local benchmark and the overlap between identity and settings.

After any required refresh, the private vault starts the two provider reads and the per-tab owner proof together. A denied or unavailable identity cancels any outstanding settings read. The application still requires the live user check, the authenticated row filtered by user ID and the current revision. Writes retain the conditional revision check and request the resulting row. Nothing holds a provider response for the next launch.

The public calculator frame reuses one URL per exact build across tools. Each visit has a fresh handshake. A cold frame may preload its fixed public files while the bridge downloads. The early hint uses a separate single-use port that accepts only a boolean and never receives settings. An installed parent can send one batch of public JS and CSS from the verified release cache while the account request is in flight. The frame checks script hashes against its own content security policy. A missing or damaged file falls back to the normal loader. Only a verified handoff releases the route and preferences and starts the calculator. An older bridge can retry a direct link using the original tool query.

On the main site, successful loads and saves include `renewAfter`, a delay in milliseconds until the last minute of the current provider token. The parent keeps this hint in memory. After that delay a user action in the visible tab can trigger one bound `POST /api/renew`. A timer alone never sends a request. The vault checks the current binding and token deadline inside its existing serial gate, verifies the live identity and returns only a new delay. This operation never reads settings, extends the login, reissues a cookie or changes the sign-in time used for deletion. Normal reads and writes still handle expiry without a hint, including on older Workers and after an inactive tab or a network error.

The first account introduction still fetches the public profile immediately. Returning tabs wait 1.2 seconds after the calculator is ready before asking the directory for a public profile. This keeps a quick reload from queuing behind the directory while an initial download is still running. A stalled calculator can delay this background lookup for at most three seconds in a foreground tab. Opening account controls or receiving a change signal can fetch the profile immediately.

Only a remembered online return sends an explicit `Cache-Control: no-store, no-cache` on the early JSON POST. This keeps the browser's CORS permission reusable for the approved origin, method and headers. The permission contains no session data. Every launch uses a fresh challenge, verifies the current user and reads settings again. The controller rejects a successful early reply missing `no-store` before reading the body. Other operations retain Fetch's `no-store` mode. When rolling back, restore the older client before removing the account Worker's support for the header. Installed clients may still need it.

**Review changes** compares the local draft with the latest cloud revision. **Keep my edits** asks before replacing the listed settings. A newer revision requires another review. **Load latest** asks before discarding unsaved edits. Keep tabs with pending changes open until syncing finishes.

## Reproduce checks from the repository root

The release workflow checks both modes of the application at the same commit before publication, including scheduled catalog changes. Run Node 22 or newer and install the repository dependencies with npm ci. Browser tests require Chromium from Playwright and OpenSSL. They use a temporary loopback TLS server, synthetic credentials and an in-process Supabase and storage fixture. No provider or live account is contacted.

```sh
node scripts/build.mjs
node accounts/build.mjs
node --test accounts/test.mjs
npx --yes --package=workerd@1.20261210.1 -- workerd test accounts/runtime-test.capnp
node accounts/browser.mjs
npx wrangler deploy --dry-run --config accounts/wrangler.jsonc
```

Apply schema.sql, oauth-only.sql and account-lifecycle.sql in order, once per project. All three are installed on the dedicated Supabase project. Keep codex_private outside the exposed Data API schemas. Run isolation.sql and test-lifecycle.sql in a transaction-capable SQL editor to check ownership, guest denial, deletion and the counter. Both test scripts roll back.

Deletion requires the current session binding and typed confirmation. The Worker and database independently limit confirmation to ten minutes from sign-in. The database takes the subject from the authenticated token, checks its matching session, and deletes only that subject. Foreign keys remove settings and sessions. The Worker clears its session and cookies on success. Expired and revoked sessions on other devices are rejected on their next authenticated operation.

### Session placement and regional testing

The account Worker uses automatic placement (`SESSION_LOCATION=default`) until a regional trial shows a benefit. Setting `SESSION_LOCATION=wnam` requests Western North America for a new Unified Tools session vault, near the Supabase project in Oregon. Both provider reads stay in the same private vault. Only a successful root claim creates such a session. Existing names, data, expiry, authorization flows, handoff tickets and older clients retain their original lookup. Removing the setting or setting it to `default` restores automatic placement for future logins. Never force users to sign in again to move a vault.

The native runtime check uses in-memory session records and a local provider with external networking disabled. It verifies the request and failure paths in both configurations. It cannot measure regional speed. For deployment decisions compare end-to-end times, including the round trip to the vault. Check quiet periods as well as bursts and compare the same client regions. A faster provider read can be offset by a longer vault trip.

The [trial entry point](../scripts/account-placement.mjs) is for an isolated, access-restricted Worker and disposable accounts only. It exercises the same provider verification, session storage and settings read as the account Worker. Production never imports it.

1. Give the test Worker its own SQLite Durable Object class `PlacementVault`, binding `TRIAL_VAULT`, rate limits `LOGIN` and `TRAFFIC`, and `PROVIDERS` allowlist. Set `TRIAL_ORIGIN` and `TRIAL_APP` to distinct origins of the form `https://ut-trial-<name>.<account>.workers.dev`, without trailing slashes. Configure the disposable client and its CSP for that API origin.
2. Use a separate test project, its own callback, `TRIAL_SUPABASE_URL` and `TRIAL_SUPABASE_PUBLISHABLE_KEY`. Keep real bindings, users and credentials out. Enable only behind access controls with `ENABLED=yes`. The harness accepts sign-in, read, renewal and logout. It refuses settings writes, deletion and game operations.
3. Compare fresh logins at `TRIAL_LOCATION=default` and `TRIAL_LOCATION=wnam`. The [Cloudflare location hint](https://developers.cloudflare.com/durable-objects/reference/data-location/) applies only at creation and placement is best effort. Match browser regions, request cadence and token age. Compare whole page and load durations, failures and upper percentiles. Separate quiet starts from bursts.
4. On a successful load, `vault` measures the private RPC and `service` measures work inside the vault. Their difference includes both queueing and transport. Compare `service` with `refresh + max(identity, settings)`. Retain aggregate durations only. Log out and discard the test deployment and namespace after the trial.

## Deployment and checks

1. Use a separate Worker and restrict test access before enabling it. Set the build command to `node scripts/build.mjs && node accounts/build.mjs` and the deploy command to `npx wrangler deploy --config accounts/wrangler.jsonc` with repository root as working directory. Use the tested commit and keep provider credentials out of builds. The config supplies the account origin and Google/Discord allowlist. Keep previews and request-body logging off.
2. In Cloudflare, store SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY as runtime secrets for this Worker only. Never use a service role or administrative key. Keep ENABLED unset until the private launch check. Protect management accounts with MFA.
3. In Supabase set Site URL to the account origin, allow its exact /callback URL, and disable email, anonymous and other unused sign-ins. Configure Google and Discord with the callback shown by Supabase in each provider console. Store client secrets only in Supabase Auth provider settings. Review verified email linking and rate limits.
4. Set the Worker secret ENABLED to yes for testing behind access controls. Check real sign-ins on both providers, cancellation, replay, logout, refresh, settings, different users, mobile and desktop, log redaction, live tracker feeds, privacy disclosures and the account removal process.
5. Coordinate releases with the account Worker. Verify redirects, warm-cache startup, sign-in, alerts and account recovery on Unified Tools. Preserve the database, Worker storage and signing keys.

## Public usernames and Portau friends

Unified Tools uses the existing Portau directory for optional public usernames. Existing names, friends and records stay on their original accounts. Unnamed players can choose a name at sign-in, later in **Account & Friends → Account**, or in Portau. To add a friend, open **Account & Friends**, choose **Friends** and enter their exact username. The gold outline signals a pending message or friend request. The panel opens on **Inbox** only when a message is waiting. Select the **Friends** tab to manage requests and contacts.

Use **Search friends** to filter existing friends by any part of their username. Search ignores capitalization and runs locally. Requests and blocked users stay separate. Long lists scroll below the search field. Closing the panel clears the search.

Players can send friends Riven setups, Arbitration filters and plans, Loadout exclusions, and groups of favorite Fissures or Bounties. The directory verifies both accounts and their friendship. The calculator receives the reviewed item only when the recipient opens it. Accepting removes the pending copy after preferences sync successfully. Pending items expire after 30 days. Each account can have up to 32 incoming and 32 outgoing items, with at most 10 pending per sender and recipient pair in each direction. Sending an identical item while it is pending does not create a duplicate.

The visible site updates the inbox using a read-only socket with a one-time, 30-second ticket. Portau uses its own listener while its menu is open, including when the panel is collapsed. Notifications contain only a change signal. The account service authenticates the list read on connection or after a change. There is no background polling or public roster. Match invitations expire after 30 minutes. Sending a new invitation replaces your previous waiting room.

The codex-portau health check at `/health` returns `inbox: true` when the Worker supports inbox transfers.

Only friend matches count. A forfeit or timeout awards a win to the other seat. A loss or draw resets the current win streak. Points and best score use the final board scores. Each rematch counts separately. Erasing a profile frees its username and clears its record. Account deletion also schedules cleanup if the game service cannot be reached.

The account Worker uses its private PORTAU binding to call the directory in codex-portau. It supplies a digest of a verified account ID, never a provider credential. The game helper receives the reserved seat. The calculator receives only display data. The game Worker records results with a receipt per match and round. Do not expose the internal directory to HTTP routes. Keep a separate game Worker and binding for any test deployment.

### Release order

1. Check the Portau, account and release workflows on the same commit. The dedicated game job exercises SQLite storage, private calls and result alarms with network access disabled inside the test runtime.
2. After release approval, deploy the compatible game Worker before the account Worker. The existing ROOMS namespace holds both temporary games and the private directory. No Supabase migration is needed.
3. Confirm the private binding points to the correct game Worker before serving the updated client. Verify username claim, mutual friendship, one invite, a completed game, rematch, sign-out and profile removal with disposable accounts. Preserve storage if reverting the client. Keep the deletion path available while profiles exist.
