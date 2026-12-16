// Compile the same data and parsers used by the browser without evaluating remote code.
import {readFileSync,writeFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const sources=['js/alert-tools','js/alert-words','data/arbitrations','data/bounties','data/fissure-nodes',
  'i18n/tools/bounties','i18n/tools/bounty-details','i18n/tools/fissures','i18n/tools/fissure-missions',
  'i18n/tools/teshin','tools/weekly-rotations',
  'tools/fissure-model','tools/bounty-boards','tools/bounty-labels'];
// No Tau bounty assignments are exposed by the feed. Never synthesize them.
const prelude='const window={fornaxGuide:{localize:()=>({})}};\n';
writeFileSync(new URL('generated.mjs',import.meta.url),prelude+
  sources.map(path=>readFileSync(new URL(path+'.js',root),'utf8')).join('\n;\n')+
  '\nexport default window;\n');
