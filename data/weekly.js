window.codex_weekly_data = (() => {
  const CATEGORIES = [
    ['priority', 'Archon Shards & Endgame', 'Major weekly rewards and shared Search Pulses'],
    ['circuit', 'Duviri & Weekly Missions', 'Circuit rotations, challenges and recurring missions'],
    ['vendors', 'Weekly Vendors & Resources', 'Stock that refreshes on the Warframe weekly reset'],
    ['extras', 'Other Weekly Activities', 'Extra activities worth checking if unlocked'],
    ['conclave', 'Separate Friday Reset', 'Conclave uses Friday 00:00 UTC instead of Monday']
  ];
  // Each task is a single checkbox, or a stepper for limited-repeat purchases/runs.
  // Search Pulse spend is shared across these three tasks, never independent pools.
  const TASKS = [
    {id:'eta',group:'priority',name:'Elite Temporal Archimedea',desc:'High-end Höllvania challenges. Research rewards can include Tauforged Archon Shards, Arcanes and other rare upgrades. Unlocking this week costs 2 shared Search Pulses.',cost:2,tag:'2 pulses'},
    {id:'eda',group:'priority',name:'Elite Deep Archimedea',desc:'Three demanding Cavia missions for Research Point rewards, Archon Shards (including Tauforged), and rare Melee Arcanes. Unlocking this week costs 2 shared Search Pulses.',cost:2,tag:'2 pulses'},
    {id:'netracells',group:'priority',name:'Netracells',desc:'Each completed Netracell consumes 1 of the same 5 weekly Search Pulses and grants a reward roll that can include Archon Shards, Melee Arcanes or Adapters.',max:5,cost:1,tag:'1 pulse / run'},
    {id:'archon',group:'priority',name:'Archon Hunt',desc:'Complete the three-mission Archon Hunt for a guaranteed Archon Shard, with a chance for Tauforged.'},
    {id:'bird',group:'priority',name:'Bird 3 — Weekly Archon Shard',desc:'Buy the weekly rotating Archon Shard at the Sanctum Anatomica for 30,000 Cavia Standing (Rank 5 required).'},
    {id:'desc_normal',group:'priority',name:'Descendia — Normal',desc:'Clear the weekly tower reward track for Arcanes, resources, Vosfor, and a rare final reward. Normal and Steel Path have separate tracks.'},
    {id:'desc_sp',group:'priority',name:'Descendia — Steel Path',desc:'Separate weekly reward track with higher-tier prizes, including valuable resources, Arcanes and potential boosters or Archon Shards.'},
    {id:'sp_circuit',group:'circuit',name:'Steel Path Circuit — Incarnon Adapters',desc:'Choose up to 2 Incarnon Genesis Adapters through the weekly milestones, or choose the 20,000 Kuva reward instead of an Incarnon Adapter at an eligible tier.',max:2,tag:'2 adapters'},
    {id:'circuit',group:'circuit',name:'Normal Circuit — Warframe Rewards',desc:'Choose a weekly Warframe path and earn its blueprint parts. Rewards rotate every week.'},
    {id:'calendar',group:'circuit',name:'1999 Calendar',desc:'Finish the current Hex calendar objectives for weekly buffs, faction progress, and rewards such as Archon Shards or upgrade blueprints.'},
    {id:'nightwave',group:'circuit',name:'Nightwave — Weekly Acts',desc:'Complete Nora’s weekly Acts for 4,500 Nightwave Standing each and advance the current reward track.'},
    {id:'nightwave_elite',group:'circuit',name:'Nightwave — Elite Weekly Acts',desc:'Elite weekly Acts award 7,000 Nightwave Standing each, progressing toward Nora’s major rewards.'},
    {id:'kahl',group:'circuit',name:'Kahl — Break Narmer',desc:'Kahl’s weekly mission and bonus challenges award Stock for Chipper’s Archon Mods, cosmetics and other offerings.'},
    {id:'maroo',group:'circuit',name:'Maroo — Ayatan Treasure Hunt',desc:'Claim a weekly Ayatan Sculpture from Maroo’s mission. Fill it with Stars and trade it for Endo if desired.'},
    {id:'clem',group:'circuit',name:'Help Clem',desc:'Darvo’s weekly mission awards a Clem Specter Blueprint.'},
    {id:'teshin_rot',group:'vendors',name:'Teshin — Rotating Steel Path Honor',desc:'Check the rotating featured Steel Path Honors purchase; the 8-week rotation includes 50,000 Kuva for 55 Steel Essence, Umbra Forma, Endo and Rivens.'},
    {id:'teshin_kuva',group:'vendors',name:'Teshin — Kuva Packs',desc:'Buy up to 25 packs of 10,000 Kuva (15 Steel Essence each): 250,000 Kuva total each week.',max:25,tag:'25 packs'},
    {id:'teshin_relic',group:'vendors',name:'Teshin — Void Relic Packs',desc:'Buy up to 25 packs (15 Steel Essence each). Each pack contains 3 Void Relics: 75 relics total per week.',max:25,tag:'25 packs'},
    {id:'teshin_cipher',group:'vendors',name:'Teshin — Veiled Riven Cipher',desc:'One weekly Veiled Riven Cipher from Steel Path Honors, useful for revealing a veiled Riven challenge.'},
    {id:'yonta',group:'vendors',name:'Archimedean Yonta — Kuva',desc:'Exchange 5 Voidplume Pinions for 35,000 Kuva once per week in the Zariman Chrysalith.'},
    {id:'palladino',group:'vendors',name:'Iron Wake — Palladino Store',desc:'Purchase 35,000 Kuva for 10 Riven Slivers each week; also check veiled Rivens, 150,000 Credits, and 6,000 Endo.'},
    {id:'flare',group:'vendors',name:'Flare — Beating Heartstrings Kuva',desc:'Buy 14,000 Kuva for 100 Beating Heartstrings, up to 3 times per week (42,000 Kuva total), from Flare in Höllvania.',max:3,tag:'3 purchases'},
    {id:'acrithis_husks',group:'vendors',name:'Acrithis — Scuttler Husk Kuva',desc:'Exchange 25 Scuttler Husks for 14,000 Kuva up to 3 times per week (42,000 total) at Acrithis in the Dormizone.',max:3,tag:'3 purchases'},
    {id:'acrifhis',group:'vendors',name:'Acrithis — Weekly Wares',desc:'Check five weekly rotating Wares for Catalysts, Reactors, Rivens and Adapters; sometimes 10,000 Kuva for 10 Pathos Clamps (one purchase if offered). This is separate from the Scuttler Husk exchange.'},
    {id:'cavalero',group:'vendors',name:'Cavalero — Incarnon Market',desc:'Check Cavalero’s rotating weekly Incarnon Genesis offerings and purchase options, if available.'},
    {id:'catulast',group:'vendors',name:'Catulast — Weekly Aya',max:3,desc:'Trade Distilled Lashali for bundles of 5, 10 and 15 Aya (30 total).'},
    {id:'natahgasa',group:'vendors',name:'Natahgasa — Weekly Shop',desc:'Trade resources from Fornax and Perita for Kuva and other rewards in Tau. Requires Rank 5 with the Fornax Alliance.'},
    {id:'kaya',group:'vendors',name:'Kaya — Weekly Arcane',desc:'Check Kaya’s weekly Arcane offering in Höllvania; trade eligible Pix Chips for upgrades.'},
    {id:'nightcap',group:'vendors',name:'Nightcap — Weekly Shop',desc:'Buy 14,000 Kuva for 75 Fergolyte, up to 3 times per week (42,000 Kuva total), from Nightcap in Fortuna; other wares may rotate.',max:3,tag:'3 purchases'},
    {id:'zorba',group:'vendors',name:'Aspirant Zorba — Kuva',desc:'Buy 6,000 Kuva for 500 Atramentum up to 7 times per week from Aspirant Zorba at Relays (42,000 Kuva total).',max:7,tag:'7 purchases'},
    {id:'hunhow',group:'vendors',name:'Hunhow — Kuva',desc:'Buy 17,000 Kuva for 35 Crimson and 35 Emerald Talents, up to 3 times per week (51,000 Kuva total), from Hunhow in Pontis Tower.',max:3,tag:'3 purchases'},
    {id:'melica',group:'vendors',name:'Cephalon Melica — Kuva',desc:'Buy 10,500 Kuva for 150 Entropic Kuva up to 4 times per week (42,000 total) from Cephalon Melica at Yuvan Peak / Zariman.',max:4,tag:'4 purchases'},
    {id:'invigorations',group:'extras',name:'Helminth Invigorations',desc:'Refreshes the three available Warframe Invigorations each week; apply a temporary stat and ability buff.'},
    {id:'icebind',group:'extras',name:'The Icebind',desc:'Complete up to 3 rewarded Icebind runs each week (1 Cryobell per successful run): guaranteed Riven Splicer, Kuva and extra chest rewards.',max:3,tag:'3 runs',note:'You can hold up to 6 Cryobells.'},
    {id:'oops_eximus',group:'extras',name:'Oops! All Eximus!',desc:'Complete the Fables & Frontiers weekly Eximus challenge for the Surge Eximus Specter Blueprint.'},
    {id:'clan',group:'extras',name:'Clan Weekly Initiatives',desc:'Participate in weekly clan initiatives for additional clan-related rewards and progress.'},
    {id:'nightwave_store',group:'extras',name:'Nightwave Cred Offerings',desc:'Check Nora’s refreshed offerings for Aura Mods, cosmetics, upgrade blueprints and other seasonal rewards.'},
    {id:'conclave',group:'conclave',name:'Conclave Weekly Challenges',desc:'Conclave weekly challenges reset Friday 00:00 UTC, separately from the main Warframe weekly reset.',period:'friday'}
  ];
return { CATEGORIES, TASKS };
})();
