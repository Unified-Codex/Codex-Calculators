# Codex Calculators

[Open the Warframe tools](https://unified-codex.github.io/Codex-Calculators/). This is a community project unaffiliated with Digital Extremes. Warframe and its assets belong to their respective owners.

## Develop

Use Node 22 or newer. Run `npm run check` to build the local site and validate registration, translations, math and both data catalogs. Serve the project root on localhost, for example with `python3 -m http.server 8000`. Use `node scripts/context.mjs drops` to locate a tool. See [AGENTS.md](AGENTS.md) for tests and releases.

## Install and update

Install through your browser's app menu or Add to Home Screen. Let the first online visit finish. After the first page loads, the app saves both catalogs in the background, even if you stay on the hub. Allow the downloads to finish before disconnecting. The app checks again after a day on the next online visit or when you request a refresh. Browser storage can be cleared or evicted. Accept the site's update prompt to activate a new release.

## Data and privacy

Settings, saved builds and weekly progress use browser storage. The site uses Google Fonts and GoatCounter for the typeface and aggregate visits. Feedback uses Cloudflare Turnstile and a feedback endpoint. These services receive normal network requests. Do not include sensitive information in feedback.

The scheduled jobs read [Digital Extremes drop tables](https://www.warframe.com/droptables) and [WFCD equipment data](https://github.com/WFCD/warframe-items). Published tables may lag hotfixes. The production build packs drop rows losslessly. Data changes are independent of site versions.

## 6.24.1

Search the current mode or star a node for future rotations. Suggestions use [WFCD node data](https://github.com/WFCD/warframe-worldstate-data) under the MIT license included in data/fissure-nodes.js. A suggestion does not guarantee a fissure. Stars match the selected path across all tiers. Keep the tracker open for audio. Background tabs can be suspended. Preview enables browser audio. Personal clips are stored only in this browser, up to 2 MiB and 12 seconds.

## 6.24

Void Fissures checks the [WFCD feed](https://api.warframestat.us/pc/fissures) once per minute while visible. This sends a request to WarframeStat.us without credentials or a referrer. Only explicitly marked Steel Path storms appear in Steel Railjack. Without difficulty data, Base Railjack shows the unclassified rotation with a caveat. Live updates require a connection.

## 6.23.1

On-demand catalogs, faster repeated searches, more precise Melee Duplicate results, improved navigation and offline caching. Releases now build from tested source with locked dependencies.
