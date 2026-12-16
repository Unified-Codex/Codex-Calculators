import {languages} from './locales.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto,createHash} from 'node:crypto';

// Synthetic browser, audio and service-worker objects only. No OS notification,
// subscription, account or external service is used by these regression tests.
const source=fs.readFileSync('js/desktop.js','utf8');
const words=fs.readFileSync('js/alert-words.js','utf8');
const registry=fs.readFileSync('js/alert-tools.js','utf8');
const bounty=fs.readFileSync('tools/bounty-alerts.js','utf8');
const plain=value=>JSON.parse(JSON.stringify(value));
const shared=()=>({storage:new Map(),locks:new Map()});
function harness({pool=shared(),login='',bind=true,configure=()=>{}}={}){
  const catalog={};vm.runInNewContext(registry,{window:catalog});configure(catalog);
  const scopes=Object.keys(catalog.codexAlertTools).filter(scope=>typeof catalog.codexAlertAdapters[scope]?.sanitize==='function'&&
    typeof catalog.codexAlertAdapters[scope]?.monitor==='function');
  const state={alive:true,focused:true,hidden:false,previews:0,native:[],updates:[],receipts:[],pushEnabled:[],lang:'en'};
  const windowEvents=new Map(),workerEvents=new Map(),timers=new Map();let timer=0;
  const listen=(map,name,fn)=>{if(!map.has(name))map.set(name,new Set());map.get(name).add(fn)};
  const forget=(map,name,fn)=>map.get(name)?.delete(fn);
  class Element{
    constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attributes=new Map();this.textContent='';this.hidden=false;this.disabled=false;}
    append(...nodes){this.children.push(...nodes)}
    setAttribute(name,value){this.attributes.set(name,value)}
    getAttribute(name){return this.attributes.get(name)}
    contains(el){return this===el||this.children.some(child=>child.contains(el))}
    querySelector(selector){
      const match=el=>selector==='[data-alert-open]'?Object.hasOwn(el.dataset,'alertOpen'):
        selector==='[data-alert-close]'?Object.hasOwn(el.dataset,'alertClose'):el.tag===selector;
      for(const child of this.children){if(match(child))return child;const found=child.querySelector(selector);if(found)return found}
      return null;
    }
    click(){if(!this.disabled)this.onclick?.()}
    set innerHTML(value){throw Error('Popup must render text, not HTML: '+value)}
  }
  const body=new Element('body'),boxes=Object.fromEntries(scopes.map(scope=>[scope,new Element('div')]));
  const routes=Object.fromEntries(scopes.map(scope=>[scope,{click(){state.route=scope}}]));
  const document={body,activeElement:new Element('input'),documentElement:{lang:'en'},
    get hidden(){return state.hidden},hasFocus:()=>state.focused,createElement:tag=>new Element(tag),
    addEventListener(){},dispatchEvent(){},
    querySelector(selector){
      const box=/^\[data-desktop="(\w+)"\]$/.exec(selector);
      const route=/^\[data-open-calculator="(\w+)"\]$/.exec(selector);
      return box?boxes[box[1]]:route?routes[route[1]]:null;
    }};
  class Notification{
    static permission='granted';
    static async requestPermission(){return this.permission}
    constructor(title,options){state.native.push({title,...options})}
    close(){}
  }
  const active={scriptURL:'https://fixture.invalid/Codex-Calculators/sw.js'};
  const reg={active,async showNotification(title,options){
    if(state.nativeError)throw Error('Native unavailable');state.native.push({title,...options});
  }};
  const worker={controller:active,getRegistration:async()=>state.registration?state.registration():reg,
    addEventListener:(name,fn)=>listen(workerEvents,name,fn),removeEventListener:(name,fn)=>forget(workerEvents,name,fn)};
  const navigator={serviceWorker:worker,userActivation:{isActive:true},
    permissions:{query:async()=>({addEventListener(){},removeEventListener(){}})},
    locks:{request(key,fn){const result=(pool.locks.get(key)||Promise.resolve()).then(fn);pool.locks.set(key,result.catch(()=>{}));return result}}};
  const push={snapshot:()=>({supported:true,enabled:[...state.pushEnabled],...state.extraPush}),stop(){},
    async handle(request){await state.pushAction?.(request)},
    receipt(data){state.receipts.push(plain(data));return state.acceptReceipt?.(data)??false}};
  const win={...catalog,isSecureContext:true,Notification,codexPush:{names:scopes,host:()=>push},codexPushControls:{receive(){},bind:()=>()=>{}},
    codexResolvedLanguage:()=>state.lang,addEventListener:(name,fn)=>listen(windowEvents,name,fn),
    removeEventListener:(name,fn)=>forget(windowEvents,name,fn),open(){throw Error('No external navigation in this test')}};
  const context=vm.createContext({window:win,parent:win,document,navigator,Notification,
    localStorage:{getItem:key=>pool.storage.get(key)||null,setItem:(key,value)=>pool.storage.set(key,value),removeItem:key=>pool.storage.delete(key)},
    location:{href:'https://fixture.invalid/Codex-Calculators/?guest=1',origin:'https://fixture.invalid'},
    crypto:webcrypto,TextEncoder,Uint8Array,URL,Event,btoa,
    setTimeout(fn){const id=++timer;timers.set(id,fn);return id},clearTimeout:id=>timers.delete(id)});
  vm.runInContext(words,context);vm.runInContext(source,context);
  for(const scope of scopes)pool.storage.set('codex-desktop-v1-'+(login||'guest')+'-'+scope,'1');
  const host=win.codexDesktopHost(login,next=>{state.updates.push(plain(next));win.codexDesktop.receive(next)},()=>state.alive);
  win.codexDesktop.connect(host.handle,host.snapshot());
  if(bind)for(const scope of scopes)win.codexDesktop.bind(scope,()=>{},()=>{state.previews++;if(state.previewError)throw Error('Audio blocked')});
  return {state,host,win,context,document,boxes,worker,reg,pool,timers,
    popup:()=>body.children.find(el=>el.className==='codex-alert-popup'),
    popupUpdates:()=>state.updates.filter(update=>update.popup),
    async receipt(data,source=active,origin='https://fixture.invalid'){
      await Promise.all([...workerEvents.get('message')||[]].map(fn=>fn({data,source,origin})));
    },
    async idle(){await new Promise(setImmediate);await Promise.all([...pool.locks.values()]);await new Promise(setImmediate)}
  };
}
const notice=(fields={})=>({type:'CODEX_PUSH_RECEIPT',tool:'bounties',guest:true,tag:'codex-'+'A'.repeat(43),
  end:Date.now()+600000,receivedAt:Date.now(),display:'submitted',late:false,title:'Favorite bounty',body:'Mission · Stage',...fields});

