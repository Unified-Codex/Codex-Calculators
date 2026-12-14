// A real transfer page has a fresh JS realm on reload and two distinct stores.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createContext, runInContext} from 'node:vm';
import {keys} from '../accounts/preferences.mjs';

const source = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const scripts = ['data/riven-stats-and-weapons.js','data/weekly.js','js/move-store.js'].map(source);
const monday = Date.UTC(2026,11,14), friday = Date.UTC(2026,11,11), week = 604800000;
const weekly='codex-calcs-weekly-tracker-v1', honors='codex-teshin-weekly-purchase-v1';
const player='codex-invigorations-v1', journal='codex-guest-move-v1', theme='rc-pal';
const riven='riven-calculator-saved-setups-v1', arb='codex-arbitrations-v1';
const fissure='codex-fissure-favorites-v1', bounty='codex-bounties-v1';
const encode=JSON.stringify, plain=x=>JSON.parse(encode(x));
const pack=prefs=>encode({format:'codex-guest',version:1,savedAt:monday,prefs});
const code=err=>({code:err});
const tracker=(counts,w=monday,f=friday)=>encode({week:String(w),friday:String(f),counts});
const purchase=start=>encode({start,bought:true});

class Storage {
  constructor(entries={}) { this.values=new Map(Object.entries(entries)); }
  getItem(k) { return this.values.get(k)??null; }
  setItem(k,v) { this.before?.(k,v); this.values.set(k,v); }
  removeItem(k) { this.values.delete(k); }
  snapshot() { return Object.fromEntries(this.values); }
}
function tab(localStorage=new Storage(),sessionStorage=new Storage(),flags={}) {
  const clock={now:monday+3600000};
  const locks=[];
  const win=createContext({
    crypto, TextEncoder, localStorage, sessionStorage,
    Date:class extends Date { static now() {return clock.now;} },
    navigator:{locks:{request(k,fn){locks.push(k);return fn();}}}
  });
  win.window=win;
  win.top=flags.embedded?{}:win;
  win.codexMemory=flags.account;
  for(const script of scripts)runInContext(script,win);
  return {store:win.codexMoveStore,local:localStorage,session:sessionStorage,clock,locks,
    reload:()=>tab(localStorage,sessionStorage).store};
}
const rivenList=[
  {name:'R8',w:0,c:1,d:1,sel:[11,8,30],weaponName:'Braton',weaponCategory:'Rifle',bow:false,savedAt:monday},
  {name:'R0',rank:0,w:4,c:3,d:1,sel:[-1,-1,-1,-1]},
  {name:'R4',rank:4,w:1,c:0,sel:[8,10]}
];
const fixtures={
  [theme]:'lotus','rc-pal-manual':'1','riven-language-preference':'ar',
  'codex-timezone-preference-v1':'America/New_York','codex-tools-default-page-v1':'weekly',
  'codex-dashboard-intro-v1':'seen','codex-hidden-tools-v1':'["coin"]',
  'codex-tool-order-v2':encode(Object.keys(JSON.parse(source('tools.json')))),
  'codex-dashboard-v1':encode({order:['incursions','arb'],closed:['hunt'],hidden:['baro'],
    selection:{arb:'fav',fissures:'3',bounties:'z'}}),
  [weekly]:tracker({conclave:1,eta:1,eda:1,netracells:1,teshin_relic:25}),
  'codex-calcs-weekly-hidden-v1':'["clan"]',[honors]:purchase(monday),
  'codex-circuit-mode-v1':'steel','codex-circuit-wishlist-v1':encode({normal:['Ash'],steel:['Braton']}),
  [riven]:encode(rivenList),
  'codex-calcs-relic-settings-v1':encode({rarity:'rare',refine:'radiant',squad:4,runs:999}),
  'codex-loadout-settings-v1':encode({excluded:['primary|latron'],genesis:['primary|braton'],modifiers:['no-shards'],
    only:'none',locks:['primary'],rolls:{primary:{id:'Braton',name:'Braton'},melee:null},archgun:true,companion:false}),
  [arb]:encode({favorites:['SolNode87'],hidden:['SettlementNode11'],plan:[monday/1000+'-SolNode87'],
    grades:{SolNode87:'A'},tones:[['SolNode87','sonar']],sound:'void',quiet:false,from:'22:00',until:'06:00',
    q:'< 2',compare:'Asia/Tokyo',days:'7'}),
  [arb+'-configs']:encode({active:'c:Favorites',entries:[['c:Favorites',['1:S','2:?']]]}),
  [arb+'-palette']:encode({mode:'grade',colors:{S:'#eab84f'}}),
  [bounty]:encode([{board:'z',mission:'type:Exterminate',tier:'5',task:'',search:'',path:''},{board:'e'}]),
  [bounty+'-hidden']:'["v"]',[bounty+'-audio']:encode({sound:'void',volume:55}),
  [fissure]:encode({sound:'custom',volume:'62',nodes:[{mode:1,node:'Hydron (Sedna)',missionType:'Defense'}]}),
  'codex-account-tip-v1':'seen','riven-calculator-share-prompt-seen-v1':'allow-repeat',
  [player]:encode({name:'Test Tenno',week:monday-week,mode:'current',slots:['Ash','Excalibur','Ivara']})
};

