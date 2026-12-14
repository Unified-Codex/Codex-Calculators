import '../js/drop-hotfix.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
execFileSync(process.execPath,['scripts/build.mjs','--check'],{stdio:'inherit'});
const read=p=>fs.readFileSync(p,'utf8');
execFileSync(process.execPath,['scripts/context.mjs','--check'],{stdio:'inherit'});
const html=read('index.html'), registry=JSON.parse(read('tools.json'));
const ids=Object.keys(registry);
const unique=items=>assert.equal(items.length,new Set(items).size,'duplicate IDs or includes');
const matches=re=>[...html.matchAll(re)].map(m=>m[1]);
unique(matches(/\sid="([^"]+)"/g));
const files=matches(/<script[^>]+src="\.\/([^"?]+)\?/g);
const lazy=Object.values(registry).flatMap(t=>t.scripts);
unique(files);
const all=[...new Set([...files,...lazy,'js/generated-riven.js','js/generated-notes.js','sw.js'])];
for(const p of all)new vm.Script(read(p),{filename:p});
new vm.Script(files.map(read).join('\n;\n'),{filename:'shared globals'});
const source=all.map(read).join('\n');
// The account picker starts before calculator translations are mounted.
const toolsSource=all.filter(p=>p!=='js/generated-profile.js').map(read).join('\n');
assert((toolsSource.match(/navigator\.language/g)||[]).length<=2,'Use codexResolvedLanguage');
for(const id of ids){
  for(const attr of ['open-calculator','default-tool','drag-tool','hide-tool'])
    assert.equal(html.split('data-'+attr+'="'+id+'"').length,2,id+' '+attr);
  assert(html.includes('<main id="'+id+'App"'),id);
}
assert.equal(matches(/<main id="([^"]+)"/g).length,ids.length+1);
for(const name of ['Tombfinger','Catchmoon','Gaze','Rattleguts','Sporelacer','Vermisplicer'])
  for(const slot of ['primary','secondary'])assert(source.includes('"'+name+' ('+slot+')"'),name);
