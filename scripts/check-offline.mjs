import fs from 'node:fs';
import vm from 'node:vm';
import {createHash,webcrypto} from 'node:crypto';
import assert from 'node:assert/strict';
import {packDrops} from './catalog.mjs';
import {parseTotal,snapshot} from './visit-snapshot.mjs';
import {shell} from './shell.mjs';
const read=p=>fs.readFileSync(p,'utf8');

// Foreground files take priority on a first install in either mode. A
// stalled tool or account service must not prevent public offline readiness.
for(const mode of ['ready','stalled','existing','guest','guest-stalled','guest-ready','dev']){
  const window=Object.assign(new EventTarget(),{isSecureContext:true});
  window.codexLaunchReady=mode==='guest-ready';
  const document=Object.assign(new EventTarget(),{documentElement:{hasAttribute:()=>mode==='dev'},
    getElementById:()=>({}),querySelector:()=>null});
  let installs=0;
  const serviceWorker=Object.assign(new EventTarget(),{
    getRegistration:async()=>mode==='existing'?new EventTarget():undefined,
    register:async()=>{installs++;return new EventTarget()}
  });
  const timers=new Map();
  vm.runInNewContext(read('js/updates.js'),{window,parent:window,document,navigator:{serviceWorker,onLine:false},
    setInterval(){},setTimeout(fn,ms){timers.set(fn,ms);return fn},clearTimeout:fn=>timers.delete(fn)});
  const done=window.codexOffline(mode.startsWith('guest')?undefined:async()=>true);
  await new Promise(resolve=>setImmediate(resolve));
  if(['ready','stalled','guest','guest-stalled'].includes(mode)){
    assert.equal(installs,0,mode);
    assert.deepEqual([...timers.values()],[3000]);
    if(mode==='ready'||mode==='guest')window.dispatchEvent(new Event('codex-launch-ready'));
    else timers.keys().next().value();
  }else assert.equal(timers.size,0,mode);
  await done;
  window.dispatchEvent(new Event('codex-launch-ready'));
  assert.equal(installs,mode==='dev'?0:1,mode);
  assert.equal(timers.size,0,mode);
}