test('guest allowlist tracks every cloud key and opt-in device fields, with no session or cache access',async()=>{
  const excluded=['codex-account-enabled-v1','codex-mission-push-v1','codex-live-data-v1',
    'codex-fissure-heard-v1','codex-portau-seat','other-app','oauth'];
  const source=new Storage({...fixtures,...Object.fromEntries(excluded.map(k=>[k,'exclude']))});
  const original=source.snapshot(),read=source.getItem.bind(source);
  source.getItem=k=>{assert(!excluded.includes(k));return read(k);};
  const from=tab(source).store;
  const normal=JSON.parse(from.exportFile()).prefs;
  assert.deepEqual(Object.keys(normal).sort(),[...keys,'codex-account-tip-v1','riven-calculator-share-prompt-seen-v1'].sort());
  assert(!Object.hasOwn(normal,player));
  assert.equal(from.exportFile('yes'),from.exportFile(false));
  const file=from.exportFile(true);
  assert.deepEqual(JSON.parse(file).prefs,fixtures);
  const {store,local,reload,locks}=tab();
  const plan=store.preview(file);
  assert(plan.rows.every(row=>row.status==='new'));
  assert.equal(plan.rows.find(row=>row.key===fissure).note,'audio');
  assert.equal(plan.rows.find(row=>row.key===riven).incomingCount,rivenList.length);
  assert.equal(plan.rows.find(row=>row.key===weekly).incomingCount,5);
  assert.equal(plan.rows.find(row=>row.key===arb).incomingCount,2);
  assert.equal(plan.rows.find(row=>row.key===theme).incomingValue,'lotus');
  assert(!encode(plan).includes('Test Tenno'));
  assert(!encode(plan).includes('Braton'));
  assert.deepEqual(local.snapshot(),{});
  assert.equal((await store.apply(plan,{[player]:'replace'})).changed,27);
  assert.deepEqual(locks,[journal,...Object.keys(fixtures).sort()]);
  assert.deepEqual(source.snapshot(),original);
  assert.equal(tab(local).store.verify(),null);
  const result=reload().verify();
  assert.equal(result.restored.length,27);
  assert.equal(reload().verify(),null);
  assert.deepEqual(JSON.parse(reload().exportFile(true)).prefs,fixtures);
  const copy=local.snapshot();
  assert.equal((await store.apply(store.preview(file))).changed,0);
  assert.deepEqual(local.snapshot(),copy);
  assert.throws(()=>store.backupFile(),code('EMPTY'));
  reload().restore();
  assert.deepEqual(local.snapshot(),{});
  assert.throws(()=>store.exportFile(),code('EMPTY'));
  assert.equal(tab(undefined,undefined,{embedded:true}).store,undefined);
  assert.equal(tab(undefined,undefined,{account:true}).store,undefined);
});