const context={window:{},$:()=>({}),document:{getElementById:()=>({})},rivenLabel:s=>s};
const run=p=>vm.runInNewContext(read(p),context,{filename:p});
import {languages as localeIds,localeFile} from './locales.mjs';
context.window.codexLocaleMaps={};
for(const lang of localeIds){
  run('i18n/locales/'+lang+'.js');run(localeFile(lang));
  assert(context.window.codexLocaleMaps[lang]?.['Language'],lang);
}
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
import {home} from './bundles.mjs';
for(const p of new Set([...all,...home].filter(p=>p.startsWith('i18n/tools/'))))run(p);
function checkMessages(dict){
  const ref=dict.en||dict.es;
  const placeholders=s=>Array.from(s.matchAll(/\{[a-zA-Z_]+\}/g),m=>m[0]).sort();
  for(const language of dict.en?['en',...languages]:languages){
    const labels=dict[language];
    assert(labels,language);
    if(typeof ref==='string'){assert(labels.trim());continue}
    assert.deepEqual(Object.keys(labels).sort(),Object.keys(ref).sort(),language);
    for(const key of Object.keys(ref)){
      assert(labels[key].trim(),language+' '+key);
      assert.deepEqual(placeholders(labels[key]),placeholders(ref[key]),language+' '+key);
    }
  }
}
const {codex_relic_strings:relic,codex_weekly_strings:weekly,codex_circuit_strings:circuit,codex_coin_strings:coin}=context.window;
run('i18n/tools/portau.js');
checkMessages(context.window.portauWords);
assert.equal(registry.portau.description,context.window.portauWords.en.about);
checkMessages(context.window.invigorationsWords);
assert.equal(registry.invigorations.description,context.window.invigorationsWords.en.about);
assert.equal(registry.invigorations.title,context.window.invigorationsWords.en.title);
checkMessages(context.window.dashboardWords);
assert.equal(registry.dashboard.description,context.window.dashboardWords.en.about);
assert.equal(registry.dashboard.title,context.window.dashboardWords.en.title);
for(const dict of [{en:relic.BASE,...relic.I18N},...Object.values(weekly),circuit.STRINGS,coin.labels])checkMessages(dict);
for(const dict of [context.window.loadoutWords,context.window.duplicateWords])for(const entry of Object.values(dict))for(const lang of ['en',...languages])assert(entry[lang]?.trim(),lang);
for(const [name,dict] of Object.entries(context.window).filter(([k])=>k.endsWith('_strings'))){
  for(const [key,map] of Object.entries(dict)){
    if(map.es && map.ar)for(const lang of languages)assert(map[lang],name+' '+key+' '+lang);
  }
}
for(const lang of ['en',...languages]){
  const alertWords=context.window.fissureFavoriteWords[lang].split('|');
  assert(alertWords.length===20&&alertWords.every(Boolean),lang+' alert labels');
  const guide=context.window.fornaxTerms[lang].split('|');
  assert(guide.length===5&&guide.every(Boolean),lang+' Fornax guide');
  const terms=context.window.codexMissionTerms[lang].split('|');
  assert(terms.length===26&&terms.every(Boolean),lang+' mission labels');
  const words=context.window.codexFissures[lang];
  assert(words.length===22&&words.every(Boolean),lang+' fissure labels');
}
assert.equal(registry.fissures.description,context.window.codexFissures.en[1]);
run('data/fornax.js');
const tau=context.window.codexFornax;
for(const hub of tau.hubs)for(const i of tau.levels.keys()){
  const items=tau.rewards(hub,i);
  assert(Math.abs(items.reduce((sum,[,p])=>sum+p,0)-100)<.05);
  assert(items.some(([name,p])=>name==='Brysko '+hub.part+' Blueprint'&&p===(i<2?13.16:13.89)));
}
run('data/bounties.js');run('data/bounty-rules.js');run('data/bounty-rewards.js');
run('tools/bounty-boards.js');run('tools/bounty-rewards.js');
const bt=context.window.bountyBoards,bc=context.window.bountyCatalog;
for(const lang of ['en',...languages]){
  const labels=bc.labels[lang],words=context.window.bountyWords[lang].split('|');
  assert(words.length===34&&words.every(Boolean),lang+' bounty interface');
  const detail=context.window.bountyDetails[lang].split('|');
  const groups=context.window.bountyGroupLabels[lang];
  assert(groups.length===5&&groups.every(Boolean),lang+' bounty group controls');
  assert(detail.length===30&&detail.every(Boolean),lang+' bounty details');
  assert(labels.length===bc.labels.en.length&&labels.every(Boolean),lang+' bounty catalog');
}
const expiry=Date.now()+60000;
const tauSample=[{id:expiry+'TauFornaxSyndicate',expiry:new Date(expiry).toISOString(),jobs:[]}];
const [tauClock]=bt.world(tauSample,expiry-1);
assert(tauClock?.clock&&tauClock.board==='t'&&tauClock.end===expiry);
assert.equal(bt.world(tauSample,expiry).length,0);
const bountySample={expiry,bounties:{ZarimanSyndicate:[231,232,233,235,230].map(id=>({node:'SolNode'+id,challenge:'/ZarimanExterminateFastCompleteChallenge'}))}};
const [shared]=bt.oracle(bountySample,expiry-1);
assert(bt.match(shared,{path:'steel',tier:'1'})&&bt.match(shared,{path:'base'}));
assert(!bt.match(shared,{tier:'2'}));
const live={...shared,taskKey:shared.task};
const target={board:'z',mission:live.mission,tier:'1',task:live.taskKey};
assert(bt.alertMatch(live,target));
assert(!bt.alertMatch(live,{board:'z'}));
for(const missing of ['mission','tier','task'])assert(!bt.alertMatch(live,{...target,[missing]:''}));
assert(bt.alertMatch({...live,taskKey:''},{...target,task:''}));
assert.equal(bt.oracle(bountySample,expiry).length,0);
const shortened=structuredClone(bountySample);
shortened.bounties.ZarimanSyndicate.splice(1,1);
assert.equal(bt.oracle(shortened,expiry-1).length,0);
const missingTier=[{id:'CetusSyndicate',expiry:new Date(expiry).toISOString(),jobs:[{type:'Third',enemyLevels:[20,40]}]}];
assert.equal(bt.world(missingTier,expiry-1)[0].tier,'3');
const dailySample=[{id:'123RedVeilSyndicate',expiry:new Date(expiry).toISOString(),nodes:['Everest (Earth)']}];
assert.equal(bt.world(dailySample,expiry-1).length,0);
assert(!bt.eligible('SolNode231','').some(x=>x.includes('Flood')));
assert(bt.eligible('SolNode230','').some(x=>x.includes('Flood')));
assert(!bt.eligible('SolNode231','1').includes('ZarimanDefeatVoidAngelChallenge'));
assert(bt.eligible('SolNode231','5').includes('ZarimanDefeatVoidAngelChallenge'));
for(const node of Object.keys(bc.nodes)){
  assert(bt.eligible(node,'').length);
  for(const task of bt.eligible(node,''))assert.equal(bc.tasks[task][0],bc.nodes[node][0]);
}
const tentSample={expiry,CetusSyndicate:{TentA:['/RescueBountyResc'],TentC:['/RescueBountyResc']}};
assert.equal(bt.field(tentSample,expiry-1)[0].sites.join(','),'TentA,TentC');
assert.equal(bt.field(tentSample,expiry).length,0);
assert.equal(bt.cetus({expiry:new Date(expiry).toISOString(),isDay:false},expiry-1).length,2);
for(const job of bt.permanent.filter(r=>r.board==='n'))for(const sp of [true,false])
  assert(context.window.bountyRewards[context.window.bountyPayouts.source(job,sp)]);
