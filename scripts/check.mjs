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
// Guest tools still run locally. Retired transfer code must stay out of both builds.
assert.doesNotMatch(html+'\n'+source,/\b(?:moveToUnified|moveGuest|codexMoveStore|codex-guest-move-v1)\b|\.\/move\.html/);
const {assets}=JSON.parse(read('build-assets.json'));
assert(!assets.includes('js/goatcounterConfig.js'),'Analytics must not be an offline dependency');
for(const name of assets)
  assert(!['move.html','js/move-store.js','js/move.js','css/move.css'].includes(name),'Retired guest transfer asset: '+name);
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
import {languages as localeIds,localeFile,startupDictionaries} from './locales.mjs';
context.window.codexLocaleMaps={};
run('js/registry.js');
assert.deepEqual([...context.window.codexSupportedLanguages],['en',...localeIds]);
const originalWords={};
for(const filename of startupDictionaries){
  assert(!assets.includes(filename),'Unsplit startup dictionary '+filename);
  vm.runInNewContext(read(filename),{window:originalWords},{filename});
}
run(localeFile('en'));
assert(read('js/generated-home.js').startsWith(read(localeFile('en'))));
assert(!assets.includes(localeFile('en')),'English fallback is built into home');
assert.deepEqual(Object.keys(context.window.dashboardWords),['en']);
assert.deepEqual(Object.keys(context.window.bountyCatalog.labels),['en']);
assert.deepEqual(Object.keys(context.window.codex_weekly_strings.MESSAGES),[]);
run('data/archimedea-effects.js');
const effectSource=context.window.codexArchimedeaEffects;
// Compare amounts independently of translated word order, spacing and percent signs.
const quantities=text=>(text.normalize('NFKC').replace(/[\u2066-\u2069\s]/g,'')
  .replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replaceAll('٪','%').replaceAll('−','-')
  .replace(/%([+-]?\d+)/g,'$1%') // Turkish places the percent sign first.
  .match(/[+-]?\d+%?/g)||[]).sort();
for(const lang of localeIds){
  assert(assets.includes(localeFile(lang)),'Missing offline language '+lang);
  run('i18n/locales/'+lang+'.js');run(localeFile(lang));
  const map=context.window.codexLocaleMaps[lang];
  assert(map?.['Language'],lang);
  const translated=context.window.codexArchimedeaLocales[lang];
  assert.deepEqual(Object.keys(translated).sort(),Object.keys(effectSource).sort(),lang+' Archimedea modifiers');
  for(const [id,text] of Object.entries(translated)){
    assert(text.trim()&&!text.includes('\uFFFD'),lang+' modifier '+id);
    assert.deepEqual(quantities(text),quantities(effectSource[id]),lang+' modifier amounts '+id);
  }
  for(const {title,description} of Object.values(registry)){
    for(const text of [title,description])assert(map[text]?.trim(),lang+' missing home label: '+text);
  }
  const slots=s=>Array.from(s.matchAll(/\{[a-zA-Z_0-9]+\}/g),m=>m[0]).sort();
  for(const [key,value] of Object.entries(map)){
    assert(value.trim()&&!value.includes('\uFFFD'),lang+' invalid text: '+key);
    assert.deepEqual(slots(value),slots(key),lang+' placeholders: '+key);
  }
}
// Replaying every language must reconstruct all reviewed dictionaries,
// including the nested Weekly and Nightwave tables, without changing a label.
for(const [name,words] of Object.entries(originalWords))
  assert.deepEqual(structuredClone(context.window[name]),structuredClone(words),name+' language packs');
