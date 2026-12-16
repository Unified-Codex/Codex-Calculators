// Compile the same data and parsers used by the browser without evaluating remote code.
import {readFileSync,writeFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const root=new URL('../',import.meta.url);
const sources=['js/alert-tools','js/alert-words','data/arbitrations','data/bounties','data/fissure-nodes',
  'i18n/tools/bounties','i18n/tools/bounty-details','i18n/tools/fissures','i18n/tools/fissure-missions',
  'i18n/tools/teshin','tools/weekly-rotations',
  'tools/fissure-model','tools/bounty-boards','tools/bounty-labels'];
// No Tau bounty assignments are exposed by the feed. Never synthesize them.
const prelude='const window={fornaxGuide:{localize:()=>({})}};\n';
// Keep notification names in sync with the tracker. Only ship the eight
// reward labels per language, never the calculators' full dictionaries.
const read=path=>readFileSync(new URL(path+'.js',root),'utf8');
const terms=runInNewContext(read('i18n/codex_game_terms')+'\nCODEX_GAME_TERMS');
const rewards=runInNewContext(read('tools/weekly-rotations')+'\nwindow.codexHonorsRotation.REWARDS',{window:{}});
const honorsLabels=Object.fromEntries(Object.entries(terms).map(([lang,words])=>[lang,
  Object.fromEntries(rewards.map(({id,name})=>[id,words[name]||name]))]));
writeFileSync(new URL('generated.mjs',import.meta.url),prelude+
  'window.honorsLabels='+JSON.stringify(honorsLabels)+';\n'+sources.map(read).join('\n;\n')+
  '\nexport default window;\n');