assert.equal(bt.world(dailySample,expiry).length,0);
const arcana=Object.keys(context.window.bountyRewards).filter(k=>k.endsWith(' Arcana Isolation Vault'));
assert.equal(arcana.length,3);
for(const [i,name] of arcana.entries()){
  const levels=name.match(/Level (\d+) - (\d+)/).slice(1).join('–');
  const payout=context.window.bountyPayouts.source;
  assert.equal(payout({board:'d',levels,arcana:true,tier:'A'+(i+1)}),name);
  const vault=payout({board:'d',levels,tier:'V'+(i+1)});
  const tables=context.window.bountyRewards;
  assert(tables[name]['Rotation A · Stage 1']?.length);
  assert(tables[vault]['Rotation A · Final Stage']?.length);
  assert(!tables[vault]['Rotation A · Stage 1']);
}
// Mobile audio: trusted tap unlock, delayed resume, cancellation and foreground recovery.
{
  const events=new Map(), windowEvents=new Map();
  let context,starts=0,primes=0,enabled=true;
  const param=()=>({setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
  const node=()=>({connect(){},disconnect(){},gain:param(),frequency:param(),start(){},stop(){}});
  class Audio {
    constructor(){context=this;this.state='suspended';this.sampleRate=44100;this.currentTime=0;this.destination={};}
    createGain(){return node()}
    createBuffer(){return {}}
    createBufferSource(){return {...node(),start(){primes++}}}
    createOscillator(){return {...node(),start(){starts++}}}
    resume(){return new Promise(resolve=>{this.finish=()=>{this.state='running';resolve()}})}
  }
  const doc={hidden:false,addEventListener:(name,fn)=>events.set(name,fn)};
  const win={AudioContext:Audio,addEventListener:(name,fn)=>windowEvents.set(name,fn)};
  let wave,mediaPlays=0,revoked=0;
  vm.runInNewContext(read('tools/fissure-audio.js'),{window:win,document:doc,navigator:{maxTouchPoints:5,userActivation:{isActive:true}},
    Blob,URL:{createObjectURL(blob){wave=blob;return 'blob:test'},revokeObjectURL(){revoked++}}});
  const player=win.createFissureAudio(()=>enabled);
  events.get('touchend')({isTrusted:false});
  assert.equal(context,undefined);
  events.get('touchend')({isTrusted:true});
  assert.equal(primes,1);
  assert(player.play('sonar',55));
  assert.equal(starts,0);
  context.finish();await new Promise(resolve=>setImmediate(resolve));
  assert(starts>0);assert(player.ready());
  const count=starts;
  context.state='interrupted';
  player.play('void',55);player.stop();
  context.finish();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(starts,count);
  context.state='interrupted';doc.hidden=true;events.get('visibilitychange')();
  assert(!player.ready());
  doc.hidden=false;events.get('visibilitychange')();
  context.finish();assert(player.ready());
  enabled=false;context.state='interrupted';
  const previous=context.finish;windowEvents.get('pageshow')();
  assert.equal(context.finish,previous);
  win.Audio=class {play(){mediaPlays++;return Promise.resolve()}pause(){}};
  const fallback=win.createFissureAudio(()=>true);
  assert(fallback.play('void',55));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(mediaPlays,1);assert(fallback.ready());assert.equal(wave.type,'audio/wav');
  const wav=new Uint8Array(await wave.arrayBuffer());
  assert.equal(String.fromCharCode(...wav.slice(0,4)),'RIFF');assert(wav.length>44);
  context.finish();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(starts,count,'Do not play Web Audio after the media fallback succeeds');
  fallback.stop();assert.equal(revoked,1);
}
// Matching Tent C must alert once even when the identical Tent A row arrived first.
let sounds=0;
context.setTimeout=()=>0;
context.window.codexPreferences={watch(){}};
context.navigator={};
context.window.createFissureAudio=()=>({ready:()=>true,play:()=>sounds++,stop(){}});
run('tools/bounty-alerts.js');
const tentA={board:'e',tier:'field',mission:'same',taskKey:'',end:Date.now()+600000,search:'tent a',location:'Tent A',site:'TentA'};
const tentC={...tentA,site:'TentC',location:'Tent C',search:'tent c'};
for(const list of [[tentA,tentC],[tentC,tentA]]){
  sounds=0;
  const alerts=context.window.createBountyAlerts(()=>({}),()=>({sound:'void'}),()=>{});
  const matches=row=>bt.alertMatch(row,{board:'e',tier:'field',mission:'same',search:'Tent C'});
  alerts.observe(list,matches,true);alerts.observe(list,matches,true);
  assert.equal(sounds,1);
}
// A partial refresh containing only A must not silence a later matching C.
sounds=0;
{
 const alerts=context.window.createBountyAlerts(()=>({}),()=>({sound:'void'}),()=>{});
 const match=row=>bt.alertMatch(row,{board:'e',tier:'field',mission:'same',search:'Tent C'});
 for(const batch of [[tentA],[tentA,tentC],[tentC]])alerts.observe(batch,match,true);
 assert.equal(sounds,1);
}
// Recheck queued matches after audio unlock, even without another feed response.
{
  const saved=context.window.createFissureAudio;
  let ready=false,favorite=true;
  context.window.createFissureAudio=()=>({ready:()=>ready,play:()=>sounds++});
  for(const keep of [true,false]){
    sounds=0;ready=false;favorite=true;
    const alerts=context.window.createBountyAlerts(()=>({}),()=>({sound:'void'}),()=>{});
    alerts.observe([tentA],()=>favorite,false);
    alerts.observe([tentA,tentC],()=>favorite,true);
    assert.equal(sounds,0);
    favorite=keep;ready=true;
    alerts.flush();alerts.flush();alerts.observe([tentA,tentC],()=>true,true);
    assert.equal(sounds,keep?1:0);
  }
  context.window.createFissureAudio=saved;
}
// Two tabs use one persisted occurrence key even without Web Locks.
{
  sounds=0;
  const store=new Map([['-audio',{sound:'void'}]]);
  const tab=()=>context.window.createBountyAlerts(()=>({}),key=>store.get(key),(key,v)=>store.set(key,v),'test',()=>{});
  for(const player of [tab(),tab()])player.observe([tentA,tentC],()=>true,true,()=>true);
  assert.equal(sounds,1);
}
run('data/arbitrations.js');run('tools/arbitration-schedule.js');
const arb=context.window.arbitrationData,arbMath=context.window.arbitrationSchedule;
assert.equal(arbMath.rows(arb.start+arb.rotation.length*3600,null).length,0);
assert.equal(arb.nodes.length,88);
assert.equal(new Set(arb.nodes.map(n=>n[0])).size,88);
assert.equal(arb.nodes.filter(n=>n[5]==='?').length,47);
assert([...arb.rotation].every(c=>arb.nodes[c.charCodeAt(0)-35]));
for(const lang of ['en',...languages]){
  const labels=context.window.arbitrationWords[lang].split('|');
  assert(labels.length===64&&labels.every(Boolean),lang+' Arbitration interface');
  for(const n of arb.nodes)assert(n.slice(1,5).every(i=>arb.labels[lang][i]),lang+' '+n[0]);
}
assert.equal(arbMath.rows(1796706000)[0].id,'SolNode87');
assert.equal(arbMath.rows(1796709599)[0].id,'SolNode87');
assert.equal(arbMath.rows(1796709600)[0].id,'SolNode711');
assert(arbMath.excluded('02:00','22:00','06:00'));
assert(!arbMath.excluded('06:00','22:00','06:00'));
assert.throws(()=>arbMath.parse('1796706000,SolNode87',1796706000));
assert.throws(()=>arbMath.parse('1796706000,Unknown',1796706000));
assert(html.includes('https://discord.gg/arbitrations'));
run('data/riven-stats-and-weapons.js');run('tools/riven/stats.js');
const value=expr=>vm.runInNewContext(expr,context);
assert.equal(value("buildResultEntry(STAT_INDEX.get('Critical Chance'),1,C[3]).rangeText"),'151.9% to 185.6%');
assert.equal(value("st.rank=0;buildResultEntry(STAT_INDEX.get('Critical Chance'),1,C[3]).rangeText"),'16.9% to 20.6%');
import {validateDrops,validateLoadouts,packDrops} from './catalog.mjs';
execFileSync(process.execPath,['--test','push/test.mjs'],{stdio:'inherit'});
for(const suite of ['kuva','riven','offline','dashboard','portau','push','desktop'])execFileSync(process.execPath,['scripts/check-'+suite+'.mjs'],{stdio:'inherit'});
const notesNode={};
vm.runInNewContext(read('data/patchNotesData.js'),{document:{getElementById:()=>notesNode}});
const notes=JSON.parse(notesNode.textContent);
const versionSource=read('version.js');
const publicVersion=versionSource.match(/CODEX_DISPLAY_VERSION\s*=\s*"([\d.]+)"/)?.[1]
  || versionSource.match(/CODEX_VERSION\s*=\s*"([\d.]+)"/)?.[1];
if(publicVersion!==notes[0].version)console.warn('The newest public patch note is '+notes[0].version);
for(const n of notes)if(n.translations)assert.deepEqual(Object.keys(n.translations).sort(),languages);
for(const lang of ['en',...languages]){
  const labels=context.window.codexDropLabels[lang].split('|');
  assert(labels.length===14&&labels.every(Boolean)&&labels[0].includes('{n}')&&labels[0].includes('{total}'),lang);
}
run('js/calculator-math.js');
const {expectedDamage,optimalChance}=context.window.CodexDuplicateMath;
assert.equal(expectedDamage(1,2),4);
assert.equal(optimalChance(2).bestChance,1);
for(const m of [.1,.4,.8,1,1.95,2,2.1,3,4.6,10,50]){
  const {bestChance,bestDamage}=optimalChance(m);
  assert(bestChance>=0&&bestChance<=2);
  for(let i=0;i<=20000;i++)assert(expectedDamage(i/10000,m)<=bestDamage+1e-10);
}
const math=context.window.CodexRelicMath;
assert(Math.abs(math.squadChance(math.perRelic('rare','radiant'),4)-.3439)<1e-10);
assert.equal(math.staggerExpected(.1,4),.4);
assert.equal(math.perRelic('constructor','radiant'),undefined);
assert.equal(math.perRelic('rare','wrong'),undefined);
validateLoadouts(JSON.parse(read('data/loadouts.json')));
const data=JSON.parse(read('data/drops.json'));
validateDrops(data);
run('js/drop-codec.js');
// Exercise the interim corrections even after DE publishes a newer catalog.
const oldDrops={source_date:'09 December, 2026',coverage:{Relics:1,'Enemy Drops':1},rows:[
  ['Bounties','Board','','Meso V20 Relic (Radiant)',10],
  ['Relics','Meso V20 Relic (Intact)','','Vadarya Prime Blueprint',25.33],
  ['Relics','Axi B13 Relic (Radiant)','','Carrier Prime',10],
  ['Relics','Meso V19 Relic (Intact)','','Wyrm Prime',2],
  ['Enemy Drops','Ancient Thumper','','Coleoptera Lashalus',29.96,'Uncommon',100,'Mod'],
  ['Enemy Drops','Enemy','','Caustic Edge',10]
]};
const freshDrops=structuredClone(oldDrops);
freshDrops.source_date='10 December, 2026';
const correction=globalThis.codexDropHotfix;
assert(!correction.apply(freshDrops));
assert.equal(freshDrops.rows.length,6);
assert(!freshDrops.rows[4].pending);
assert(!correction.older('2026-12-11'));
assert(correction.apply(oldDrops));
assert.deepEqual(oldDrops.rows.slice(0,4).map(r=>r[3]),['Meso V21 Relic (Radiant)','Vadarya Prime Blueprint','Carrier Prime Blueprint','Wyrm Prime Blueprint']);
assert(oldDrops.rows[1].retired&&oldDrops.rows[4].pending);
assert.equal(oldDrops.rows[5][3],'Caustic Severity');
assert.equal(oldDrops.rows.filter(r=>r[3]==='Lex Prime Blueprint').length,4);
assert.equal(oldDrops.rows.filter(r=>r[3]==='Vespidae Lashalus'&&r[4]===100&&r[7]==='Steel Path').length,1);
correction.apply(oldDrops);
assert.equal(oldDrops.rows.length,31);
const packed=packDrops(data);
const decoded=context.window.decodeCodexDrops(packed);
assert(JSON.stringify(decoded.rows)===JSON.stringify(data.rows),'Lossless catalog round trip');
packed.columns[0][0]=-1;
assert.throws(()=>context.window.decodeCodexDrops(packed));
console.log('Passed syntax, registration, locale, data and calculator checks for '+ids.length+' tools');
