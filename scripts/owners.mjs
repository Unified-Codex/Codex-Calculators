// Files that cannot be inferred from the tool registry. Avoid indexing catalog contents.
export const styles={
  riven:'riven rivenControlStyles dialogs hub',weekly:'hub',duplicate:'hub dupeCritCompactStyles v6FixedToolLayouts',
  relic:'hub',ehp:'ehp',circuit:'dialogs',coin:'coinTossStyle',gunco:'codexGuncoStyles',nightwave:'nightwaveStyles',
  loadout:'loadoutRandomizerStyle',teshin:'teshinToolStyles',drops:'loadoutRandomizerStyle hub',
  portau:'portau',invigorations:'invigorations',dashboard:'dashboard',fissures:'fissures fissure-favorites',arbitrations:'arbitrations',bounties:'bounties'
};
export const shared={
  widescreen:['css/wide-layout.css','tools/dashboard.js#function columnCount','tools/bounties.js#const stacks','scripts/browser/widescreen.mjs'],
  themes:['js/theme-preference.js','js/themes.js','css/themes.css','css/codexGlobalSelectorStyles.css','css/dialogs.css','scripts/browser/startup.mjs'],
  timezone:['js/codexTimezoneController.js','css/codexTimezoneSearchStyles.css','templates/home.html','scripts/browser.mjs#const zoneInput','scripts/browser/preferences.mjs'],
  preferences:['js/preferences.js','scripts/browser/preferences.mjs','scripts/browser/recovery.mjs'],
  translations:['i18n/interface.json','i18n/rivenI18n.js','js/calculatorRouteBoot.js#function languageChoice','scripts/locales.mjs','scripts/locale-maps.js','scripts/check.mjs','scripts/browser/locale-layout.mjs'],
  accounts:['accounts/account.mjs','accounts/identity.mjs','accounts/routes.mjs','accounts/preferences.mjs','accounts/worker.mjs','accounts/bridge.js','js/accountLink.js','accounts/test.mjs','accounts/browser.mjs'],
  sharing:['accounts/shares.html','accounts/shares.css','accounts/shares.mjs','accounts/share-words.mjs','accounts/share-protocol.js','portau-server/social.mjs','portau-server/share-formats.mjs','tools/favorite-groups.js','accounts/browser.mjs'],
  development:['scripts/dev.mjs','scripts/check-dev.mjs','scripts/report.mjs','scripts/ci-summary.mjs','scripts/check-workflow.mjs','docs/DEVELOPMENT.md','scripts/context.mjs','scripts/owners.mjs','scripts/release-scope.mjs','scripts/check-release-scope.mjs','scripts/browser/plan.mjs','scripts/check-browser-plan.mjs','.github/workflows/verify-translations.yml'],
  release:['version.js','data/patchNotesData.js','i18n/rivenPatchTranslation.js','scripts/bundles.mjs','scripts/release.mjs','scripts/build.mjs','scripts/production.mjs','scripts/release-scope.mjs','scripts/check-release-scope.mjs','hosting/verify-live.mjs','hosting/check-live.mjs','.github/workflows/verify-translations.yml'],
  offline:['templates/sw.js','scripts/shell.mjs','js/updates.js','js/desktop.js','js/alert-tools.js','js/alert-words.js','js/push.js','js/push-controls.js','js/account-hints.js','js/launch.js','js/offline.js','css/updates.css','js/catalog-validation.js','scripts/check-offline.mjs','scripts/audit-account-startup.mjs'],
  hub:['templates/home.html','templates/card.html','js/homeToolPersonalizationScript.js','js/channelSupport.js','js/supportDialog.js','css/support.css','templates/shell.html','accounts/bridge.js','accounts/account.mjs','js/rivenShareVisitGuard.js','js/shareWelcomeController.js','js/accountLink.js','js/aiDisclaimerLogic.js','css/aiDisclaimerStyles.css','accounts/account.css','accounts/shares.html','accounts/shares.css','accounts/shares.mjs','accounts/share-words.mjs','accounts/privacy.html','accounts/privacy.md','accounts/terms.html','accounts/terms.md','scripts/browser/startup.mjs','scripts/browser/disclaimers.mjs','js/calculatorRouteBoot.js','js/calculatorRouter.js','js/tool-loader.js','css/hub.css','css/homeToolPersonalizationStyles.css','scripts/browser/sitewide.mjs','scripts/browser/locale-layout.mjs'],
  feedback:['templates/shell.html','js/feedbackScript.js','css/feedbackStyle.css','accounts/account.mjs','accounts/privacy.html','feedback/worker.mjs','feedback/test.mjs','accounts/browser.mjs']
};
export const additional={
  ehp:['scripts/check-ehp.mjs'],
  portau:['accounts/portau-connection.js','portau-link.html','tools/portau-link.js','portau-server/worker.mjs','portau-server/wrangler.jsonc','portau-server/social.mjs','scripts/check-portau.mjs','scripts/check-portau-social.mjs','scripts/portau-fixture.mjs','scripts/check-portau-runtime.mjs','portau-server/runtime-test.mjs'],
  riven:['tools/riven.js',...['stats','grades','render','options','picker','saved','dialog','codes','restore','export','tables'].map(k=>'tools/riven/'+k+'.js'),'scripts/check-riven.mjs','scripts/check-kuva.mjs'],
  nightwave:['tools/nightwave.js','i18n/tools/dashboard.js','js/rotations.js','scripts/browser/feeds.mjs'],loadout:['scripts/build_loadout_catalog.py'],drops:['scripts/build_drop_database.py','scripts/catalog.mjs'],
};
// A text anchor resolves at runtime so edits cannot silently invalidate a stored line number.
export const focus={
  accounts:{
    sync:['accounts/preferences.mjs#function merge(','accounts/account.mjs#function save(','accounts/account.mjs#function adopt(','accounts/bridge.js','accounts/test.mjs','accounts/browser.mjs#function checkActions']
  },
  hub:{
    cards:['templates/card.html','js/homeToolPersonalizationScript.js','css/homeToolPersonalizationStyles.css','css/hub.css','scripts/browser/startup.mjs'],
    routes:['js/calculatorRouteBoot.js#function preferred','js/calculatorRouter.js#function navigate','js/tool-loader.js','scripts/browser/startup.mjs','scripts/browser.mjs#routing and offline reload'],
    tour:['js/rivenShareVisitGuard.js','js/shareWelcomeController.js','js/accountLink.js','js/channelSupport.js','templates/home.html','scripts/browser/startup.mjs']
  },
  development:{
    context:['scripts/context.mjs','scripts/owners.mjs','docs/DEVELOPMENT.md','AGENTS.md','scripts/check-workflow.mjs'],
    reports:['scripts/report.mjs','scripts/ci-summary.mjs','scripts/check-workflow.mjs','README.md'],
    scope:['scripts/release-scope.mjs','scripts/check-release-scope.mjs','.github/workflows/verify-translations.yml']
  },
  release:{
    seo:['hosting/search-routes.mjs','hosting/site.mjs','scripts/languages.mjs','scripts/search-pages.mjs','scripts/search-copy.mjs','i18n/search-titles.json','i18n/search-descriptions.json','i18n/search-guides.json','js/search-entry.js','js/calculatorRouteBoot.js','js/calculatorRouter.js','scripts/check-search.mjs','scripts/browser-search.mjs','scripts/search-fixture.mjs','hosting/verify-live.mjs'],
    notes:['version.js','data/patchNotesData.js','i18n/rivenPatchTranslation.js','js/patchNotesRenderer.js','scripts/release.mjs'],
    hosting:['hosting/site.mjs','hosting/www.mjs','hosting/targets.mjs','hosting/build-redirect.mjs','hosting/verify-live.mjs','hosting/retire-sw.js','stop-alerts.html','docs/migration/RUNBOOK.md','.github/workflows/verify-translations.yml']
  },
  dashboard:{
    freshness:['tools/dashboard-data.js#function restoreMissions','tools/fissure-model.js#function observe','tools/fissures.js#function restoreSnapshot','scripts/browser/fissures.mjs'],
    feeds:['tools/dashboard-data.js','tools/fissure-model.js','tools/bounty-boards.js','js/rotations.js','accounts/rotations.mjs','accounts/rotation-recovery.mjs','scripts/check-dashboard.mjs','scripts/browser/feeds.mjs'],
    layout:['tools/dashboard-layout.js','tools/dashboard.js','css/dashboard.css','scripts/browser/dashboard.mjs','scripts/browser/startup.mjs'],
    cards:['tools/dashboard-panels.js','tools/dashboard-details.js','data/archimedea-effects.js','i18n/tools/dashboard.js','templates/dashboard.html']
  },
  riven:{
    tables:['tools/riven/tables.js#function renderBase','tools/riven/tables.js#function renderSplice','tools/riven/render.js#function btns','css/riven.css','css/rivenControlStyles.css','scripts/browser/riven.mjs'],
    grades:['tools/riven/grades.js#function gradeBoundaries','tools/riven/render.js#gradeTable','scripts/check-riven.mjs#gradeBoundaries'],
    sharing:['tools/riven/saved.js#function setupSnapshot','tools/riven/codes.js#function encodeRivenCode','tools/riven/restore.js','scripts/check-riven.mjs#encodeRivenCode'],
    kuva:['tools/roll-cost.js#function compute','tools/kuva-model.js#function solve','scripts/check-kuva.mjs'],
    options:['tools/riven/options.js#function cb','tools/riven/render.js#role="combobox"']
  },
  bounties:{
    sharing:['tools/favorite-groups.js#window.createFavoriteGroups','tools/bounties.js#createFavoriteGroups','templates/bounties.html','css/favorite-groups.css','i18n/tools/favorite-groups.js','scripts/browser/bounties.mjs'],
    rotation:['tools/bounty-boards.js#function oracle','tools/bounty-boards.js#function combine','scripts/browser/feeds.mjs#const jobs=','scripts/browser/bounties.mjs#const world='],
    tau:['data/fornax.js','tools/fornax.js','i18n/tools/fornax.js','tools/bounty-boards.js#TauFornaxSyndicate','scripts/browser/bounties.mjs#const tau='],
    rewards:['tools/bounty-rewards.js#function source','tools/bounty-rewards.js#function details','tools/bounties.js#function rebuild','scripts/build.mjs#const rewards','scripts/browser/bounties.mjs#const rewards'],
    alerts:['js/desktop.js','js/alert-tools.js','js/alert-words.js','js/push.js','js/push-controls.js','js/alerts.js','tools/bounty-alerts.js#function observe','tools/bounty-boards.js#function alertMatch','tools/bounties.js#function toggle(','scripts/check.mjs#const tentA='],
    groups:['tools/bounties.js#function container','tools/bounties.js#function disclosure','css/bounties.css#.bt-subgroup']
  },
  loadout:{
    families:['tools/loadout-families.js#function familyName','scripts/build_loadout_catalog.py#def family_name','scripts/test_catalogs.py#def test_equipment_parser'],
    import:['tools/loadout.js#function importFile','tools/loadout-families.js#function canonicalExclusions','scripts/browser/loadout.mjs#invalid.json'],
    locks:['tools/loadout.js#function reconcileIncarnonModifier','tools/loadout.js#function roll(','tools/loadout.js#function renderSlots']
  },
  weekly:{
    writes:['tools/weekly.js#function transact','tools/dashboard.js#function netracellRow','scripts/browser/preferences.mjs','scripts/browser/weekly.mjs'],
    pulses:['tools/weekly.js#const pulses','tools/weekly.js#function update(','data/weekly.js#netracells','scripts/browser/weekly.mjs#counts.netracells'],
    reset:['tools/weekly.js#function validatePeriods','tools/weekly.js#function tick(','tools/weekly.js#function watchWeek']
  },
  circuit:{wishlist:['tools/weekly-rotations.js#function getGroups','tools/circuit.js#function toggleWanted','data/incarnon.js']},
  drops:{search:['tools/drops.js#function display','tools/drops.js#function search','tools/drops.js#function paint']},
  arbitrations:{sharing:['tools/arbitrations.js#codexShareTypes.arbitrations','tools/arbitration-schedule.js#parseFilter','templates/arbitrations.html','scripts/browser/arbitrations.mjs'],alerts:['js/desktop.js','js/alert-tools.js','js/alert-words.js','js/push.js','js/push-controls.js','js/alerts.js','tools/arbitrations.js#function notify('],schedule:['tools/arbitration-schedule.js#function rows','tools/arbitrations.js#function render(','tools/arbitrations.js#function heard']},
  fissures:{
    sharing:['tools/favorite-groups.js#window.createFavoriteGroups','tools/fissure-favorites.js#createFavoriteGroups','templates/fissures.html','css/favorite-groups.css','i18n/tools/favorite-groups.js','scripts/browser/fissures.mjs'],
    tau:['data/fissure-nodes.js#window.codexTauFissures','tools/fissure-model.js#const isTau','tools/fissure-favorites.js#function draw','scripts/browser/fissures.mjs#const modes='],
    alerts:['js/desktop.js','js/alert-tools.js','js/alert-words.js','js/push.js','js/push-controls.js','js/alerts.js','tools/fissure-favorites.js#historyKey=','tools/fissure-audio.js','scripts/alert-clips.mjs']},
  coin:{flip:['tools/coin.js#function toss','tools/coin.js#function animateSide','scripts/browser/coin.mjs']},
  duplicate:{math:['js/calculator-math.js#function optimalChance','tools/duplicate-crit.js#function makeOptions','scripts/browser/duplicate.mjs']},
  ehp:{math:['tools/ehp-model.js#function calculate','data/ehp-frames.js','scripts/check-ehp.mjs','scripts/browser/ehp.mjs']},
  relic:{odds:['js/calculator-math.js#const odds','tools/relic.js#function update(','scripts/browser/relic.mjs']},
  gunco:{search:['tools/gunco.js#function render()','scripts/browser/gunco.mjs']},
  teshin:{alerts:['tools/teshin.js#function observeWeek(','js/alert-tools.js','js/alerts.js','js/push-controls.js','push/missions.mjs','scripts/browser/teshin.mjs'],rotation:['tools/weekly-rotations.js#const stateAt','scripts/browser/teshin.mjs']},
  nightwave:{forecast:['tools/nightwave.js#function calculate()','scripts/browser/nightwave.mjs'],
    challenges:['tools/nightwave-acts.js','scripts/browser/nightwave.mjs']},
  offline:{
    startup:['js/account-hints.js','js/launch.js#function frameFiles','accounts/account.mjs#function boot','accounts/account.mjs#function scheduleRenewal','accounts/identity.mjs#function session','accounts/routes.mjs#Server-Timing','accounts/routes.mjs#function object','accounts/account.mjs#function scheduleProfile','accounts/account.mjs#function mount','accounts/bridge.js#const staged','accounts/browser.mjs#function checkInstalledLinks','accounts/browser.mjs#function checkEarlyReturn','accounts/runtime-test.mjs','scripts/audit-account-startup.mjs','scripts/account-placement.mjs','scripts/check-offline.mjs#function accountHints','templates/sw.js#function servePage','templates/sw.js#function exactPage','js/updates.js#function check(','scripts/production.mjs#offline-shell.txt','hosting/site.mjs','hosting/verify-live.mjs#function verifyAccountPreflight'],
    catalogs:['templates/sw.js#function catalogResponse','js/catalog-validation.js','scripts/check-offline.mjs'],
    push:['js/alert-tools.js','js/push.js','js/push-controls.js','js/desktop.js','templates/sw.js','push/webpush.mjs','push/store.mjs','push/worker.mjs','push/http.mjs','push/README.md','push/test.mjs','scripts/check-push.mjs','scripts/check-desktop.mjs','scripts/check-offline.mjs']
  }
};