test('malformed, out-of-range, oversized or unrecognized fields cannot ride along with valid preferences',()=>{
  const {store,local}=tab();
  const invalid=[
    '{', '{}', encode({version:2,format:'codex-guest',savedAt:monday,prefs:fixtures}),
    pack({}),pack({[theme]:'red',session:'bad'}),pack({[theme]:42}),pack({[theme]:'dark'}),
    pack({[riven]:encode([{...rivenList[0],rank:9}])}),
    pack({[riven]:encode([{...rivenList[0],sel:[8,8,30]}])}),
    pack({[riven]:encode([{...rivenList[0],sel:[8,10,23]}])}),
    pack({[riven]:encode([{...rivenList[0],weaponName:'invalid'}])}),
    pack({[riven]:encode([{...rivenList[0],name:'<script>'}])}),
    pack({[weekly]:tracker({eta:1,eda:1,netracells:2})}),pack({[weekly]:tracker({clem:2})}),
    pack({[weekly]:tracker({bogus:1})}),pack({[weekly]:tracker({clem:1},monday+1)}),
    pack({[honors]:purchase(friday)}),pack({[arb]:'{"grades":{"__proto__":"S"}}'}),
    pack({[arb]:'{"favorites":["token"]}'}),pack({[arb]:'{"session":"test"}'}),
    pack({[arb+'-configs']:'{"entries":[["c:Test",["bad"]]]}'}),
    pack({[fissure]:'{"nodes":[{"node":"A","mode":-1}]}'}),
    pack({[fissure]:'{"nodes":[],"clip":{"data":"test"}}'}),pack({[bounty]:'[{"board":"e","cookie":"test"}]'}),
    pack({[bounty+'-audio']:'{"sound":"void","volume":101}'}),pack({[player]:'{"name":"No consent"}'}),
    pack({'codex-timezone-preference-v1':'No/Zone'}),pack({'codex-calcs-relic-settings-v1':'{"squad":5}'}),
    pack({'codex-loadout-settings-v1':'{"rolls":{"constructor":{"name":"test"}}}'}),
    pack({'codex-hidden-tools-v1':'["coin","coin"]'}),pack({'codex-tools-default-page-v1':'https://example.com/'}),
    pack({[theme]:'red'})+' '.repeat(store.maxBytes)
  ];
  for(const [i,file] of invalid.entries())assert.throws(()=>store.preview(file),code('INVALID'),'input '+i);
  assert.deepEqual(local.snapshot(),{});
  local.setItem(riven,'{');
  assert.throws(()=>store.exportFile(),code('DAMAGED'));
  assert.throws(()=>store.preview(pack({[riven]:fixtures[riven]})),code('DAMAGED'));
  assert.equal(local.getItem(riven),'{');
});

test('Riven acceptance stays aligned with the calculator for every category, layout, stat, sign and named item',()=>{
  const ctx=createContext({window:{},rivenUi:s=>s,rivenLang:()=> 'en'});
  const run=s=>runInContext(s,ctx);
  for(const file of ['data/riven-stats-and-weapons.js','tools/riven/stats.js','i18n/equipment.js',
    'tools/riven.js','tools/riven/saved.js'])run(source(file));
  run(source('tools/riven/options.js').split('const tipEl')[0]);
  const {W,C,S,WP,validateSnapshot}=run('({W,C,S,WP,validateSnapshot})');
  const {store}=tab();
  const compare=item=>{
    const snapshot={...item,name:'Example'};
    const preview=()=>store.preview(pack({[riven]:encode([snapshot])}));
    if(validateSnapshot(snapshot))assert.doesNotThrow(preview,encode(item));
    else assert.throws(preview,code('INVALID'),encode(item));
  };
  for(const [weaponName,w,,bow] of WP)compare({weaponName,w,bow:!!bow,c:3,sel:[-1,-1,-1,-1]});
  for(const w of W.keys())for(const c of C.keys())for(const id of S.keys()){
    compare({w,c,sel:[id]});
    if(C[c].n)compare({w,c,sel:[...Array(C[c].p).fill(-1),id]});
  }
  compare({w:0,c:0,sel:[33,34]});
  compare({w:0,c:0,sel:[18],weaponName:'Verglas'});
});

test('first visit pending state survives, while including a player name requires consent on each side',async()=>{
  const tip='riven-calculator-share-prompt-seen-v1';
  const {store:from}=tab(new Storage({[tip]:'pending',[player]:fixtures[player]}));
  const {store,local}=tab();
  assert.deepEqual(JSON.parse(from.exportFile()).prefs,{[tip]:'pending'});
  const plan=store.preview(from.exportFile(true));
  await assert.rejects(store.apply(plan),code('CONFLICT'));
  assert.deepEqual(local.snapshot(),{});
  assert.equal((await store.apply(plan,{[player]:'keep'})).changed,1);
  assert.equal(local.getItem(tip),'pending');
  assert.equal(local.getItem(player),null);
});