const packs=context.window.codexPacks;
const languages=[...localeIds].sort();
const recovery=html.match(/<template id="launchRecovery">([\s\S]*?)<\/template>/)[1];
assert.deepEqual([...recovery.matchAll(/<span lang="([^"]+)"[^>]*>[^<]+<\/span>/g)].map(m=>m[1]).sort(),['en',...languages].sort());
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
  const placeholders=s=>Array.from(s.matchAll(/\{[a-zA-Z_0-9]+\}/g),m=>m[0]).sort();
  for(const language of dict.en?['en',...languages]:languages){
    const labels=dict[language];
    assert(labels,language);
    if(typeof ref==='string'){
      assert(labels.trim());
      assert.deepEqual(placeholders(labels),placeholders(ref),language+' message placeholders');
      continue;
    }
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
run('i18n/tools/portau-social.js');
checkMessages(context.window.portauSocialWords);
assert.equal(registry.portau.description,context.window.portauWords.en.about);
checkMessages(context.window.invigorationsWords);
checkMessages(context.window.ehpWords);
assert.equal(registry.ehp.title,context.window.ehpWords.en.title);
assert.equal(registry.ehp.description,context.window.ehpWords.en.about);
assert.equal(registry.invigorations.description,context.window.invigorationsWords.en.about);
assert.equal(registry.invigorations.title,context.window.invigorationsWords.en.title);
checkMessages(context.window.dashboardWords);
assert.equal(registry.dashboard.description,context.window.dashboardWords.en.about);
assert.equal(registry.dashboard.title,context.window.dashboardWords.en.title);
const nightwave=context.window.codex_nightwave_strings;
checkMessages(nightwave.acts);
checkMessages(nightwave.forecast);
checkMessages({en:nightwave.EN,...nightwave.changes});
assert.equal(registry.nightwave.title,nightwave.EN.title);
assert.equal(registry.nightwave.description,nightwave.EN.card);
for(const [lang,words] of Object.entries({en:nightwave.EN,...nightwave.changes}))
  assert.equal(words.title,context.window.dashboardWords[lang].nightwave);
for(const dict of [{en:relic.BASE,...relic.I18N},...Object.values(weekly),circuit.STRINGS,coin.labels])checkMessages(dict);
run('js/alert-words.js');
for(const lang of languages){
  const notifications=context.window.codexAlertWords[lang].split('|');
  assert.notEqual(notifications[3],notifications[10],lang+' distinguish unsupported notifications from save errors');
  const copy={...weekly.DESCRIPTIONS[lang],...weekly.OCT_2026_DESCRIPTIONS[lang]};
  assert.match(copy.bird,/[5٥]/,lang+' Cavia rank');
  assert(weekly.WEEKLY_TITLE_TRANSLATIONS_521[lang].natahgasa?.trim(),lang+' Natahgasa shop title');
  assert.match(copy.natahgasa,/[5٥]/,lang+' Fornax Alliance rank');
  for(const id of ['teshin_kuva','teshin_relic'])assert.match(copy[id],/15|١٥/,lang+' Steel Essence price');
  assert.doesNotMatch(weekly.ICEBIND_NOTE_TRANSLATIONS[lang],/Cryokeys/i,lang+' Icebind uses Cryobells');
}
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
  for(const [i,source] of bc.labels.en.entries()){
    const tokens=s=>[...quantities(s).filter(x=>x.endsWith('%')),...s.match(/#/g)||[]];
    assert.deepEqual(tokens(labels[i]),tokens(source),lang+' bounty objective '+i);
  }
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
// Preserve the provider's actual activation for first-sample alert eligibility.
// Expiry-only boards and old snapshots must not acquire a guessed start.
{
  const start=Math.floor(Date.now()/1000)*1000-60000,end=start+9000000;
  const iso=value=>new Date(value).toISOString();
  const source=[
    {id:end+'CetusSyndicate',jobs:[{id:'CaptureBountyCapTwo'+end,type:'Spy Catcher',enemyLevels:[5,15]}]},
    {id:end+'SolarisSyndicate',jobs:[{id:'VenusTheftJobResource'+end,type:'Resource Grab',enemyLevels:[5,15]}]},
    {id:end+'EntratiSyndicate',jobs:[{id:'DeimosKeyPiecesBounty'+end,type:'Key Pieces',enemyLevels:[15,25]},
      {type:'Isolation Vault Chamber B',enemyLevels:[30,40],uniqueName:'/VaultBountyTierATableBRewards'}]},
    {id:end+'TauFornaxSyndicate',jobs:[]}
  ].map(row=>({...row,activation:iso(start),expiry:iso(end)}));
  for(const now of [start,start+1,end-1]){
    const rows=bt.world(source,now);
    assert.equal(rows.length,5);
    assert(rows.every(row=>row.start===start&&row.end===end));
    assert(rows.some(row=>row.tier==='V1')&&rows.some(row=>row.clock&&row.board==='t'));
  }
  assert.equal(bt.world(source,start-1).length,0,'A future board cannot become an active snapshot');
  assert.equal(bt.world(source,end).length,0);
  const malformed=[undefined,null,false,0,start,String(start),'',iso(start).slice(0,10),iso(start).slice(0,-1),
    'not-a-date','2020-02-30T00:00:00.000Z','1970-01-01T00:00:00.000Z'];
  for(const value of malformed){
    const rows=bt.world(source.map(row=>({...row,activation:value})),start);
    assert.equal(rows.length,5,'A missing start does not discard otherwise usable legacy board rows');
    assert(rows.every(row=>!Object.hasOwn(row,'start')),'Malformed activation cannot authorize recovery');
  }
  for(const isDay of [false,true]){
    const clock={activation:iso(start),expiry:iso(start+(isDay?6000000:3000000)),isDay};
    const rows=bt.cetus(clock,start);
    assert.equal(rows.length,isDay?1:2);
    assert(rows.every(row=>row.start===start&&row.end===Date.parse(clock.expiry)));
    assert.equal(bt.cetus(clock,start-1).length,0,'A future Cetus phase must wait for its activation');
    for(const value of malformed){
      const unknown=bt.cetus({...clock,activation:value},start);
      assert.equal(unknown.length,rows.length);
      assert(unknown.every(row=>!Object.hasOwn(row,'start')),'Cetus does not infer activation from expiry');
    }
  }
  for(const value of [iso(start).replace('.000Z','Z'),iso(start).replace('.000Z','.12Z')]){
    const rows=bt.world(source.map(row=>({...row,activation:value})),start+1000);
    assert(rows.every(row=>row.start===Date.parse(value)),'Preserve valid UTC timestamp precision');
  }
  assert(bt.oracle({...bountySample,expiry:end,activation:iso(start),start},start)
    .every(row=>!Object.hasOwn(row,'start')),'Oracle has no documented activation field');
  assert(bt.field({...tentSample,expiry:end,activation:iso(start),start},start)
    .every(row=>!Object.hasOwn(row,'start')),'Field locations have no documented activation field');
  const row={board:'e',clock:true,start,end};
  assert(bt.validRow(row)&&bt.validRow({board:'e',clock:true,end}));
  for(const value of [null,0,-1,NaN,Infinity,start+.5,String(start),end,end+1])
    assert(!bt.validRow({...row,start:value}),'Cached activation must be a positive integer before expiry');
}
// Both Narmer jobs are published for a rotation. Only the explicit Cetus
// cutoff identifies the changeover, regardless of feed order.
{
  const iso=t=>new Date(t).toISOString();
  const start=Date.now()-60000,dusk=start+5998873,end=start+8998873;
  const board=(id,timeBound,until)=>({id:id+'Syndicate',activation:iso(start),expiry:iso(end),jobs:[
    {type:'Regular',enemyLevels:[5,15]},{type:'Narmer',enemyLevels:[50,70],timeBound,expiry:iso(until)}
  ]});
  const plains=board('Cetus','day',dusk),vallis=board('Solaris','night',end);
  const source=[vallis,plains],special=rows=>rows.filter(r=>r.tier==='N');
  const active=(data,t)=>special(bt.world(data,t)).map(r=>r.board).join();
  assert.equal(active(source,start),'e');
  assert.equal(active([plains],dusk-1),'e');
  assert.equal(active(source,dusk-1),'e');
  assert.equal(active(source,dusk),'v');
  assert.equal(active(source,end-1),'v');
  assert.equal(active(source,end),'');
  assert.equal(active([vallis],dusk),'','A night job alone cannot establish dusk');
  assert.equal(active([{...plains,activation:iso(start-1)},vallis],dusk),'');
  assert.equal(active([plains,{...vallis,activation:undefined}],dusk),'');
  assert.equal(active([plains,board('Solaris','night',end-1)],dusk),'');
  assert.equal(active([plains,board('Cetus','day',dusk-1),vallis],dusk),'','Ambiguous cutoff');
  const damaged=structuredClone(source);
  damaged[1].jobs[1].expiry='invalid';
  assert.equal(active(damaged,dusk),'');
  const legacy=structuredClone(source);
  for(const b of legacy)delete b.jobs[1].timeBound;
  assert.equal(active(legacy,dusk),'v,e');
  for(const now of [dusk-1,dusk]){
    const fresh=bt.mergeWorld([],bt.world(source,now),now);
    assert.equal(fresh.length,3,'A special offer may end before the regular jobs');
    assert.equal(Math.min(...fresh.map(r=>r.end)),now<dusk?dusk:end);
    const [job]=special(fresh);
    if(now<dusk)assert.equal(job.start,start);
    else assert(!Object.hasOwn(job,'start'),'Visibility is not proof of a first-scan activation');
    const merged=bt.combine(bt.world,fresh,bt.world(legacy,now),now,new Set());
    assert.equal(special(merged.rows).length,1,'The old cache must not restore the inactive Narmer');
  }
}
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
    createGain(){
      const gain=node();
      if(!this.master){this.master=gain;gain.gain.setValueAtTime=v=>{this.level=v}}
      return gain;
    }
    createBuffer(){return {}}
    createBufferSource(){return {...node(),start(){primes++}}}
    createOscillator(){return {...node(),start(){starts++}}}
    resume(){return new Promise(resolve=>{this.finish=()=>{this.state='running';resolve()}})}
  }
  const doc={hidden:false,addEventListener:(name,fn)=>events.set(name,fn)};
  const win={AudioContext:Audio,addEventListener:(name,fn)=>windowEvents.set(name,fn)};
  let wave,mediaPlays=0,revoked=0;
  const navigator={maxTouchPoints:5,userAgent:'Mozilla/5.0 (iPhone)',userActivation:{isActive:true}};
  vm.runInNewContext(read('tools/fissure-audio.js'),{window:win,document:doc,navigator,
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
  assert.equal(context.level,(55/100)**1.5*.48,'Set gain before the first sample');
  const count=starts;
  context.state='interrupted';
  player.play('void',55);player.stop();
  context.finish();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(starts,count);
  context.state='interrupted';doc.hidden=true;events.get('visibilitychange')();
  assert(!player.ready());
  doc.hidden=false;events.get('visibilitychange')();
  context.finish();assert(player.ready());
  doc.hidden=true;events.get('visibilitychange')();
  assert.equal(context.state,'running');assert(!player.ready(),'A hidden mobile context is not evidence of audible playback');
  assert.equal(player.play('void',55),false);assert.equal(starts,count);
  doc.hidden=false;events.get('visibilitychange')();assert(player.ready());
  context.state='interrupted';player.play('void',55);
  const lateResume=context.finish;
  doc.hidden=true;events.get('visibilitychange')();
  doc.hidden=false;events.get('visibilitychange')();
  lateResume();context.finish();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(starts,count,'A cue cancelled on hide must not replay when an older resume settles');
  assert.equal(player.play('',55),false);assert.equal(starts,count,'Silent does not schedule a cue');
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
// A real tracker must retain hidden mobile occurrences, discard expired ones,
// and play one cue for the still-live batch after returning to the foreground.
for(const [userAgent,platform,mobile] of [
  ['Mozilla/5.0 (iPhone)','iPhone',true],['Mozilla/5.0 (Linux; Android 15)','Linux',true],
  ['Mozilla/5.0 (Macintosh)','MacIntel',true],['Mozilla/5.0 (Windows NT 10.0)','Win32',false]
]){
  let clock=Date.now(),starts=0;
  const events=new Map(),store=new Map([['-audio',{sound:'void',volume:55}]]),fields=new Map();
  const param=()=>({setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
  const node=()=>({connect(){},disconnect(){},gain:param(),frequency:param(),start(){},stop(){}});
  class Audio {
    constructor(){this.state='running';this.sampleRate=44100;this.currentTime=0;this.destination={};}
    createGain(){return node()}createBuffer(){return {}}createBufferSource(){return node()}
    createOscillator(){return {...node(),start(){starts++}}}
  }
  const document={hidden:false,addEventListener:(name,fn)=>events.set(name,fn)};
  const window={AudioContext:Audio,addEventListener(){},codexPreferences:{watch(){}}};
  const ctx=vm.createContext({window,document,navigator:{maxTouchPoints:5,userAgent,platform,userActivation:{isActive:true}},
    Date:class extends Date{static now(){return clock}},setTimeout(){}});
  vm.runInContext(read('tools/fissure-audio.js'),ctx);vm.runInContext(read('tools/bounty-alerts.js'),ctx);
  const get=id=>{if(!fields.has(id))fields.set(id,{});return fields.get(id)};
  const alerts=window.createBountyAlerts(get,(key,fallback)=>store.get(key)??fallback,(key,value)=>store.set(key,value),
    'fixture',()=>{},()=> 'Mission');
  events.get('touchend')({isTrusted:true});
  document.hidden=true;events.get('visibilitychange')();
  const rows=['expired','live-one','live-two'].map((mission,i)=>({board:'z',tier:'1',mission,taskKey:'',end:clock+(i?300000:1000)}));
  alerts.observe(rows,()=>true,true);
  if(!mobile){assert.equal(starts,5,'A touch-capable desktop keeps its existing background audio');continue}
  assert.equal(starts,0);assert(!store.has('-heard'),'Hidden playback must not consume the occurrence ledger');
  clock+=2000;document.hidden=false;events.get('visibilitychange')();alerts.flush();
  assert.equal(starts,5,'One selected Void cue for the live batch, not a burst of missed cues');
  const heard=Object.keys(store.get('-heard'));
  assert.equal(heard.length,2);assert(heard.every(id=>!id.includes('expired')));
  alerts.flush();assert.equal(starts,5,'Foreground recovery must not replay an already heard batch');
}
// The actual Preview button must use normal iOS media playback even when the
// ambient Web Audio context says running. Only a successful play primes reuse.
{
  let context,player,mediaPlays=0,oscillators=0,result='resolve',settle,remotePreview;
  const events=new Map(),fields=new Map(),waves=[];
  const param=()=>({setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
  const node=()=>({connect(){},disconnect(){},gain:param(),frequency:param(),start(){},stop(){}});
  class AudioContext {
    constructor(){context=this;this.state='running';this.sampleRate=44100;this.currentTime=0;this.destination={};}
    createGain(){return node()}createBuffer(){return {}}createBufferSource(){return node()}
    createOscillator(){return {...node(),start(){oscillators++}}}
  }
  class Audio {
    play(){
      mediaPlays++;
      return result==='reject'?Promise.reject(Object.assign(Error('Autoplay denied'),{name:'NotAllowedError'})):
        result==='pending'?new Promise(resolve=>settle=resolve):Promise.resolve();
    }
    pause(){}
  }
  const navigator={maxTouchPoints:5,userAgent:'Mozilla/5.0 (iPhone)',userActivation:{isActive:true}};
  const document={hidden:false,addEventListener:(name,fn)=>events.set(name,fn)};
  const window={AudioContext,Audio,addEventListener(){},codexPreferences:{watch(){}},
    codexDesktop:{bind(_scope,_view,preview){remotePreview=preview}}};
  const ctx=vm.createContext({window,document,navigator,Blob,
    URL:{createObjectURL(blob){waves.push(blob);return 'blob:fixture-'+waves.length},revokeObjectURL(){}},setTimeout(){}});
  ctx.atob=atob;
  vm.runInContext(read('js/generated-alert-clips.js'),ctx);
  vm.runInContext(read('tools/fissure-audio.js'),ctx);
  const create=window.createFissureAudio;window.createFissureAudio=(...args)=>(player=create(...args));
  vm.runInContext(read('tools/bounty-alerts.js'),ctx);
  const get=id=>{if(!fields.has(id))fields.set(id,{});return fields.get(id)};
  window.createBountyAlerts(get,()=>({sound:'void',volume:37}),()=>{},'fixture',()=>{},()=> 'Mission');
  player.unlock();assert.equal(context.state,'running');
  navigator.userActivation.isActive=false;
  remotePreview();assert.equal(mediaPlays,0,'An asynchronous receipt cannot prime unapproved media');
  navigator.userActivation.isActive=true;
  fields.get('Preview').onclick();
  assert.equal(mediaPlays,1,'Preview invokes HTMLAudio.play synchronously during the tap');
  assert.equal(oscillators,0);assert(!player.ready(),'A pending play is not successful priming');
  await new Promise(resolve=>setImmediate(resolve));
  assert(player.ready());assert.equal(waves[0].type,'audio/wav');
  const wav=new Uint8Array(await waves[0].arrayBuffer());
  assert.equal(String.fromCharCode(...wav.slice(0,4)),'RIFF');assert(wav.length>44);
  navigator.userActivation.isActive=false;
  assert(player.play('sonar',55));await new Promise(resolve=>setImmediate(resolve));
  assert.equal(mediaPlays,2,'Foreground automatic cues reuse the successfully primed media element');
  result='reject';assert(player.play('void',55));await new Promise(resolve=>setImmediate(resolve));
  assert(!player.ready());assert.equal(oscillators,0,'Denied media must not launch a second Web Audio engine');
  remotePreview();assert.equal(mediaPlays,3,'A receipt after denial cannot restore activation');
  navigator.userActivation.isActive=true;result='pending';fields.get('Preview').onclick();
  document.hidden=true;events.get('visibilitychange')();
  assert.equal(player.preview('void',55),false);assert.equal(player.play('void',55),false);
  document.hidden=false;events.get('visibilitychange')();settle();await new Promise(resolve=>setImmediate(resolve));
  assert(!player.ready(),'A cancelled late play cannot prime media after returning');assert.equal(mediaPlays,4);
  result='resolve';fields.get('Preview').onclick();await new Promise(resolve=>setImmediate(resolve));
  navigator.userActivation.isActive=false;remotePreview();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(mediaPlays,6,'A receipt may reuse an already primed element');assert.equal(oscillators,0);
  fields.get('Sound').value='';fields.get('Sound').onchange();fields.get('Preview').onclick();
  assert.equal(mediaPlays,6,'Selecting Silent never invokes media playback');
  const clips=window.warframeCues;
  assert.deepEqual([...clips.ids],['zarium','cache','duviri','clem','ordis','wally','arbiter']);
  for(const id of clips.ids){
    for(const lang of ['en',...localeIds])assert(!clips.label(id,lang).includes('undefined'));
    const before=mediaPlays;
    assert(player.preview(id,100));
    assert.equal(mediaPlays,before+1,'Synchronous iOS preview for '+id);
    const samples=clips.samples(id),original=fs.readFileSync('assets/alerts/'+id+'.wav');
    assert(samples.length>8000&&samples.some(x=>Math.abs(x)>.1));
    assert.equal(samples.length,(original.length-44)/2);
    assert(samples.every((value,i)=>value===original.readInt16LE(44+2*i)/32768),'Lossless clip '+id);
    assert.equal(clips.samples(id),samples,'Reuse decoded samples for '+id);
    const view=new DataView(await waves.at(-1).arrayBuffer());
    assert.equal(view.byteLength,44+2*samples.length);
    assert.equal(view.getUint32(24,true),16000);
    const peak=samples.findIndex(x=>Math.abs(x)>.1);
    assert.equal(view.getInt16(44+2*peak,true),Math.round(samples[peak]*.48*32767));
  }
  // Exercise browsers without Uint8Array.fromBase64 and reject a truncated clip.
  const packed=window.codexPackedAlertClips.wally;
  const legacy={codexPackedAlertClips:{wally:packed,truncated:packed.slice(0,-8)}};
  vm.runInNewContext(read('tools/fissure-audio.js'),{window:legacy,atob,
    Uint8Array:class extends Uint8Array {static fromBase64=undefined}});
  assert.deepEqual(Buffer.from(legacy.warframeCues.samples('wally').buffer),Buffer.from(clips.samples('wally').buffer));
  assert.throws(()=>legacy.warframeCues.samples('truncated'));
  assert.equal(legacy.warframeCues.samples('custom'),undefined);
  assert.equal(oscillators,0);
}
// An Arbitration claim may settle after the phone was hidden. Recheck the
// actual player before consuming its local heard marker or starting a cue.
{
  const source=read('tools/arbitrations.js'),store=new Map(),document={hidden:false};
  let callback,plays=0;
  const key='arbitration-fixture',current={id:'node',key:'current',epoch:Math.floor(Date.now()/1000)};
  const ctx={document,Date,lastAlert:'',favorites:new Set(['node']),key,
    toneFor:()=> 'void',heard:()=>store.get(key+'-heard')||'',desktop:{enabled:()=>false},
    audio:{ready:()=>!document.hidden,play:()=>{plays++;return true}},
    localStorage:{setItem:(name,value)=>store.set(name,value)},
    window:{codexAlerts:{once(_scope,_items,fn){callback=fn}}}};
  vm.runInNewContext(source.slice(source.indexOf('function notify(current){'),source.indexOf('\nfunction render(){')),ctx);
  ctx.notify(current);document.hidden=true;callback();
  assert.equal(plays,0);assert.equal(ctx.lastAlert,'');assert.equal(store.size,0);
  document.hidden=false;ctx.notify({...current,key:'next'});callback();callback();
  assert.equal(plays,1,'A current foreground callback plays once even if invoked again');
  assert.equal(store.get(key+'-heard'),'next');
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
for(const suite of ['kuva','riven','ehp','offline','dashboard','recovery','portau','push','desktop'])execFileSync(process.execPath,['scripts/check-'+suite+'.mjs'],{stdio:'inherit'});
const notesNode={};
vm.runInNewContext(read('data/patchNotesData.js'),{document:{getElementById:()=>notesNode}});
const notes=JSON.parse(notesNode.textContent);
const versionSource=read('version.js');
const publicVersion=versionSource.match(/CODEX_DISPLAY_VERSION\s*=\s*"([\d.]+)"/)?.[1]
  || versionSource.match(/CODEX_VERSION\s*=\s*"([\d.]+)"/)?.[1];
if(publicVersion!==notes[0].version)console.warn('The newest public patch note is '+notes[0].version);
// Older releases use a separate index. Verify what the renderer actually shows.
const summaries=vm.createContext({});
vm.runInContext(read('i18n/rivenPatchTranslation.js'),summaries);
for(const lang of languages){
  summaries.rivenLang=()=>lang;
  for(const n of notes){
    if(n.translations)assert.deepEqual(Object.keys(n.translations).sort(),languages);
    const text=n.translations?.[lang]||summaries.translatedPatchSummary(n.version);
    assert(text?.trim(),lang+' missing patch summary: '+n.version);
  }
}
for(const lang of ['en',...languages]){
  const labels=context.window.codexDropLabels[lang].split('|');
  assert(labels.length===14&&labels.every(Boolean)&&labels[0].includes('{n}')&&labels[0].includes('{total}'),lang);
  const oddsLabels=context.window.codexDropChanceLabels[lang].split('|');
  assert(oddsLabels.length===16&&oddsLabels.every(Boolean)&&[6,7,8,15].every(i=>oddsLabels[i].includes('{n}')),lang);
}
run('js/calculator-math.js');
const {expectedDamage,optimalChance}=context.window.CodexDuplicateMath;
assert.equal(expectedDamage(1,2),4);
assert.equal(optimalChance(2).bestChance,1);
const {finalMultiplier}=context.window.CodexDuplicateMath;
assert.equal(finalMultiplier('3',true),4.2);
assert.equal(expectedDamage(2,finalMultiplier('3',true)),7.4);
assert.equal(expectedDamage(3,finalMultiplier('3',true)),1+3*(4.2-1));
assert.equal(finalMultiplier('3',false),3);
assert.equal(expectedDamage(1,finalMultiplier('4',true)),10.4);
assert.equal(optimalChance(finalMultiplier('3',true)).bestChance,1.34375);
for(const raw of ['',0,-1,Infinity,'bad'])assert(Number.isNaN(finalMultiplier(raw,true)));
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
run('tools/drop-odds.js');
const odds=context.window.codexDropOdds;
const mod=(item,table)=>['Enemy Drops','Test','','Example',item,'Rare',table,'Mod'];
assert.equal(odds.displayPercent(mod(0.54,3)),'0.0162%');
assert.equal(odds.displayPercent(mod(25.29,4.5)),'1.13805%');
assert.equal(odds.displayPercent(mod(1e-7,0.01)),'0.00000000001%');
assert.equal(odds.displayPercent(mod(99.99999,100)),'99.99999%');
assert.equal(odds.chanceFor(mod(4.17,20)),odds.chanceFor(mod(5.56,15)));
assert.equal(odds.chanceFor(mod(25,null)),null);
assert.equal(odds.details(mod(25,null)).rates.length,1);
assert.equal(odds.details(mod(75.88,80)).rates[2].percent,'75.88%');
assert.equal(odds.details(mod(1,100)).rates[0].oneIn,'100');
for(const name of ['Void Surplus','Uncommon Corpus Storage Container','Rare Orokin Storage Container (Level 0 - 50)','Narmer Cache','Entrati Netracell Coffer']){
  const row=mod(37.94,5);row[1]=name;
  const info=odds.details(row);
  assert.equal(info.unit,'rolls',name);
  assert.deepEqual(Array.from(info.rates,r=>r.percent),['1.897%'],name);
}
for(const name of ['Orm Gox','Elite Kosma Outrider','Corpus Ramsled','Taro Crewship (Level 0 - 50)']){
  const row=mod(51.52,15);row[1]=name;
  assert.deepEqual(Array.from(odds.details(row).rates,r=>r.percent),['7.728%','15.456%'],name);
}
assert.equal(odds.details(Object.assign(mod(1,100),{pending:true})),null);
// Compare every current published hundredth-percent pair with an independent
// integer calculation. Keep higher-precision sources intact when DE adds them.
for(const row of data.rows){
  const item=row[4],table=row[6]??100;
  const a=Math.round(item*100),b=Math.round(table*100);
  const shown=odds.displayPercent(row);
  if(item===a/100&&table===b/100)assert.equal(Number(shown.slice(0,-1)),a*b/1000000);
  const info=odds.details(row);
  assert.equal(info.rates[0].percent,shown);
  if(info.boosted)assert.equal(row[7],'Mod');
}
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