test('retiring an installation affects only the current local profile and requires a gesture',async()=>{
  for(const login of ['','fixture-account']){
    const pool=shared(),h=harness({pool,login}),other=harness({pool,login:login?'':'fixture-account'});
    const scopes=h.win.codexPush.names;
    const request={action:'retire',scope:'arbitrations'};
    const active=target=>scopes.every(name=>target.host.snapshot()[name]);
    let requests=0;
    h.state.pushEnabled=[...scopes];
    h.state.pushAction=({scope,op})=>{
      assert.equal(scope,request.scope);assert.equal(op,'retire');
      requests++;h.state.pushEnabled=[];
    };
    h.context.navigator.userActivation.isActive=false;
    await h.host.handle(request);assert(active(h));
    h.context.navigator.userActivation.isActive=true;
    for(const flag of ['pending','other','working']){
      h.state.extraPush={[flag]:true};
      await h.host.handle(request);assert(active(h));
    }
    assert.equal(requests,0);
    h.state.extraPush={};
    await h.host.handle(request);
    assert.equal(requests,1);assert.equal(h.state.updates.at(-1).retired,request.scope);
    assert(scopes.every(name=>!h.host.snapshot()[name]));
    assert(active(other));
    await other.host.handle(request);
    assert(scopes.every(name=>!other.host.snapshot()[name]),'Desktop-only alerts can retire without push');
    assert.equal(other.state.updates.at(-1).retired,request.scope);
  }
});
test('a pending migration opt-out never confirms that notifications have stopped',async()=>{
  const h=harness();
  h.state.pushEnabled=['arbitrations'];
  h.state.pushAction=()=>{h.state.pushEnabled=[];h.state.extraPush={pending:true}};
  await h.host.handle({action:'retire',scope:'arbitrations'});
  assert(!h.state.updates.some(m=>m.retired));
});

