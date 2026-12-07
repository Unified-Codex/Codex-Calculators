# Codex Calculators

Read this first, including when using the GitHub connector without a checkout. The site lives at https://unified-codex.github.io/Codex-Calculators/ and main is the live branch. Confirm the latest main SHA and version.js before editing. Prefer small direct GitHub updates over manual ZIP handoffs. Preserve the existing site and unrelated edits.

## Find the smallest source file

| Change | Edit |
| --- | --- |
| Tools, order, English labels, scripts in dependency order | tools.json |
| Card, icon, hub, tool markup | templates/card.html, templates/icons/<id>.html, templates/home.html, templates/<id>.html |
| Page shell, global dialogs, script order | templates/shell.html |
| Startup, default page, history, lazy scripts, hide/drag | js/calculatorRouteBoot.js, js/calculatorRouter.js, js/tool-loader.js, js/homeToolPersonalizationScript.js |
| Theme and timezone | js/themes.js, js/codexTimezoneController.js, css/themes.css |
| Tool behavior | tools/<id>.js, tools/duplicate-crit.js, tools/roll-cost.js |
| Riven stats, grades, results, choices | tools/riven/stats.js, grades.js, render.js, options.js |
| Riven names, search, saved setups, sharing, copy | tools/riven.js and tools/riven/{picker,saved,dialog,codes,restore,export}.js |
| Riven base and splice tables | tools/riven/tables.js, data/riven-stats-and-weapons.js |
| Weekly task definitions | data/weekly.js |
| Shared language, individual tools, equipment | i18n/rivenI18n.js, i18n/locales/<lang>.js, i18n/tools/<id>.js, i18n/equipment.js |
| Release, patch history, offline updates | version.js, data/patchNotesData.js, js/offline.js, templates/sw.js |
| Daily data jobs | scripts/build_drop_database.py, scripts/build_loadout_catalog.py and their refresh workflows |
| Build, tests and deployment | scripts/{build,check,browser,production,release}.mjs and .github/workflows/verify-translations.yml |

Do not hand-edit index.html, js/registry.js or sw.js. Rebuild them. Skip data/drops.json, data/loadouts.json, embedded artwork and generated files in routine searches. Keep full file contents, large patches and logs out of chat. Print short matches or summaries. For large GitHub responses filter inside the tool before returning text. Current source in GitHub takes precedence over old ZIPs.

## Editing rules

- Keep the hub first unless the visitor chose a default or opened a supported route. Preserve existing storage keys, saved builds, shared URLs and the frozen RV1 code dictionary.
- Follow the existing clean theme, minimal labels and hollow icons. Avoid extra headings, redundant copy and per-tool selectors. Check desktop and narrow iPhone layouts, dropdowns and back navigation.
- Preserve the single language and timezone selectors, browser Auto detection and RTL behavior. Use codexResolvedLanguage and existing timezone helpers. Cover en, es, pt, fr, ru, de, it, pl, zh, ja and ar. Prefer official game terms. Check dynamic text, tips, errors and patch text as well as labels.
- Keep non-guaranteed probabilities below 100%. Preserve Riven category restrictions, mutually exclusive stats and rank scaling. Test any changed formula with known values.
- Keep user data local. Do not add tracking or credentials. Do not submit real feedback in tests.
- CSS URLs resolve from the stylesheet. Check every icon in a browser. Do not paste large images into code.
- For a new tool add a stable ID in tools.json, its template and icon, visibility styles, translated text, dependencies and browser assertions. Reuse the card and back controls. Register CSS in templates/shell.html. Tool scripts initialize once and handle later view, language and timezone changes. Riven startup handles imported links and Nightwave updates home labels, so both initialize early. Include new nonstandard offline assets in the build.
- Keep patch notes concise and user facing. Preserve history. The version display is independent of notes. Never publish a new feature with the same cache version.

## Fast path for a new chat using GitHub

A checkout is optional. For an authorized release, start release/<short-name> from the latest main. Change the requested source files and set the new number in version.js in one commit. Leave generated outputs alone. GitHub Actions builds the shell, exercises source and minified builds, then commits the tested index.html, js/registry.js and sw.js on that branch if needed. Query runs on the original source commit with event push. Check both verify and prepare. Re-read the branch head after the bot finishes. Compare it with main, check the file list and fast-forward main to that tested head only when authorized. Do not promote a failed, cancelled, stale or unverified run. The publish job runs on main. For work in progress use codex/<short-name> and the local commands below.

## Release workflow

1. Start a codex/ feature branch from current main. Keep tool source and generated outputs together. Work on the requested change only.
2. Node 22 or newer runs node scripts/build.mjs and node scripts/check.mjs without packages. For releases use node scripts/release.mjs patch, minor or a higher explicit version. It builds and checks. Avoid bumping twice.
3. Run npm install, npx playwright install --with-deps chromium, npm test and npm run production where available. GitHub Actions also tests new codex/ and release/ branch pushes. Use the push event explicitly when querying workflow runs. Read the failing step and a short error excerpt. Fix failures before promotion.
4. For the GitHub connector use a tree based on the current commit, then one commit and a non-forced ref update with expected_sha. Use batches for large files and check the final tree. Never replace the tree from scratch. If main moved, integrate it and rerun checks. Preserve daily catalog updates.
5. For authorized releases promote the tested commit to main, check the Pages deployment and verify the live version, an existing-session update, affected tools and icons. Report what was verified and anything still untested. Keep the last good SHA for a revert commit if required. Do not force-push.
6. Update this guide when architecture or release steps change. No ZIP unless requested.
