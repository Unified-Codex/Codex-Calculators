import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
execFileSync(process.execPath,['scripts/build.mjs','--check'],{stdio:'inherit'});
const read=p=>fs.readFileSync(p,'utf8');
const html=read('index.html'), registry=JSON.parse(read('tools.json'));
const ids=Object.keys(registry);
const unique=items=>assert.equal(items.length,new Set(items).size,'duplicate IDs or includes');
const matches=re=>[...html.matchAll(re)].map(m=>m[1]);
unique(matches(/\sid="([^"]+)"/g));
const files=matches(/<script[^>]+src="\.\/([^"?]+)\?/g);
const lazy=Object.values(registry).flatMap(t=>t.scripts);
unique(files);
const all=[...new Set([...files,...lazy,'sw.js'])];
for(const p of all)new vm.Script(read(p),{filename:p});
new vm.Script(files.map(read).join('\n;\n'),{filename:'shared globals'});
const source=all.map(read).join('\n');
assert((source.match(/navigator\.language/g)||[]).length<=2,'Use codexResolvedLanguage');
for(const id of ids){
  for(const attr of ['open-calculator','default-tool','drag-tool','hide-tool'])
    assert.equal(html.split('data-'+attr+'="'+id+'"').length,2,id+' '+attr);
  assert(html.includes('<main id="'+id+'App"'),id);
}
assert.equal(matches(/<main id="([^"]+)"/g).length,ids.length+1);
for(const name of ['Tombfinger','Catchmoon','Gaze','Rattleguts','Sporelacer','Vermisplicer'])
  for(const slot of ['primary','secondary'])assert(source.includes('"'+name+' ('+slot+')"'),name);
const context={window:{},document:{getElementById:()=>({})},rivenLabel:s=>s};
const run=p=>vm.runInNewContext(read(p),context,{filename:p});
for(const f of files.filter(p=>p.startsWith('i18n/locales/')))run(f);
const packs=context.window.codexPacks;
const languages='ar de es fr it ja pl pt ru zh'.split(' ');
assert.deepEqual(Object.keys(packs).sort(),languages);
for(const group of ['CODEX_NEW_TOOL_I18N','CODEX_CHALLENGE_TRANSLATIONS']){
  const keys=Object.keys(packs.es[group]).sort();assert(keys.length);
  for(const lang of languages){
    assert.deepEqual(Object.keys(packs[lang][group]).sort(),keys);
    for(const key of keys)assert(packs[lang][group][key].trim(),lang+' '+key);
  }
}
for(const p of all.filter(p=>p.startsWith('i18n/tools/')))run(p);
for(const [name,dict] of Object.entries(context.window).filter(([k])=>k.endsWith('_strings'))){
  for(const [key,map] of Object.entries(dict)){
    if(map.es && map.ar)for(const lang of languages)assert(map[lang],name+' '+key+' '+lang);
  }
}
run('data/riven-stats-and-weapons.js');run('tools/riven/stats.js');
const value=expr=>vm.runInNewContext(expr,context);
assert.equal(value("buildResultEntry(STAT_INDEX.get('Critical Chance'),1,C[3]).rangeText"),'151.9% to 185.6%');
assert.equal(value("st.rank=0;buildResultEntry(STAT_INDEX.get('Critical Chance'),1,C[3]).rangeText"),'16.9% to 20.6%');
const duplicate=read('tools/duplicate.js');
value(duplicate.slice(duplicate.indexOf('function expectedDamage'),duplicate.indexOf('function calculate(')).split('const input=')[0]);
assert.equal(value('expectedDamage(1,2)'),4);
assert.equal(value('optimalChance(2).bestChance'),1);
const relic=read('tools/relic.js');
value(relic.match(/const PROBS=.*?;\n/)[0]+relic.match(/window.CodexRelicMath=.*?;\n/)[0]);
const math=context.window.CodexRelicMath;
assert(Math.abs(math.squadChance(math.perRelic('rare','radiant'),4)-.3439)<1e-10);
assert.equal(math.staggerExpected(.1,4),.4);
for(const name of ['loadouts','drops'])assert.equal(JSON.parse(read('data/'+name+'.json')).schema,2);
console.log('Passed syntax, registration, locale, data and calculator checks for '+ids.length+' tools');