const titles={fissures:'Favorite fissure',bounties:'Favorite bounty',arbitrations:'Favorite arbitration',teshin:'Steel Path Honors'};

test('all registered tools retain their explicit titles and guest/account routes when registry order changes',async()=>{
  for(const login of ['','fixture-account']){
    const h=harness({login,configure:win=>{
      win.codexAlertTools=Object.fromEntries(Object.entries(win.codexAlertTools).reverse());
    }});
    assert.deepEqual([...h.win.codexPush.names].sort(),Object.keys(titles).sort());
    for(const [scope,title] of Object.entries(titles)){
      const request={action:'notify',scope,id:'one-occurrence',end:Date.now()+60000,body:'Mission',lang:'en'};
      const before=h.state.native.length;
      await h.host.handle(request);await h.host.handle(request);
      assert.equal(h.state.native.length,before+1);
      assert.equal(h.state.native.at(-1).title,'Unified Tools · '+title);
      assert.deepEqual(plain(h.state.native.at(-1).data),{tool:scope,guest:!login});
      h.popup().querySelector('[data-alert-open]').click();assert.equal(h.state.route,scope);
    }
    h.host.stop();
  }
});

test('a trusted future adapter uses shared desktop delivery with an explicit non-positional title',async()=>{
  for(const login of ['','fixture-account']){
    const h=harness({login,configure:win=>{
      const labels={};vm.runInNewContext(words,{window:labels});
      const title=labels.codexAlertWords.en.split('|').length;
      win.codexAlertTools={future:{key:'codex-alert-fixture-v1',field:'items',title,extraKeys:[]},...win.codexAlertTools};
      win.codexAlertAdapters={...win.codexAlertAdapters,future:{watch:[],sanitize:values=>values,monitor:()=>true}};
    }});
    h.win.codexAlertWords.en+='|Favorite future tool';
    const request={action:'notify',scope:'future',id:'one-occurrence',end:Date.now()+60000,body:'Future mission',lang:'en'};
    await h.host.handle(request);await h.host.handle(request);
    assert.equal(h.state.native.length,1);assert.equal(h.state.native[0].title,'Unified Tools · Favorite future tool');
    assert.deepEqual(plain(h.state.native[0].data),{tool:'future',guest:!login});
    h.popup().querySelector('[data-alert-open]').click();assert.equal(h.state.route,'future');h.host.stop();
  }
});

test('local Test runs its selected player in the click gesture and still displays if audio fails',async()=>{
  for(const sound of ['orokin',''])for(const throws of [false,true]){
    const h=harness({bind:false}),played=[];
    const fields=new Map();const get=id=>{if(!fields.has(id))fields.set(id,{});return fields.get(id)};
    h.win.codexPreferences={watch(){}};
    h.win.createFissureAudio=()=>({ready:()=>true,stop(){},volume(){},play(cue,volume){
      assert.equal(h.state.native.length,0,'Preview happens before the native request');
      played.push([cue,volume]);if(throws)throw Error('Audio blocked');
    }});
    vm.runInContext(bounty,h.context);
    h.win.createBountyAlerts(get,()=>({sound,volume:37}),()=>{},'fixture',()=>{},()=> 'Mission');
    const focused=h.document.activeElement;
    h.boxes.bounties.querySelector('button').click();
    assert.equal(played.length,sound?1:0,'Silent must remain silent');
    await h.idle();
    assert.equal(h.state.native.length,1);
    assert.equal(h.state.native[0].renotify,true);assert.equal(h.state.native[0].silent,true);
    assert.equal(h.state.native[0].tag,'codex-test-bounties');
    assert.equal(h.popup().hidden,false);assert.equal(h.document.activeElement,focused);
    assert.equal(h.popup().querySelector('strong').textContent,'Unified Tools · Test notification');
  }
});