// A reload rechecks just the public version while the cached app is usable.
// An offered update must still wait for permission to leave the current tab.
for(const type of ['navigate','reload']){
  const notice={},message={},now={},url=new URL('https://example.test/?tool=coin');
  const window=Object.assign(new EventTarget(),{isSecureContext:true,codexLaunchReady:true,
    performance:{getEntriesByType:()=>[{type}]}});
  const document=Object.assign(new EventTarget(),{documentElement:{lang:'en',hasAttribute:()=>false},
    getElementById:id=>({pwaUpdateNotice:notice,pwaUpdateMessage:message,pwaUpdateNow:now})[id]||{},
    querySelector:()=>({content:'7.0'})});
  let updates=0,asked=0;
  const reg=Object.assign(new EventTarget(),{update:async()=>{updates++}});
  const serviceWorker=Object.assign(new EventTarget(),{getRegistration:async()=>reg,register:async()=>reg});
  const check=Promise.withResolvers();
  vm.runInNewContext(read('js/updates.js'),{window,parent:window,document,navigator:{serviceWorker,onLine:true},
    URL,location:url,AbortSignal,setInterval(){},fetch:(input,options)=>{
      asked++;
      assert.equal(input.pathname,'/version.js');
      assert.deepEqual([...input.searchParams.keys()],['_release_check']);
      assert.equal(options.cache,type==='reload'?'no-cache':'default');
      assert.equal(options.credentials,'omit');
      assert.equal(options.redirect,'error');
      return check.promise;
    }});
  await window.codexOffline(async()=>false);
  assert.equal(asked,1);
  assert.equal(updates,0);
  assert(notice.hidden);
  check.resolve(new Response('self.CODEX_VERSION="7.1"'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(updates,1);
  assert(!notice.hidden);
  assert.match(message.textContent,/7\.1/);
  await now.onclick();
  assert.match(message.textContent,/Finish syncing/);
}

// No account traffic on guest, offline or blocked-storage paths. A preload
// only names public, release-versioned assets and never contains input data.
function accountHints(query='',remembered='1',onLine=true,frame=false,opening){
  const window=Object.assign(new EventTarget(),{isSecureContext:true});
  const url=new URL(query,'https://example.test/'),links=[];
  const document={querySelector:key=>({content:key.includes('accounts')?'https://accounts.invalid':'10.5.1',dataset:{shell:opening?.shell}}),createElement:()=>({}),
    head:{append:link=>links.push(link.href)}};
  const localStorage={getItem(key){
    assert.equal(key,'codex-account-enabled-v1');
    if(remembered==='denied')throw Error('Storage unavailable');
    return remembered;
  }};
  const navigator={onLine};
  class BroadcastChannel{
    constructor(name){assert.equal(name,'codex-accounts');if(opening)opening.channel=this}
    close(){this.closed=true}
  }
  function fetch(endpoint,opts){
    assert(opening&&!opening.request,'Unexpected or duplicate early session request');
    assert.equal(endpoint,'https://accounts.invalid/api/load');
    assert.equal(opts.method,'POST');
    assert.equal(opts.credentials,'include');
    assert.equal(opts.cache??'default','default','Keep only the separate preflight permission reusable');
    assert.equal(opts.headers['Cache-Control'],'no-store, no-cache');
    assert.equal(opts.redirect,'error');
    assert.equal(opts.headers['X-Codex'],'1');
    assert.equal(opts.headers['Content-Type'],'application/json');
    opening.request=opts;
    return Promise.resolve(new Response('{}',{headers:{'Cache-Control':opening.policy??'private, no-store'}}));
  }
  class MessageChannel{
    constructor(){
      assert(frame&&opening?.shell&&!opening.port);
      opening.port=this.port1={close(){opening.closed=true}};
      opening.transfer=this.port2={};
    }
  }
  const parent=frame?{postMessage(data,origin,ports){
    assert.equal(origin,url.origin);assert.equal(ports.length,1);assert.equal(ports[0],opening.transfer);
    assert.deepEqual({...data},{preload:url.hash.slice(1),version:'10.5.1'});
  }}:window;
  vm.runInNewContext(read('js/account-hints.js'),{window,parent,location:url,URL,URLSearchParams,
    navigator,localStorage,document,fetch,BroadcastChannel,MessageChannel,crypto:webcrypto,AbortController,AbortSignal});
  if(opening)Object.assign(opening,{window,document,navigator,clear:()=>{remembered=null}});
  return links;
}
const calculatorFiles=['./css/bundle.css?v=10.5.1','./js/theme-preference.js?v=10.5.1',
  './js/registry.js?v=10.5.1','./js/calculatorRouteBoot.js?v=10.5.1','./js/generated-home.js?v=10.5.1'];
assert.deepEqual(accountHints('','0'),calculatorFiles);
assert.deepEqual(accountHints('','denied'),calculatorFiles);
assert.deepEqual(accountHints('','1',false),[]);
assert.deepEqual(accountHints('?guest=1&account=1'),calculatorFiles);
assert.deepEqual(accountHints('?guest=1&tool=weekly','1',false),[]);
assert.deepEqual(accountHints('?guest=1&tool=unknown','1'),calculatorFiles);
assert.deepEqual(accountHints('#setup=shared'),[]);
for(const query of ['?account=1&move=1','?error=signin','#finish=proof','#unrelated'])accountHints(query);
accountHints('?account=1','0');
for(const change of ['login','logout','offline','cleared','guest','pagehide','unchanged']){
  const trial={};
  assert.deepEqual(accountHints('?tool=home','1',true,false,trial),
    ['./js/generated-profile.js?v=10.5.1','./css/generated-profile.css?v=10.5.1']);
  const {window,request,channel}=trial;
  assert.equal(window.codexOpening.take(),undefined,'Only the profile controller may take the response');
  trial.document.currentScript={getAttribute:()=>'./js/generated-profile.js?v=10.5.1'};
  if(change==='offline')trial.navigator.onLine=false;
  if(change==='cleared')trial.clear();
  if(['login','logout'].includes(change))channel.onmessage({data:change});
  if(change==='guest')window.codexOpening.cancel();
  if(change==='pagehide')window.dispatchEvent(new Event('pagehide'));
  const result=window.codexOpening?.take();
  assert(!window.codexOpening);
  if(change==='unchanged'){
    assert.equal(request.signal.aborted,false);
    assert.equal(result.channel,channel);
    assert.deepEqual(JSON.parse(request.body),{challenge:result.challenge});
    assert.equal((await result.response).status,200);
  }else{
    assert.equal(result,undefined,change);
    assert(request.signal.aborted&&channel.closed,change);
  }
}
for(const policy of ['public, max-age=600','private','no-store-copy','private, NO-STORE']){
  const trial={policy};
  accountHints('?tool=home','1',true,false,trial);
  trial.document.currentScript={getAttribute:()=>'./js/generated-profile.js?v=10.5.1'};
  const response=await trial.window.codexOpening.take().response;
  assert.equal(response?.status??null,policy==='private, NO-STORE'?200:null,'Refuse storable account replies');
}
assert.deepEqual(accountHints('?_codex_frame=10.5.1#invalid','1',true,true),[]);
assert.deepEqual(accountHints('?_codex_frame=10.5.1#'+'a'.repeat(36),'1',true,true),['./js/generated-bridge.js?v=10.5.1']);
assert.deepEqual(accountHints('?_codex_frame=10.5.1&_codex_preload=1#'+'a'.repeat(36),'1',true,true),
  ['./js/generated-bridge.js?v=10.5.1',...calculatorFiles]);
for(const data of [true,false,1,'yes',{path:'js/generated-home.js'},null]){
  const shell='e'.repeat(24),trial={shell};
  const link='?_codex_frame=10.5.1&_codex_build='+shell+'#'+'b'.repeat(36);
  const files=accountHints(link,'1',true,true,trial);
  const bridge=['./js/generated-bridge.js?v=10.5.1'];
  assert.deepEqual(files,bridge);
  trial.port.onmessage({data});
  assert(trial.closed);
  assert.deepEqual(files,data===true?[...bridge,...calculatorFiles]:bridge);
  const stale={shell:'f'.repeat(24)};
  assert.deepEqual(accountHints(link,'1',true,true,stale),bridge);
  assert(!stale.port);
}

const alertScopes=Object.keys(globalThis.codexAlertTools);
const scope='https://example.test/Codex-Calculators/',home=scope+'index.html',url=scope+'data/drops.json';
const db=new Map([[home,new Response('known good')]]),listeners={};
const cache={put:async(k,v)=>db.set(k,v),match:async k=>db.get(k)?.clone()};
let network=()=>new Response('{"oops":1}',{headers:{'Content-Type':'application/json'}});
const hashBytes=body=>createHash('sha256').update(body).digest('hex').slice(0,24);
const sandbox=vm.createContext({
  crypto:webcrypto,
  self:{registration:{scope},CODEX_VERSION:'7.0',addEventListener:(s,f)=>listeners[s]=f},
  caches:{open:async()=>cache,keys:async()=>[],delete:async()=>true},importScripts(){},
  AbortController,URL,Response,Headers,Request,TextDecoder,setTimeout,clearTimeout,fetch:(...args)=>network(...args)
});
vm.runInContext(read('js/catalog-validation.js'),sandbox);
// Exercise the production builder's embedded allowlist. The worker needs no
// runtime registry import or additional network request to validate a route.
const workerSource=shell(read('templates/sw.js'),[],()=>Buffer.from('known good'));
assert(!workerSource.includes('/*ALERT_TOOLS*/'));
assert(!/importScripts\([^)]*alert-tools/.test(workerSource));
vm.runInContext(workerSource,sandbox);
assert.deepEqual(JSON.parse(vm.runInContext('JSON.stringify(ALERT_TOOLS)',sandbox)),alertScopes);
for(const name of ['visits','site-summary'])listeners.fetch({request:new Request(scope+'data/'+name+'.json'),respondWith(){assert.fail('Visit snapshots must bypass cache-first handling')}});
assert.equal(parseTotal('123,456'),123456);
assert.equal(parseTotal('123 456'),123456);
for(const value of ['12,34','-1','',0,1.5,null,'9007199254740992'])assert.throws(()=>parseTotal(value));
const savedVisits={count:321,time:1000};
assert.deepEqual(await snapshot(async url=>{
  if(url.endsWith('/TOTAL.json'))return {count:'invalid'};
  assert.equal(url,'https://unified-tools.com/data/visits.json');
  return savedVisits;
}),savedVisits);
assert.equal((await snapshot(async()=>({count:'12,345'}))).count,12345);
const navigate=(url,cache='default',destination='document')=>{
  let reply;
  listeners.fetch({request:{method:'GET',mode:'navigate',url,cache,destination},respondWith:x=>reply=x});
  return reply;
};
assert.equal(navigate(scope+'manifest.json'),undefined);
assert.equal(navigate(scope+'move.html'),undefined,'Retired guest transfer page must bypass the offline shell');
const markup=(version,extra='')=>'<html><meta name="riven-version" content="'+version+'"><main id="calculatorHome"></main>'+
  '<script src="./js/generated-home.js?v='+version+'"></script>'+extra+'</html>';
// A reward-only build changes the release fingerprint even though every
// other part of the shell is identical. Do not ignore actual markup changes.
const comparable=vm.runInContext('comparablePage',sandbox);
const tagged=(id,text='')=>markup('7.0',text).replace('content="7.0"','content="7.0" data-shell="'+id.repeat(24)+'"');
assert.equal(comparable(tagged('a')),comparable(tagged('b')));
assert.notEqual(comparable(tagged('a')),comparable(tagged('b','different')));
const html=body=>new Response(body,{headers:{'Content-Type':'text/html'}});
// A restarted worker sees the same durable cache but has no shared JS state.
// Use the production manifest generator and local bytes only.
{
  const index=markup('7.0'),script=scope+'tools/nightwave-acts.js?v=7.0';
  const rewards=scope+'data/bounty-rewards.js?v=7.0',marker=scope+'__revisions__';
  const paths=[script,rewards].map(url=>'./'+url.slice(scope.length));
  const bytes=name=>name==='index.html'?index:name==='data/bounty-rewards.js'?'rewards':'acts';
  const code=shell(read('templates/sw.js'),paths,bytes);
  let blocked='',offline=false,wrong=false,clock=Date.now(),digests=0;
  const entries=new Map(),requests=[];
  const storage={
    keys:async()=>[],
    async open(){
      if(blocked==='open')throw Error('Cache unavailable');
      return {
        keys:async()=>[...entries.keys()].map(url=>new Request(url)),
        async match(url){
          if(blocked==='read')throw Error('Cannot read');
          return entries.get(url)?.clone();
        },
        async put(url,response){
          if(blocked==='write')throw Error('Full');
          entries.set(url,response);
        }
      };
    }
  };
  function restart(){
    const worker=vm.createContext({
      self:{registration:{scope},CODEX_VERSION:'7.0',addEventListener(){}},caches:storage,
      importScripts(){},URL,Request,Response,Headers,AbortController,setTimeout,clearTimeout,
      Date:class extends Date{static now(){return clock}},
      crypto:{subtle:{digest(...args){digests++;return webcrypto.subtle.digest(...args)}}},
      async fetch(input,init){
        const req=new Request(input,init);
        requests.push(req);
        if(offline)throw Error('Offline');
        if(req.url===home)return html(wrong?markup('7.1'):index);
        return new Response(wrong?'wrong':bytes(new URL(req.url).pathname.split('/').slice(-2).join('/')));
      }
    });
    vm.runInContext(code,worker);
    return command=>vm.runInContext(command,worker);
  }
  const run=restart(),visit="servePage({url:APP_INDEX+'?account=private',destination:'document'})";
  const frame="servePage({url:APP_INDEX+'?_codex_frame=7.0',destination:'iframe'})";
  const acts="serveShellAsset(new Request('"+script+"'))";
  for(blocked of ['open','read','write']){
    entries.clear();requests.length=0;
    for(const [command,body] of [[visit,index],[frame,index],[acts,'acts'],['serveRewards()','rewards']])
      assert.equal(await (await run(command)).text(),body,blocked+' '+command);
    assert(requests.length>=3);
    for(const req of requests){
      assert([home,script,rewards].includes(req.url),'Only the canonical public URLs can be fetched');
      assert.equal(req.credentials,'omit');assert.equal(req.redirect,'error');
      assert.equal(req.referrerPolicy,'no-referrer');
    }
    entries.clear();wrong=true;
    assert.equal((await run(frame)).status,503,'The frame must stay on its requested release');
    assert.equal((await run(acts)).type,'error');
    assert.equal((await run('serveRewards()')).type,'error');
    wrong=false;offline=true;
    assert.equal((await run(visit)).status,503);
    assert.equal((await run(acts)).type,'error');
    assert.equal((await run('serveRewards()')).type,'error');
    offline=false;
  }
  blocked='';requests.length=0;
  await run('repairShell()');
  assert.equal(entries.size,4);
  assert.equal(requests.length,3);
  digests=0;requests.length=0;
  await run('repairShell()');await restart()('repairShell()');
  assert.equal(digests,0,'Recent audit survives a worker restart');
  assert.equal(requests.length,0);
  entries.set(script,new Response('corrupt'));
  assert.equal(await (await restart()(acts)).text(),'acts','Per-read verification is never throttled');
  assert.deepEqual(requests.map(r=>r.url),[script]);
  entries.delete(script);blocked='write';
  await restart()('repairShell()');
  assert(!entries.has(script));
  blocked='';await restart()('repairShell()');
  assert(entries.has(script),'An evicted file forces a new audit even inside six hours');
  for(const change of ['six hours','clock rollback','wrong build','broken revisions','missing marker']){
    if(change==='six hours')clock+=6*3600000;
    if(change==='clock rollback')clock--;
    if(change==='wrong build')entries.get(marker).headers.set('X-Codex-Audit-Build','old');
    if(change==='broken revisions')entries.set(marker,new Response('{}',{headers:entries.get(marker).headers}));
    if(change==='missing marker')entries.delete(marker);
    digests=0;requests.length=0;
    await restart()('repairShell()');
    assert(digests>=3&&requests.length===0,change+' requires a full local audit');
    digests=0;
    await restart()('repairShell()');
    assert.equal(digests,0,change+' repaired marker');
  }
}
assert.equal(await (await navigate(home)).text(),'known good');
for(const body of ['<html>Maintenance</html>',markup('7.0').slice(0,-9)]){
  network=()=>html(body);
  assert.equal(await (await navigate(scope+'?tool=weekly','reload')).text(),'known good');
}
let checks=0;
network=()=>{checks++;return html(markup('9.0','published update'))};
for(let tab=0;tab<2;tab++)assert.equal(await (await navigate(home)).text(),'known good');
assert.equal(await (await navigate(scope+'?account=1')).text(),'known good');
assert.equal(await (await navigate(scope+'?tool=weekly','default','iframe')).text(),'known good');
assert.equal(checks,0,'repeat visits, sign-in and sandbox must not wait on the network');
assert.equal(await (await navigate(scope+'?tool=weekly&_codex_update=7.0','reload')).text(),'known good');
assert.equal(checks,0,'accepting an installed version must not hit the network');
// Updates not downloaded yet are discovered by the document after it opens.
assert.equal(await (await navigate(scope+'?guest=1&tool=weekly')).text(),'known good');
assert.equal(await (await navigate(scope+'?account=1')).text(),'known good');
assert.equal(await (await navigate(scope+'?tool=weekly','default','iframe')).text(),'known good');
assert.equal(checks,0);
assert.equal(await (await navigate(scope+'?account=1&_codex_update=9.0','reload')).text(),markup('9.0','published update'));
assert.equal(checks,1,'an accepted release absent from cache still checks Pages');
assert.equal(await db.get(home).clone().text(),'known good');
assert.equal(await (await navigate(scope+'?tool=weekly','no-cache')).text(),'known good');
assert.equal(checks,1,'Ordinary reloads must not wait on the HTML server');
assert.equal(await (await navigate(scope+'?tool=weekly','reload')).text(),markup('9.0','published update'));
assert.equal(checks,2,'Forced reloads still check the published HTML');
assert.equal(await (await navigate(scope+'?guest=1&_codex_update=9.0','no-cache')).text(),markup('9.0','published update'));
assert.equal(checks,3,'Accepting an update takes precedence over the regular reload path');
network=()=>{throw Error('offline')};
assert.equal(await (await navigate(scope)).text(),'known good');
const pushed=[];let badged=0,cleared=0;
const windows=[],opened=[],receipts=[];
sandbox.self.clients={matchAll:async()=>windows,openWindow:async url=>opened.push(url)};
sandbox.self.navigator={setAppBadge:async()=>badged++,clearAppBadge:async()=>cleared++};
sandbox.self.registration.showNotification=async(title,options)=>pushed.push({title,...options});
async function emitPush(changes){
  let task;
  listeners.push({data:{json:()=>({tool:'arbitrations',guest:false,title:'Codex Calcs',body:'Mission',
    end:Date.now()+30000,tag:'codex-'+'x'.repeat(43),...changes})},waitUntil:p=>task=p});
  await task;
}
for(const tool of ['https://example.org/','future','__proto__'])await emitPush({tool});
await emitPush({tag:'invalid'});
await emitPush({tag:'push-test-'+'1'.repeat(65)});
await emitPush({end:NaN});
assert.equal(pushed.length,0);
const lateEnglish='An alert arrived late. Open the tracker to see what’s available now.';
for(const guest of [true,false])for(const tag of ['codex-'+'x'.repeat(43),'push-test-12345']){
  await emitPush({end:Date.now()-1,tool:'bounties',guest,tag});
  const notice=pushed.pop();
  assert.equal(notice.title,'Unified Tools');
  assert.equal(notice.body,lateEnglish);
  assert.equal(notice.data.tool,'bounties');
  assert.equal(notice.data.guest,guest);
  assert.equal(notice.silent,false);
  assert.equal(notice.icon,scope+'icon-192.png');
}
assert.equal(badged,0,'Late tests and missions must remain visible without marking unread');
for(const [title,shown] of [['Codex Calcs · Bounty','Unified Tools · Bounty'],['Unified Tools · Test','Unified Tools · Test'],['Custom title','Custom title']]){
  await emitPush({title,tag:'push-test-12345'});
  assert.equal(pushed.pop().title,shown);
}
await emitPush({end:Date.now()-1,lang:'ja',tool:'teshin'});
assert.equal(pushed.pop().body,'通知の到着が遅れました。現在利用できる内容はトラッカーで確認してください。');
for(const lang of ['__proto__',null,{},'unsupported']){
  await emitPush({end:Date.now()-1,lang});
  assert.equal(pushed.pop().body,lateEnglish);
}
const realDate=vm.runInContext('Date',sandbox);
sandbox.Date={now:()=>Date.now()+120000};
await emitPush({end:Date.now()+60000,tag:'push-test-12345'});
assert.equal(pushed.pop().body,lateEnglish,'A phone clock ahead of the server must not silently drop a valid test');
sandbox.Date=realDate;
for(const tool of alertScopes)for(const guest of [true,false]){
  await emitPush({tool,guest});
  const {data,icon,silent}=pushed.pop();
  assert.equal(silent,false);
  assert.equal(data.guest,guest);assert.equal(data.tool,tool);
  assert.equal(icon,scope+'icon-192.png');
  await emitPush({tag:'push-test-12345'});assert.equal(pushed.pop().title,'Unified Tools');
}
assert.equal(badged,alertScopes.length*2,'Only real missions badge the installed app');
const badge=sandbox.self.navigator.setAppBadge;
sandbox.self.navigator.setAppBadge=async()=>{throw Error('Badging unavailable')};
await emitPush({});
assert.equal(pushed.pop().body,'Mission','A badge failure must not prevent the notification');
sandbox.self.navigator.setAppBadge=badge;
// Receipts contain only the bounded text submitted to the OS and fixed routing
// fields. Nested frames, unrelated pages and explicit opposite modes get none.
const client=(id,path,frameType='top-level',visibilityState='visible')=>({
  id,url:path,frameType,visibilityState,postMessage:receipt=>receipts.push({id,receipt})
});
windows.push(
  {...client('closed',scope),postMessage(){throw Error('Closed window')}},
  client('guest',scope+'?guest=1&tool=bounties'),client('account',scope+'?account=1&tool=bounties'),
  client('neutral',scope+'?tool=bounties'),client('hidden',home,'top-level','hidden'),
  client('nested',scope+'?guest=1','nested'),client('other-page',scope+'privacy.html'),
  client('other-project','https://example.test/another-project/'),client('other-origin','https://other.test/Codex-Calculators/'),
  client('invalid-url','invalid')
);
const nativeShow=sandbox.self.registration.showNotification;
for(const guest of [true,false]){
  receipts.length=0;
  await emitPush({guest,tag:'push-test-12345',title:'\u0000'+'T'.repeat(120)+'\u202e',body:'\u0000'+'B'.repeat(260),privateValue:'not part of the protocol'});
  const shown=pushed.pop();
  assert.deepEqual(receipts.map(r=>r.id),[guest?'guest':'account','neutral','hidden']);
  for(const {receipt} of receipts){
    assert.deepEqual(Object.keys(receipt).sort(),['body','display','end','guest','late','receivedAt','tag','title','tool','type']);
    assert.equal(receipt.type,'CODEX_PUSH_RECEIPT');assert.equal(receipt.display,'submitted');
    assert.equal(receipt.title,shown.title);assert.equal(receipt.title.length,100);
    assert.equal(receipt.body,shown.body);assert.equal(receipt.body.length,240);
    assert.equal(receipt.guest,guest);assert.equal(receipt.late,false);
    assert(Number.isSafeInteger(receipt.receivedAt));assert.equal(receipt.tag,shown.tag);
    assert(!JSON.stringify(receipt).includes('not part of the protocol'));
  }
}
receipts.length=0;
await emitPush({end:Date.now()-1,tag:'push-test-12345'});
assert.equal(pushed.pop().body,lateEnglish);
assert(receipts.every(({receipt})=>receipt.late&&receipt.body===lateEnglish));
receipts.length=0;const badgeBeforeFailure=badged;
sandbox.self.registration.showNotification=async()=>{throw Error('Private OS failure detail')};
await assert.rejects(emitPush({tag:'push-test-12345'}),/Notification display failed/);
assert.equal(receipts.length,3);
assert(receipts.every(({receipt})=>receipt.display==='failed'));
assert(!JSON.stringify(receipts).includes('Private OS failure detail'));
assert.equal(badged,badgeBeforeFailure);
sandbox.self.registration.showNotification=nativeShow;
// Local receipt reporting must never suppress or fail a native notification.
const matching=sandbox.self.clients.matchAll;
sandbox.self.clients.matchAll=async()=>{throw Error('Clients unavailable')};
await emitPush({tag:'push-test-12345'});assert.equal(pushed.pop().body,'Mission');
sandbox.self.clients.matchAll=matching;windows.length=0;receipts.length=0;
console.log('Push received in both modes on all registered routes. Late alerts stay visible without unread badges. Malformed alerts rejected.');
// A notification can only route to a registered tracker. Reuse a matching
// window without navigating away from other tools with work in progress.
async function clickAlert(data){
  let task,closed=false;
  listeners.notificationclick({notification:{data,close(){closed=true}},waitUntil:p=>task=p});
  await task;return closed;
}
for(const tool of alertScopes)for(const guest of [true,false]){
  assert(await clickAlert({tool,guest}));
  assert.equal(opened.pop(),scope+'?'+(guest?'guest':'account')+'=1&tool='+tool);
}
let focuses=0;
windows.push({url:scope+'?guest=1&tool=bounties',focus:async()=>focuses++});
assert(await clickAlert({tool:'bounties',guest:true}));
assert.equal(focuses,1);assert.equal(cleared,alertScopes.length*2+1);
// The same URL without an explicit mode can be a guest tab or a signed-in
// shell. It cannot prove that a click would open the correct profile.
windows.push({url:scope+'?tool=bounties',focus:async()=>focuses++});
windows.push({url:scope+'?account=1&tool=bounties#setup=RV1',focus:async()=>focuses++});
assert(await clickAlert({tool:'bounties',guest:false}));
assert.equal(opened.pop(),scope+'?account=1&tool=bounties');
windows.push({url:scope+'?account=1&tool=bounties',focus:async()=>focuses++});
assert(await clickAlert({tool:'bounties',guest:false}));
assert.equal(focuses,2);
for(const tool of ['home','future','https://example.org/','__proto__'])assert(!await clickAlert({tool,guest:true}));
assert.equal(opened.length,0);
// The same compiled service worker owns two independent install scopes. A
// closed-app click must stay on the installation that received the message.
const installations=['https://unified-codex.github.io/Codex-Calculators/','https://unified-tools.com/'];
for(const base of installations){
  const handlers={},submitted=[],routes=[],tabs=[];
  const self={CODEX_VERSION:'10.0.0',addEventListener:(name,fn)=>handlers[name]=fn,
    registration:{scope:base,showNotification:async(title,options)=>submitted.push(options)},
    clients:{matchAll:async()=>tabs,openWindow:async url=>routes.push(url)}};
  vm.runInNewContext(workerSource,{self,URL,importScripts(){}});
  for(const guest of [true,false])for(const tool of alertScopes){
    let task;
    handlers.push({data:{json:()=>({guest,tool,body:'Mission',title:'Favorite',end:Date.now()+60000,
      tag:'codex-'+'a'.repeat(43),url:'https://untrusted.invalid/'})},waitUntil:p=>task=p});
    await task;
    const notice=submitted.pop();
    assert.equal(notice.icon,base+'icon-192.png');
    assert.deepEqual(Object.keys(notice.data).sort(),['guest','tool']);
    const path='?'+(guest?'guest':'account')+'=1&tool='+tool;
    const other=installations.find(site=>site!==base);
    tabs.push({url:other+path,focus:()=>routes.push('wrong installation')});
    handlers.notificationclick({notification:{data:notice.data,close(){}},waitUntil:p=>task=p});
    await task;tabs.length=0;
    assert.deepEqual(routes.splice(0),[base+path]);
  }
}
console.log('Closed-app routes and icons stay on the receiving site in guest and account modes.');
const packed=packDrops(JSON.parse(read('data/drops.json')));
sandbox.codexCatalog.drops(packed);
const fresh=new Response('fresh',{headers:{'X-Codex-Cached-At':String(Date.now()),'X-Codex-Hash':hashBytes('fresh')}});
db.set(url,fresh);
let catalogFetches=0;
network=()=>{catalogFetches++;return new Response(JSON.stringify(packed))};
function requestCatalog(headers){
  let reply;
  listeners.fetch({request:new Request(url,{cache:'reload',headers}),respondWith:x=>reply=x});
  return reply;
}
assert.equal(await (await requestCatalog({})).text(),'fresh');
assert.equal(catalogFetches,0);
assert.equal((await requestCatalog({'X-Codex-Refresh':'1'})).ok,true);
assert.equal(catalogFetches,1);
db.set(url,new Response('truncated',{headers:{'X-Codex-Cached-At':String(Date.now()),'X-Codex-Hash':hashBytes('fresh')}}));
assert.deepEqual(await (await requestCatalog({})).json(),JSON.parse(JSON.stringify(packed)));
assert.equal(catalogFetches,2,'a damaged catalog needs exactly one replacement');
assert.equal((await requestCatalog({})).ok,true);
assert.equal(catalogFetches,2,'reuse the replacement');
db.set(url,new Response('unverified body',{headers:{'X-Codex-Cached-At':String(Date.now()),'X-Codex-Hash':hashBytes('unverified body')}}));
db.get(url).clone=()=>{throw Error('Unreadable cached body')};
assert.equal((await requestCatalog({})).ok,true);
assert.equal(catalogFetches,3,'an unreadable body needs a replacement');
packed.columns[3].pop();
const old=new Response('cached',{headers:{'X-Codex-Cached-At':'1000','X-Codex-Hash':hashBytes('cached')}});
db.set(url,old);
network=()=>new Response(JSON.stringify(packed));
const result=await vm.runInContext("catalogResponse(catalogs[0],true)",sandbox);
assert.equal(result.headers.get('X-Codex-Stale'),'1');
assert.equal(result.headers.get('X-Codex-Cached-At'),'1000');
assert.equal(db.get(url),old);
const gear=JSON.parse(read('data/loadouts.json'));
gear.categories.primary[0].aliases=[null];
assert.throws(()=>sandbox.codexCatalog.loadouts(gear));

// A same-version data publish may change only the bounty bundle. Reuse the
// unchanged files, and never expose a partially installed build to old tabs.
const stores=new Map();
let deniedWrite;
const storage={
  keys:async()=>[...stores.keys()],
  delete:async name=>stores.delete(name),
  async open(name){
    if(!stores.has(name))stores.set(name,new Map());
    const entries=stores.get(name);
    return {
      put:async(k,v)=>{
        if(k===deniedWrite)throw Error('Cache quota reached');
        entries.set(k,v);
      },
      match:async k=>entries.get(k.url||k)?.clone()
    };
  }
};
let activations=0,notice,activeWorker;
// An altered shell can be recovered only with the precise same release
// bytes. Even a second, well-formed document at the same version is unsafe.
for(const mode of ['clean','altered','wrong version','bad hash','wrong type','missing','redirected']){
  const pristine=markup('7.1','original');
  const handlers={},calls=[];
  const source=shell(read('templates/sw.js'),[],()=>Buffer.from(pristine));
  const worker=vm.createContext({
    self:{registration:{scope},CODEX_VERSION:'7.1',addEventListener:(k,fn)=>handlers[k]=fn},
    crypto:webcrypto,caches:storage,importScripts(){},URL,Request,Response,Headers,AbortController,setTimeout,clearTimeout,
    fetch:async (input,init)=>{
      const request=new Request(input,init);
      assert.equal(request.credentials,'omit');
      assert.equal(request.redirect,'error');
      calls.push(request.url);
      if(request.url===home){
        const original=mode==='clean'?pristine:markup(mode==='wrong version'?'7.2':'7.1','extra markup');
        return new Response(original,{headers:{'Content-Type':'text/html','Content-Security-Policy':"script-src 'self'",
          'Content-Length':String(original.length),ETag:'old'}});
      }
      assert.equal(request.url,scope+'offline-shell.txt');
      const copy=new Response(mode==='bad hash'?markup('7.1','different'):pristine,{
        headers:{'Content-Type':mode==='wrong type'?'text/html':'text/plain; charset=utf-8'},status:mode==='missing'?404:200
      });
      if(mode==='redirected')Object.defineProperty(copy,'url',{value:'https://example.org/untrusted.txt'});
      return copy;
    }
  });
  vm.runInContext(source,worker);
  let job;
  handlers.install({waitUntil:promise=>job=promise});
  if(mode==='clean'||mode==='altered'){
    await job;
    const entries=stores.values().next().value,installed=entries.get(home);
    assert.equal(await installed.clone().text(),pristine);
    assert.match(installed.headers.get('Content-Type'),/^text\/html/);
    assert.equal(installed.headers.get('Content-Security-Policy'),"script-src 'self'");
    assert(entries.has(scope+'__revisions__'));
    if(mode==='altered'){
      assert(!installed.headers.has('Content-Length')&&!installed.headers.has('ETag'));
      entries.delete(home);
      assert.equal(await vm.runInContext('servePage(new Request(APP_INDEX)).then(r=>r.text())',worker),pristine);
      assert.equal(await entries.get(home).clone().text(),pristine);
    }
    stores.clear();
  }else{
    await assert.rejects(job,/Invalid offline shell|Unable to cache/);
    assert.equal(stores.size,0);
  }
  assert.equal(calls.length,mode==='clean'||mode==='wrong version'?1:mode==='altered'?4:2);
}
async function install(build,fail=false){
  const hash=data=>createHash('sha256').update(data).digest('hex').slice(0,24);
  const calls=[],handlers={},revisions={'shared.js':hash('stable'),'data/bounty-rewards.js':hash(build)};
  const source=read('templates/sw.js')
    .replace("/*BUILD*/'dev'",JSON.stringify(build))
    .replace("/*INDEX_HASH*/'dev'",JSON.stringify(hash(markup('7.1',build==='next'?'initial':build))))
    .replace('/*REVISIONS*/{}',JSON.stringify(revisions))
    .replace('/*ALERT_TOOLS*/[]',JSON.stringify(alertScopes))
    .replace('/*ASSETS*/[]',JSON.stringify(['./shared.js','./data/bounty-rewards.js?v=7.1']));
  const worker=vm.createContext({
    self:{registration:{scope},CODEX_VERSION:'7.1',clients:{matchAll:async()=>[{postMessage:data=>notice=data}]},skipWaiting:()=>activations++,addEventListener:(k,fn)=>handlers[k]=fn},
    crypto:webcrypto,caches:storage,importScripts(){},URL,Request,Response,AbortController,setTimeout,clearTimeout,fetch:async request=>{
      const path=new URL(request.url||request).pathname.split('/').pop();
      calls.push(path);
      if(path==='index.html')return html(markup('7.1',build==='next'?'initial':build));
      if(path==='shared.js')return new Response('stable');
      if(fail==='html')return new Response('<html>Temporary outage</html>',{headers:{'Content-Type':'text/html'}});
      if(fail==='stale')return new Response('initial');
      return new Response(build,{status:fail?503:200});
    }
  });
  vm.runInContext(source,worker);
  if(build==='initial')activeWorker=worker;
  let job;
  handlers.install({waitUntil:promise=>job=promise});
  if(fail)await assert.rejects(job,/Missing or invalid shell asset/);
  else await job;
  return calls.sort();
}
assert.deepEqual(await install('initial'),['bounty-rewards.js','index.html','shared.js']);
const [active]=stores.keys();
const priorFetch=activeWorker.fetch;
activeWorker.fetch=async()=>html(markup('7.1','different-script-contract'));
for(const tab of ['first','second']){
  const page=await vm.runInContext("servePage(new Request(APP_INDEX)).then(r=>r.text())",activeWorker);
  assert.equal(page,markup('7.1','initial'));
  assert.equal(await vm.runInContext("serveShellAsset('"+scope+"shared.js','"+tab+"').then(r=>r.text())",activeWorker),'stable');
}
const fixed=[];
activeWorker.fetch=async req=>{fixed.push(req.url||req);return priorFetch(req)};
const core=stores.get(active);
// A validated network response still works online when storage is full.
// The interrupted idle scan must neither certify the missing file nor delay
// another repair for six hours once space is available again.
const dependency=scope+'shared.js',marker=scope+'__revisions__';
core.delete(marker);core.delete(dependency);
deniedWrite=dependency;
await vm.runInContext('repairShell()',activeWorker);
assert(!core.has(marker)&&!core.has(dependency));
assert.equal(await vm.runInContext("serveShellAsset('"+dependency+"').then(r=>r.text())",activeWorker),'stable');
assert(!core.has(dependency));
deniedWrite=marker;
await vm.runInContext('repairShell()',activeWorker);
assert(!core.has(marker)&&core.has(dependency));
deniedWrite=undefined;
fixed.length=0;
// An idle repair must recover the document as well as lazy dependencies.
core.delete(home);
core.set(scope+'shared.js',new Response('corrupt'));
core.delete(scope+'data/bounty-rewards.js?v=7.1');
await vm.runInContext("Promise.all([repairShell(),repairShell()])",activeWorker);
assert(core.has(marker));
assert.deepEqual(fixed.sort(),[scope+'data/bounty-rewards.js?v=7.1',home,scope+'shared.js']);
assert.equal(await core.get(home).clone().text(),markup('7.1','initial'));
assert.equal(await core.get(scope+'shared.js').clone().text(),'stable');
core.set(home,html(markup('7.1','truncated')));
assert.equal(await vm.runInContext("servePage(new Request(APP_INDEX)).then(r=>r.text())",activeWorker),markup('7.1','initial'));
assert.equal(fixed.length,4);
core.delete(scope+'shared.js');
activeWorker.fetch=async()=>new Response('stale release');
assert.equal(await vm.runInContext("serveShellAsset('"+scope+"shared.js').then(r=>r.ok)",activeWorker),false);
assert(!core.has(scope+'shared.js'));
activeWorker.fetch=priorFetch;
assert.equal(await vm.runInContext("serveShellAsset('"+scope+"shared.js').then(r=>r.text())",activeWorker),'stable');
assert.deepEqual(await install('broken',true),['bounty-rewards.js','index.html']);
await install('bad-page','html');
await install('stale-response','stale');
assert.equal(notice,undefined);
assert.deepEqual([...stores.keys()],[active]);
assert.equal(await stores.get(active).get(scope+'data/bounty-rewards.js?v=7.1').clone().text(),'initial');
assert.equal(await stores.get(active).get(home).clone().text(),markup('7.1','initial'));
assert.deepEqual(await install('next'),['bounty-rewards.js','index.html']);
assert.equal(stores.size,3);
assert.equal(notice.type,'REWARDS_READY');
assert.equal(await vm.runInContext("serveRewards().then(r=>r.text())",activeWorker),'next');
assert.equal(activations,0,'The active tab must retain its current controller');
stores.delete(active);
await install('changed-shell');
assert.equal(activations,0,'Changed HTML still requires an update');
// During a fresh launch, a completed waiting worker may already have the
// tool dependencies. Do not fetch the same versioned files from Pages twice.
const pendingName='riven-calculator-shell-v7.2-test';
const staged=await storage.open(pendingName),stagedURL=scope+'tools/relic.js?v=7.2';
activeWorker.stagedRequest=new Request(stagedURL);
await staged.put(stagedURL,new Response('new tool'));
const stagedRead=()=>vm.runInContext('stagedAsset(stagedRequest)',activeWorker);
assert.equal(await stagedRead(),undefined);
await staged.put(scope+'__revisions__',new Response(JSON.stringify({'tools/relic.js':hashBytes('new tool')})));
assert.equal(await (await stagedRead()).text(),'new tool');
await staged.put(stagedURL,new Response('broken'));
assert.equal(await stagedRead(),undefined);
// An updated account wrapper must get its own frame even before activation.
const nextFrame=markup('7.2','account frame');
await staged.put(home,html(nextFrame));
activeWorker.frameRequest={url:scope+'?tool=portau&_codex_frame=7.2',destination:'iframe',cache:'default'};
const frameRead=()=>vm.runInContext('servePage(frameRequest).then(r=>r.text())',activeWorker);
assert.notEqual(await frameRead(),nextFrame,'Incomplete cache metadata must not serve a frame');
await staged.put(scope+'__revisions__',new Response('{}',{headers:{'X-Codex-Index-Hash':hashBytes(nextFrame)}}));
assert.equal(await frameRead(),nextFrame,'Use the verified parent release before worker activation');
// Fresh guest and account tabs use an already downloaded update immediately.
// Neither a slow network nor an older open tab should hold up that navigation.
const launchFetch=activeWorker.fetch;
let launchReads=0;
activeWorker.fetch=(...args)=>{launchReads++;return launchFetch(...args)};
const launchRead=(query='',cache='default')=>{
  activeWorker.launchRequest={url:scope+query,destination:'document',cache};
  return vm.runInContext('servePage(launchRequest).then(r=>r.text())',activeWorker);
};
for(const mode of ['guest','account']){
  assert.equal(await launchRead('?'+mode+'=1'),nextFrame);
  assert.equal(await launchRead('?'+mode+'=1','no-cache'),nextFrame);
}
assert.equal(await launchRead('?_codex_update=7.2','reload'),nextFrame);
activeWorker.oldFrameRequest={url:scope+'?tool=weekly&_codex_frame=7.1',destination:'iframe',cache:'default'};
assert.equal(await vm.runInContext('servePage(oldFrameRequest).then(r=>r.text())',activeWorker),markup('7.1','initial'));
assert.equal(activations,0,'Serving a fresh tab must not activate or reload older tabs');
const activePage=stores.get(active).get(home);
stores.get(active).delete(home);
assert.equal(await launchRead(),nextFrame,'A completed newer shell also covers an evicted active page');
stores.get(active).set(home,activePage);
await staged.put(scope+'__retired_clients__',new Response('[]'));
assert.equal(await launchRead(),markup('7.1','initial'),'Do not reopen retired releases');
stores.get(pendingName).delete(scope+'__retired_clients__');
const newerNames=[];
for(const version of ['7.10','7.3']){
  const name='riven-calculator-shell-v'+version+'-complete',page=markup(version);
  const newer=await storage.open(name);
  await newer.put(home,html(page));
  await newer.put(scope+'__revisions__',new Response('{}',{headers:{'X-Codex-Index-Hash':hashBytes(page)}}));
  newerNames.push(name);
}
assert.equal(await launchRead(),markup('7.10'),'Choose the newest release numerically, not cache insertion order');
assert.equal(await launchRead('?_codex_update=7.2','reload'),nextFrame,'An accepted downloaded version remains exact');
for(const name of newerNames)stores.delete(name);
const wrongVersion=markup('9.0','wrong cache');
await staged.put(home,html(wrongVersion));
await staged.put(scope+'__revisions__',new Response('{}',{headers:{'X-Codex-Index-Hash':hashBytes(wrongVersion)}}));
assert.equal(await launchRead(),markup('7.1','initial'),'The page must match the completed cache version');
await staged.put(scope+'__revisions__',new Response('{}',{headers:{'X-Codex-Index-Hash':hashBytes(nextFrame)}}));
await staged.put(home,html(markup('7.2','corrupted frame')));
assert.notEqual(await frameRead(),nextFrame,'Corrupt staged frame must not be used');
assert.notEqual(await frameRead(),markup('7.2','corrupted frame'));
assert.equal(await launchRead(),markup('7.1','initial'),'Corrupted newer pages fall back to the verified active page');
assert.equal(launchReads,0,'Cached launches and pinned frames must perform no network check');
activeWorker.fetch=launchFetch;
console.log('Warm launches used verified cached releases without network waits; existing frames stayed pinned.');
stores.delete(pendingName);
// Former clients can still load versioned scripts and their old CSS artwork.
const legacyName='riven-calculator-shell-v7.0-abc',lazy=scope+'tools/relic.js?v=7.0';
const legacy=await storage.open(legacyName);
await legacy.put(scope+'__revisions__',new Response('{}'));
await legacy.put(lazy,new Response('old tool'));
activeWorker.iconRequest=new Request(scope+'assets/steel-essence.webp');
await legacy.put(activeWorker.iconRequest.url,new Response('old icon'));
activeWorker.self.clients.matchAll=async()=>[{id:'other',url:scope+'?tool=coin'}];
await vm.runInContext('cleanShells(true)',activeWorker);
activeWorker.lazyRequest=new Request(lazy);
assert.equal(await vm.runInContext('serveShellAsset(lazyRequest).then(r=>r.text())',activeWorker),'old tool');
assert.equal(await vm.runInContext("serveShellAsset(iconRequest,'other').then(r=>r.text())",activeWorker),'old icon');
assert.equal(await vm.runInContext("retiredAsset(iconRequest,'new')",activeWorker),undefined);
activeWorker.self.clients.matchAll=async()=>[{id:'new',url:scope}];
await vm.runInContext('cleanShells()',activeWorker);
assert(!stores.has(legacyName));
assert.equal(await vm.runInContext("serveRewards().then(r=>r.text())",activeWorker),'next');

// A provider that repeatedly publishes one expired cycle must back off.
{
  const start=Date.UTC(2026,11,11),hits=[];
  let now=start,backup,backups=0;
  const time=delta=>new Date(start+delta).toISOString();
  const cycles={cetus:'day',cambion:'fass',duviri:'joy',zariman:'corpus',vallis:'cold'};
  const browser={codexPreferences:{readJSON:(key,fallback)=>fallback,watch(){}},addEventListener(){},
    arbitrationSchedule:{watch:()=>null},dispatchEvent(){},codexTauFissures:new Map(),bountyCatalog:{missions:{}}};
  let world={...Object.fromEntries(Object.entries(cycles).map(([key,state])=>[key+'Cycle',
    {state,expiry:time(key==='duviri'?-1000:600000)}])),fissures:[]};
  world.cetusCycle.isDay=true;
  const context=vm.createContext({
    window:browser,Date:class extends Date{static now(){return now}},
    AbortController,AbortSignal,Event,setTimeout,clearTimeout,navigator:{onLine:true},localStorage:{setItem(){}},
    fetch:async url=>{
      if(url.endsWith('/api/rotations')){backups++;return Response.json(backup)}
      if(!url.endsWith('/pc'))return new Response(null,{status:503});
      hits.push((now-start)/1000);
      return Response.json({timestamp:new Date(now).toISOString(),...world});
    }
  });
  for(const file of ['js/rotations.js','tools/fissure-model.js','tools/bounty-boards.js','tools/dashboard-data.js'])
    vm.runInContext(read(file),context);
  const feed=browser.createDashboardFeed(()=>{});
  feed.selectFeeds({order:['cycles'],hidden:[]});
  for(let seconds=0;seconds<120;seconds++){now=start+seconds*1000;await feed.refresh()}
  assert.deepEqual(hits,[0,15,75]);
  assert.equal(backups,3,'An expired visible Duviri clock needs one shared recovery attempt per refresh');
  backups=0;

  // One surviving fissure and one ordinary board cannot mask a stalled rotation.
  // All three repairs share a single request, even during a second refresh.
  now=start+150000;
  const mission=(id,end=900000)=>({id,node:id,tier:'Lith',missionType:'Capture',isStorm:false,isHard:false,
    activation:time(-600000),expiry:time(end)});
  const board=(name,type=name)=>({id:name+'Syndicate',activation:time(0),expiry:time(900000),
    jobs:[{type,enemyLevels:[5,15]}]});
  world={fissures:[mission('survivor'),...[1,2,3,4].map(i=>mission('expired'+i,0))],
    syndicateMissions:[board('Cetus','primary')],cetusCycle:{state:'night',isDay:false,expiry:time(0)},
    news:[{message:'current'}]};
  backup={time:now-1000,fissures:[mission('recovered')],syndicateMissions:[board('Cetus'),board('Solaris'),board('Entrati')],
    cetusCycle:{isDay:true,activation:time(0),expiry:time(6000000)}};
  const second=browser.createDashboardFeed(()=>{}),s=second.state;
  second.selectFeeds({order:['cycles','bounties','fissures','news'],hidden:[]});
  await Promise.all([second.refresh(true),second.refresh(true)]);
  assert.equal(backups,1);
  assert.deepEqual(Array.from(s.missions,m=>m.id).sort(),['recovered','survivor']);
  assert.deepEqual(Array.from(s.boards[0],r=>r.title).sort(),['Entrati','Solaris','primary']);
  assert.equal(s.world.cetusCycle.state,'day');
  assert.equal(s.boards[3][0].clock,true);
  assert.equal(s.world.news[0].message,'current');
  assert.equal(s.time,now);
  const savedWorld=s.time;
  now+=60000;
  world={timestamp:time(-3600000),fissures:[mission('stale')]};
  backup={time:now-120000,fissures:[mission('older')],syndicateMissions:[board('Cetus','older')],
    cetusCycle:{isDay:false,expiry:time(7000000)}};
  await second.refresh(true);
  assert.equal(backups,2);
  assert.equal(s.time,savedWorld);
  assert(!s.missions.some(m=>m.id==='older'));
  assert(!s.boards[0].some(r=>r.title==='older'));
  assert.equal(s.world.cetusCycle.state,'day');
  now+=60000;
  world={fissures:[],syndicateMissions:[board('Cetus','newer')]};
  backup={time:now-180000,fissures:[],syndicateMissions:[board('Solaris','older')]};
  await second.refresh(true);
  assert(s.boards[0].some(r=>r.title==='Solaris'),'Older backup replaced a retained board');

  // A clock-only layout can recover without making the entire world look fresh.
  now+=60000;
  world={timestamp:time(-3600000),fissures:[]};
  backup={time:now,fissures:[],syndicateMissions:[],cetusCycle:{isDay:false,expiry:time(900000)}};
  const clocks=browser.createDashboardFeed(()=>{});
  clocks.selectFeeds({order:['cycles'],hidden:[]});
  await clocks.refresh();
  assert.equal(backups,4);
  assert.equal(clocks.state.world.cetusCycle.state,'night');
  assert.equal(clocks.state.boards[3].length,2);
  assert.equal(clocks.state.time,0);
  assert(clocks.status().cached&&clocks.status().failed);

  // The Cetus phase flips 53 seconds before its Narmer job moves to Solaris.
  // Both the world feed and a backup-only Dashboard must check each transition.
  for(const fallback of [false,true]){
    const base=start+(fallback?720000:420000),iso=ms=>new Date(base+ms).toISOString();
    const jobs=['Cetus','Solaris','Entrati'].map(name=>({...board(name),activation:iso(-60000),expiry:iso(3000000)}));
    jobs[0].jobs.push({type:'For the Unum (Narmer)',timeBound:'day',expiry:iso(93000),enemyLevels:[50,70]});
    jobs[1].jobs.push({type:'Crush the Cult (Narmer)',timeBound:'night',expiry:iso(3000000),enemyLevels:[50,70]});
    now=base;
    const timed=browser.createDashboardFeed(()=>{}),state=timed.state,before=backups;
    timed.selectFeeds({order:['bounties','cycles'],hidden:[]});
    hits.length=0;
    for(let sec=0;sec<=100;sec++){
      now=base+sec*1000;
      const day=sec<40;
      const data={fissures:[],syndicateMissions:jobs,cetusCycle:{isDay:day,state:day?'day':'night',expiry:iso(day?40000:3000000)}};
      for(const [key,state] of Object.entries(cycles))if(key!=='cetus')data[key+'Cycle']={state,expiry:iso(3000000)};
      world=fallback?{timestamp:iso(-3600000),fissures:[]}:data;
      // A previously newer clock that has already ended cannot block a live one.
      backup={...data,time:!day&&sec<93?base-1000:now};
      await timed.refresh();
      if(sec===41){
        assert.equal(state.world.cetusCycle.state,'night');
        assert.equal(state.boards[3].length,2);
        assert.equal(state.boards[0].find(r=>r.tier==='N')?.board,'e');
      }
    }
    assert.deepEqual(hits.map(t=>t-hits[0]),[0,41,94]);
    assert.equal(backups-before,fallback?3:0);
    assert.equal(state.boards[0].find(r=>r.tier==='N')?.board,'v');
    // A retained expired row surviving a provider outage cannot cause rapid retries.
    state.boards[0].push({board:'e',end:now-1,retained:true});
    world={timestamp:iso(-3600000),fissures:[]};
    backup={time:now,fissures:[],syndicateMissions:[]};
    for(let sec=101;sec<=215;sec++){now=base+sec*1000;await timed.refresh()}
    // A healthy visible layout uses the two-minute interval, regardless of
    // missing hidden panels. The fallback path retries once per minute.
    assert.deepEqual(hits.map(t=>t-hits[0]),fallback?[0,41,94,154,214]:[0,41,94,214]);
  }
}