test('player comparisons round-trip in plain text while markup is rejected',async()=>{
  const prefs={
    [riven]:encode([{...rivenList[0],name:'Crit>Damage'}]),
    [arb]:encode({q:'S>A'}),
    [arb+'-configs']:encode({active:'c:S>A',entries:[['c:S>A',['1:S']]]}),
    [bounty]:encode([{board:'z',search:'Angels>2'}])
  };
  const from=tab(new Storage(prefs)).store;
  const {store,reload}=tab();
  const plan=store.preview(from.exportFile());
  assert(!encode(plan).includes('Crit>Damage'));
  await store.apply(plan);
  assert.deepEqual(JSON.parse(reload().exportFile()).prefs,prefs);
  for(const [k,raw] of Object.entries(prefs)){
    const bad=raw.replace(/Crit>Damage|S>A|Angels>2/g,'<b>Bad</b>');
    assert.throws(()=>store.preview(pack({[k]:bad})),code('INVALID'));
  }
});

test('a partial export requires explicit consent to each damaged category and leaves local originals intact',()=>{
  const original={[theme]:'red',[riven]:'{',[arb]:'{"q":"<broken>"}',[player]:fixtures[player]};
  const {store,local}=tab(new Storage(original));
  let omit;
  assert.throws(()=>store.exportFile(),error=>{
    assert.equal(error.code,'DAMAGED');
    omit=error.skipped;
    assert.deepEqual(plain(omit),['Saved Rivens','Arbitration favorites and plans']);
    assert(!encode(error).includes('broken'));
    return true;
  });
  assert.throws(()=>store.exportFile(false,omit.slice(0,1)),code('STALE'));
  const partial=store.exportFile(false,omit);
  assert.deepEqual(JSON.parse(partial).prefs,{[theme]:'red'});
  assert.equal(tab().store.preview(partial).rows.length,1);
  assert.deepEqual(local.snapshot(),original);
  local.setItem(riven,fixtures[riven]);
  assert.throws(()=>store.exportFile(false,omit),code('STALE'));
});

test('handle Monday, Friday, Honors and rollover during review independently',async()=>{
  const before=tracker({conclave:1,clem:1});
  const {store,local,clock}=tab(new Storage({[weekly]:before,[honors]:purchase(monday)}));
  const preview=value=>store.preview(pack({[weekly]:value,[honors]:purchase(monday-week)}));
  const old=preview(tracker({clem:1,conclave:1},monday-week,friday-week));
  assert(old.rows.every(x=>x.status==='expired'));
  assert.equal((await store.apply(old)).changed,0);
  const previousMonday=preview(tracker({netracells:3,conclave:0},monday-week));
  assert.equal(previousMonday.rows[0].note,'monday');
  await store.apply(previousMonday,{[weekly]:'replace'});
  assert.deepEqual(JSON.parse(local.getItem(weekly)).counts,{clem:1,conclave:0});
  assert.equal(local.getItem(honors),purchase(monday));
  store.restore();
  const previousFriday=preview(tracker({netracells:3,conclave:0},monday,friday-week));
  assert.equal(previousFriday.rows[0].note,'friday');
  await store.apply(previousFriday,{[weekly]:'replace'});
  assert.deepEqual(JSON.parse(local.getItem(weekly)).counts,{netracells:3,conclave:1});
  store.restore();
  const pending=preview(tracker({conclave:0,eda:1}));
  clock.now=friday+week;
  await assert.rejects(store.apply(pending,{[weekly]:'replace'}),code('STALE'));
  assert.equal(local.getItem(weekly),before);
});