test('automatic local occurrences keep the origin-wide ledger and do not replay audio',async()=>{
  const pool=shared(),a=harness({pool}),b=harness({pool,login:'fixture-account'});
  const request={action:'notify',scope:'bounties',id:'one-occurrence',end:Date.now()+60000,body:'Mission',lang:'en'};
  await Promise.all([a.host.handle(request),b.host.handle(request)]);
  await a.host.handle(request);await b.host.handle(request);
  assert.equal(a.state.native.length+b.state.native.length,1);
  assert.equal(a.popupUpdates().length+b.popupUpdates().length,1);
  assert.equal(a.state.previews+b.state.previews,0);
  await a.host.handle({...request,id:'expired',end:Date.now()-1});
  await a.host.handle({...request,scope:'other'});
  assert.equal(a.state.native.length+b.state.native.length,1);
});

test('each explicit local test refreshes the popup and renotifies the same native tag',async()=>{
  const h=harness(),button=h.boxes.bounties.querySelector('button');
  button.click();button.click();await h.idle();
  assert.equal(h.state.previews,2);assert.equal(h.state.native.length,2);
  assert(h.state.native.every(item=>item.renotify&&item.silent&&item.tag==='codex-test-bounties'));
  assert.equal(h.popupUpdates().length,2);
  assert.notEqual(h.popupUpdates()[0].popup.tag,h.popupUpdates()[1].popup.tag);
});

test('push ownership prevents local duplicates and a valid receipt creates one foreground popup',async()=>{
  const pool=shared(),a=harness({pool}),b=harness({pool});
  for(const h of [a,b])h.state.pushEnabled=['bounties'];
  const request={action:'notify',scope:'bounties',id:'one-occurrence',end:Date.now()+60000,body:'Mission',lang:'en'};
  await a.host.handle(request);assert.equal(a.popup(),undefined);
  const data=notice({endpoint:'must not cross',token:'private'});
  await Promise.all([a.receipt(data),b.receipt(data)]);
  await a.receipt(data);await a.host.handle(request);
  assert.equal(a.popupUpdates().length+b.popupUpdates().length,1);
  assert.equal(a.state.native.length+b.state.native.length,0);
  assert.equal(a.state.previews+b.state.previews,0);
  assert(!JSON.stringify(a.state.receipts).includes('must not cross'));
  assert(!JSON.stringify(a.state.receipts).includes('private'));
});

function fallbackFixture(scope,login='',pool=shared()){
  const h=harness({login,pool}),id='new-match',pushId=scope==='bounties'?'group':id;
  h.state.pushEnabled=[scope];
  h.win.codexDesktop.receive(h.host.snapshot());
  const tag='codex-'+createHash('sha256').update(scope+':'+pushId).digest('base64url');
  const live={start:Date.now(),pushId,matches:()=>!h.removed};
  const submit=(watch=live)=>h.win.codexDesktop.notify(scope,id,Date.now()+600000,'Mission',watch);
  const fire=async()=>{await Promise.all([...h.timers.values()].map(fn=>fn()));await h.idle()};
  return Object.assign(h,{submit,fire,notice:notice({tool:scope,guest:!login,tag})});
}

test('each enrolled tracker recovers an absent push once, sharing the native tag with later delivery',async()=>{
  for(const login of ['','account'])for(const scope of Object.keys(titles)){
    const h=fallbackFixture(scope,login);
    h.submit();h.submit();
    assert.equal(h.timers.size,1);assert.equal(h.state.native.length,0);
    await h.fire();
    assert.equal(h.state.native.length,1);
    assert.equal(h.state.native[0].tag,h.notice.tag);
    assert.equal(h.popupUpdates().length,1);
    await h.receipt(h.notice);
    assert.equal(h.popupUpdates().length,1);
    assert.equal(h.state.previews,0);
  }
});

