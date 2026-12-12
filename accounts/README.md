# Optional accounts • private preview

This is a separate Cloudflare Worker build. No deployment workflow, route, preview URL or production provider is enabled. Do not connect this branch to the Portau or feedback services. The Pages artifact has no account assets or account calls.

## Security boundary

- The outer page owns sign-in. The Worker accepts JSON POST requests from its exact HTTPS origin with a custom header. It checks rate limits, disables HTTP caching, keeps provider tokens in expiring private Durable Objects and issues a random host-only HttpOnly cookie. A separate per-session binding rejects writes from stale tabs after an account switch.
- Social sign-in uses a one-use PKCE verifier with a ten-minute lifetime. Redirects return only to the configured callback. Email verification and recovery use codes typed into the outer page. Passwords go to Supabase Auth through the Worker. They are never saved by the application. A password reset invalidates earlier Worker sessions.
- An optional username can be set after email verification. The private directory encrypts the address with AES-GCM and links it to the original user ID. Removing the username removes both mappings. Do not replace the encryption key without a migration. Removing a user administratively also requires clearing any username mapping and revoking active sessions.
- Only explicitly allowed settings enter the sandboxed calculator frame. It has opaque origin, no persistent preference storage, no account credentials and a one-use message channel. Guest settings remain on GitHub Pages. Audio files, feedback, logins, game sessions, downloads and feed caches are excluded from sync. Avoid sensitive information in saved configuration names. Portau and the feedback link open the guest site. The signed-in build needs connectivity for startup and saving. Unsaved changes live in the tab. A collision on the same setting pauses writes until the user loads the latest version or signs out.
- Every database request runs as the verified user. The settings row is protected by row-level security and an owner ID assigned by the database. Updates compare a revision to prevent stale writes. No Supabase administrative key is needed.

## Reproduce checks from the repository root

Run Node 22 or newer and install the repository dependencies with npm ci. Browser tests require Chromium from Playwright and OpenSSL. They use a temporary loopback TLS server, synthetic credentials and an in-process Supabase and storage fixture. No provider or live account is contacted.

```sh
node scripts/build.mjs
node accounts/build.mjs
node --test accounts/test.mjs
node accounts/browser.mjs
npx wrangler deploy --dry-run --config accounts/wrangler.jsonc
```

The schema is a one-time migration. It has already been applied to the dedicated Supabase project. Run isolation.sql in a transaction-capable SQL editor in that project to check ownership restrictions and guest denial. The test ends with rollback.

## Before any release

1. Put a dedicated test hostname behind restricted access. Keep public previews and request-body logging disabled. Build with node scripts/build.mjs followed by node accounts/build.mjs and point only this Worker's assets at accounts/public. Keep the GitHub Pages build as-is.
2. Set ORIGIN to that single HTTPS origin without a trailing slash. Use Worker secret bindings for SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and ALIAS_KEY. The last is a new random 32-byte value in standard base64 generated in a trusted password manager. Never put values in a repository, chat, browser script or workflow log. Protect management accounts with MFA.
3. Set the dedicated Supabase Site URL and allow only the exact Worker /callback URL. Require confirmed emails, disable anonymous users and unused providers, set abuse limits and review automatic linking of verified email addresses. Configure Google and Discord in Supabase, using the provider callback shown by Supabase. Enter OAuth secrets only in provider dashboards.
4. For password access, set a minimum of 12 characters in the provider too. Configure authenticated SMTP, short-lived email codes and rate limits. Set the signup and recovery email templates to show {{ .Token }} instead of a link. Test deliverability and password recovery before allowing real users.
5. Set PROVIDERS to a comma-separated subset of google,discord,password. Only use ENABLED=yes after the private test origin and provider settings are secured. Missing configuration should return 503. Use test accounts to check signup, confirmation, failed and replayed codes, password reset, OAuth cancellation and callbacks, refresh, revocation, username removal, two real browsers, stale tabs, logout, cookies, headers, asset routing, RLS, usage limits and log redaction on the actual services. Verify that the calculator data feeds accept the sandbox's opaque origin. Review privacy disclosures and account removal procedures.
6. Keep the public guest site unchanged while any check is outstanding. Before linking a public account origin, repeat the provider and redirect checks on the final restricted hostname. Disable the Worker by removing ENABLED if an incident occurs. Revoke affected sessions separately.