test('every conflict requires a choice and neither stale previews nor undo can overwrite later edits',async()=>{
  const base={[theme]:'gold',[arb]:fixtures[arb]};
  const {store,local,reload}=tab(new Storage(base));
  const preview=()=>store.preview(pack({[theme]:'red',[arb]:'{}',[riven]:fixtures[riven]}));
  const plan=preview();
  assert.equal(plan.rows.filter(x=>x.status==='conflict').length,2);
  assert.equal(plan.rows.find(row=>row.key===arb).hereCount,2);
  assert.equal(plan.rows.find(row=>row.key===arb).incomingCount,0);
  assert.equal(plan.rows.find(row=>row.key===theme).hereValue,'gold');
  await assert.rejects(store.apply(plan,{[theme]:'replace'}),code('CONFLICT'));
  await assert.rejects(store.apply(plain(plan)),code('INVALID'));
  assert.deepEqual(local.snapshot(),base);
  const choices={[theme]:'replace',[arb]:'keep'};
  const late=preview();
  local.setItem(theme,'wally');
  await assert.rejects(store.apply(late,choices),code('STALE'));
  assert.equal(local.getItem(theme),'wally');
  assert.equal((await store.apply(preview(),choices)).changed,2);
  assert.equal(local.getItem(arb),fixtures[arb]);
  assert.deepEqual(JSON.parse(store.backupFile()).prefs,{[theme]:'wally'});
  local.setItem(theme,'gold');
  assert.throws(()=>reload().verify(),code('VERIFY'));
  assert.throws(()=>store.restore(),code('STALE'));
  assert.equal(local.getItem(theme),'gold');
  assert.equal(local.getItem(riven),fixtures[riven]);
  assert(store.backup());
});

test('quota errors before, during and after a write recover the original guest copy and earlier backup',async()=>{
  for(const failAt of [1,2,3,4,5]){
    const {store,local,reload}=tab(new Storage({[theme]:'gold'}));
    await store.apply(store.preview(pack({[theme]:'red'})),{[theme]:'replace'});
    reload().verify();
    const before=local.snapshot();
    let writes=0;
    local.before=()=>{if(++writes===failAt)throw Error('Simulated quota');};
    const plan=store.preview(pack({[theme]:'corpus',[arb]:fixtures[arb],[riven]:fixtures[riven]}));
    await assert.rejects(store.apply(plan,{[theme]:'replace'}),code('STORAGE'));
    assert.deepEqual(local.snapshot(),before);
    assert.equal(reload().verify(),null);
    reload().restore();
    assert.deepEqual(local.snapshot(),{[theme]:'gold'});
  }
  const {store,session,local}=tab();
  session.before=()=>{throw Error('Unavailable');};
  const plan=store.preview(pack({[theme]:'red'}));
  await assert.rejects(store.apply(plan),code('STORAGE'));
  assert.deepEqual(local.snapshot(),{});
  session.before=null;
  assert.equal((await store.apply(plan)).changed,1);
  assert.equal(local.getItem(theme),'red');
});

test('interrupted import and interrupted undo are recoverable, forged journal cannot target unrelated keys',async()=>{
  const {store,local,reload}=tab(new Storage({[theme]:'gold','other':'safe'}));
  const base=local.snapshot();
  await store.apply(store.preview(pack({[theme]:'red',[arb]:fixtures[arb]})),{[theme]:'replace'});
  const record=JSON.parse(local.getItem(journal));
  local.removeItem(arb);
  for(const phase of ['writing','restoring']){
    local.setItem(theme,'red');
    local.setItem(journal,encode({...record,phase}));
    assert(reload().recover());
    assert.deepEqual(local.snapshot(),base);
    assert(!reload().recover());
    assert.equal(reload().verify(),null);
  }
  local.setItem(journal,encode({...record,phase:'writing',before:{other:null},after:{other:'safe'}}));
  assert.throws(()=>reload().recover(),code('DAMAGED'));
  assert.equal(local.getItem('other'),'safe');
});

test('edits made after a crash survive recovery and a fresh transfer can proceed',async()=>{
  const {store,local,reload}=tab(new Storage({[theme]:'gold'}));
  await store.apply(store.preview(pack({[theme]:'red',[arb]:fixtures[arb]})),{[theme]:'replace'});
  const record=JSON.parse(local.getItem(journal));
  local.setItem(journal,encode({...record,phase:'writing'}));
  local.setItem(theme,'lotus');
  assert.throws(()=>reload().recover(),code('STALE'));
  assert.equal(local.getItem(theme),'lotus');
  assert.equal(local.getItem(arb),null);
  const next=reload();
  assert(!next.recover());
  assert.equal(next.verify(),null);
  assert.deepEqual(JSON.parse(next.backupFile()).prefs,{[theme]:'gold'});
  assert.throws(()=>next.restore(),code('STALE'));
  await next.apply(next.preview(pack({[theme]:'red',[arb]:fixtures[arb]})),{[theme]:'keep'});
  assert.equal(local.getItem(theme),'lotus');
  assert.equal(local.getItem(arb),fixtures[arb]);
  assert.deepEqual(plain(reload().verify()),{restored:['Arbitration favorites and plans']});
});