test('guest local notifications and account fallback share one reservation and honor existing local marks',async()=>{
  for(const prior of [false,true]){
    const pool=shared(),guest=harness({pool}),account=fallbackFixture('arbitrations','account',pool);
    const end=Date.now()+600000;
    const legacy='codex-'+createHash('sha256').update('arbitrations:new-match').digest('hex').slice(0,32);
    if(prior)pool.storage.set('codex-desktop-events-v1',JSON.stringify([[legacy,end]]));
    account.submit();
    await guest.host.handle({action:'notify',scope:'arbitrations',id:'new-match',end,body:'Mission',lang:'en'});
    await account.fire();
    assert.equal(guest.state.native.length,prior?0:1);
    assert.equal(account.state.native.length,0);
  }
});

test('push receipts before and during the delay suppress repeat native banners even in a hidden tab',async()=>{
  for(const early of [true,false])for(const hidden of [true,false]){
    const h=fallbackFixture('arbitrations');
    h.state.hidden=hidden;
    if(!early)h.submit();
    await h.receipt(h.notice);
    if(early)h.submit();
    await h.fire();
    assert.equal(h.state.native.length,0);
    assert.equal(h.popupUpdates().length,hidden?0:1);
  }
});

test('no fallback on old matches, expired timers, removed favorites, lost permission, opt-out or logout',async()=>{
  for(const cancel of ['initial','expired','removed','permission','push','desktop','logout']){
    const h=fallbackFixture('arbitrations','account');
    h.submit(cancel==='initial'?{start:Date.now()-10000,matches:()=>true}:undefined);
    if(cancel==='expired')vm.runInContext('Date.now=()=>'+(Date.now()+900000),h.context);
    if(cancel==='removed')h.removed=true;
    if(cancel==='permission')h.win.Notification.permission='denied';
    if(cancel==='push')h.state.pushEnabled=[];
    if(cancel==='desktop')await h.host.handle({action:'set',scope:'arbitrations',on:false});
    if(cancel==='logout')h.host.stop();
    await h.fire();
    assert.equal(h.state.native.length,0,cancel);
    assert.equal(h.popupUpdates().length,0,cancel);
  }
});

test('only the confirmed pending remote test previews audio; failed display keeps a silent visual fallback',async()=>{
  const h=harness();h.state.pushEnabled=['bounties'];
  let accepted=false;
  h.state.acceptReceipt=data=>{
    if(data.tag!=='push-test-123'||data.display!=='submitted'||accepted)return false;
    accepted=true;return true;
  };
  await h.receipt(notice({tag:'push-test-122'}));assert.equal(h.state.previews,0);
  await h.receipt(notice({tag:'push-test-123'}));assert.equal(h.state.previews,1);
  await h.receipt(notice({tag:'push-test-123'}));assert.equal(h.state.previews,1);
  await h.receipt(notice({tag:'push-test-124',display:'failed',title:'Test notification'}));
  assert.equal(h.state.previews,1);assert.equal(h.popup().querySelector('strong').textContent,'Test notification');
  assert.equal(h.state.native.length,0);
});

test('an early receipt waits for its exact test match and rechecks host lifetime before presentation',async()=>{
  for(const stop of [false,true]){
    const h=harness();h.state.pushEnabled=['bounties'];let release;
    h.state.acceptReceipt=()=>new Promise(resolve=>{release=resolve});
    const pending=h.receipt(notice({tag:'push-test-123'}));
    await new Promise(setImmediate);
    assert.equal(h.popup(),undefined);assert.equal(h.state.previews,0);
    if(stop)h.host.stop();
    release(true);await pending;
    assert.equal(h.state.previews,stop?0:1);
    assert.equal(h.popupUpdates().length,stop?0:1);
  }
});

test('receipt source, mode, enrollment, freshness and fixed schema are checked before forwarding',async()=>{
  const h=harness();h.state.pushEnabled=['bounties'];
  for(const data of [notice({type:'other'}),notice({guest:false}),notice({tool:'fissures'}),
    notice({tag:'https://private.invalid/token'}),notice({tag:'push-test-'+'1'.repeat(65)}),notice({receivedAt:Date.now()-6*60000}),
    notice({receivedAt:Date.now()+120000}),notice({display:'success'}),notice({end:Infinity}),
    notice({title:'x'.repeat(101)}),notice({body:'x'.repeat(241)}),notice({late:'false'})])await h.receipt(data);
  await h.receipt(notice(),{});
  await h.receipt(notice(),h.reg.active,'https://other.invalid');
  assert.equal(h.state.receipts.length,0);assert.equal(h.popup(),undefined);
  h.worker.controller=null;await h.receipt(notice());
  assert.equal(h.state.receipts.length,1,'The current registration is trusted even before a page is controlled');
  h.host.stop();await h.receipt(notice({tag:'push-test-124'}));
  assert.equal(h.state.receipts.length,1,'Stopped account hosts remove their listener');
});

test('background receipts can update test state without a popup or selected sound',async()=>{
  for(const hidden of [false,true]){
    const h=harness();h.state.pushEnabled=['bounties'];h.state.hidden=hidden;h.state.focused=!hidden?false:true;
    h.state.acceptReceipt=()=>true;
    await h.receipt(notice({tag:'push-test-123'}));
    assert.equal(h.state.receipts.length,1);assert.equal(h.popup(),undefined);
    assert.equal(h.state.previews,0);assert.equal(h.pool.storage.has('codex-desktop-events-v1'),false);
  }
});

test('stopped hosts and enrollment changes cannot finish an in-flight notification or receipt',async()=>{
  const h=harness({login:'fixture-account'});h.state.pushEnabled=['bounties'];
  await h.receipt(notice({guest:false}));assert.equal(h.state.receipts.length,1);
  let release;h.worker.controller=null;
  h.state.registration=()=>new Promise(resolve=>{release=resolve});
  const receipt=h.receipt(notice({guest:false,tag:'push-test-555'}));
  await new Promise(setImmediate);h.state.pushEnabled=[];release(h.reg);await receipt;
  assert.equal(h.state.receipts.length,1,'Enrollment is rechecked after reading the registration');
  const display=h.host.handle({action:'test',scope:'bounties',lang:'en'});
  await new Promise(setImmediate);h.host.stop();release(h.reg);await display;
  assert.equal(h.state.native.length,0);
  await h.host.handle({action:'test',scope:'bounties',lang:'en'});
  assert.equal(h.state.native.length,0);
});

test('popup uses bounded text and fixed tracker navigation without focus theft or extra DOM cards',()=>{
  const h=harness(),focused=h.document.activeElement;
  const receive=data=>h.win.codexDesktop.receive({...h.host.snapshot(),popup:data});
  receive({scope:'unknown',tag:'one',title:'bad',body:'bad'});assert.equal(h.popup(),undefined);
  receive({scope:'bounties',tag:'one',title:'<img src=x>'.repeat(20),body:'<script>bad</script>'.repeat(30)});
  const popup=h.popup();assert.equal(popup.querySelector('strong').textContent.length,100);
  assert.equal(popup.querySelector('p').textContent.length,240);assert.equal(h.document.activeElement,focused);
  const seen=new Set();
  for(const locale of ['en',...languages]){
    h.state.lang=locale;receive({scope:'fissures',tag:'locale-'+locale,title:'Title',body:'Mission'});
    seen.add(popup.querySelector('[data-alert-open]').textContent+'|'+popup.querySelector('[data-alert-close]').textContent);
    assert.equal(popup.dir,locale==='ar'?'rtl':'ltr');
  }
  assert.equal(seen.size,languages.length+1);assert.equal(h.document.body.children.length,1);
  popup.querySelector('[data-alert-open]').click();
  assert.equal(h.state.route,'fissures');assert.equal(popup.hidden,true);
  receive({scope:'bounties',tag:'close',title:'Title',body:'Mission'});
  popup.querySelector('[data-alert-close]').click();assert.equal(popup.hidden,true);
  assert.equal(h.document.activeElement,focused);
});
