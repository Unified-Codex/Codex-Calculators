import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

// No browser subscription or provider is contacted. Exercise the actual parent
// controller with synthetic native state and explicit service responses.
const source=fs.readFileSync('js/push.js','utf8');
const controls=fs.readFileSync('js/push-controls.js','utf8');
const registry=fs.readFileSync('js/alert-tools.js','utf8');
const localAlerts=fs.readFileSync('js/alerts.js','utf8');
const catalog={};vm.runInNewContext(registry,{window:catalog});
vm.runInNewContext(fs.readFileSync('js/alert-words.js','utf8'),{window:catalog});
const localizedWords=locale=>(catalog.codexAlertWords[locale]||catalog.codexAlertWords.en).split('|');
const controlWords=localizedWords('en');
const scopes=Object.keys(catalog.codexAlertTools);
const storageKey='codex-mission-push-v1';
const endpoint='https://web.push.apple.com/synthetic-not-a-real-device';
const plain=value=>JSON.parse(JSON.stringify(value));
const savedFilters=filters=>Array.isArray(filters?.teshin)?{ok:true,teshin:true}:{ok:true};
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};

function harness(login='',configure=()=>{}){
  const initial={owner:login||'guest',token:'x'.repeat(43),endpoint,
    enabled:['bounties','arbitrations'],signature:'fixture',updated:Date.now()};
  const storage=new Map([[storageKey,JSON.stringify(initial)]]),events=new Map(),docEvents=new Map(),timers=new Map();
  let timerID=0;
  const state={alive:true,calls:[],transports:[],unsubscribes:0,subscriptions:0,prompts:0,badges:0,
    now:Date.now(),notifications:[],notificationReads:[]};
  class Clock extends Date{constructor(...args){super(...(args.length?args:[state.now]))}static now(){return state.now}}
  const record=()=>JSON.parse(storage.get(storageKey)||'null');
  const store=value=>value?storage.set(storageKey,JSON.stringify(value)):storage.delete(storageKey);
  const subscription=url=>({endpoint:url,toJSON:()=>({keys:{auth:'fixture',p256dh:'fixture'}}),
    async unsubscribe(){
      state.unsubscribes++;
      if(state.unsubscribe)return state.unsubscribe(this);
      if(state.native?.endpoint===url)state.native=null;
      return true;
    }});
  state.native=subscription(endpoint);
  const manager={
    getSubscription:async()=>state.getSubscription?state.getSubscription():state.native,
    subscribe:async()=>{
      state.subscriptions++;
      return state.native=subscription(endpoint+'-'+state.subscriptions);
    }
  };
  const notifications={permission:'granted',requestPermission:async()=>{state.prompts++;return notifications.permission='granted'}};
  const win={isSecureContext:true,Notification:notifications,PushManager:class{},codexAlertWords:{en:'fixture'},
    addEventListener(name,fn){if(!events.has(name))events.set(name,new Set());events.get(name).add(fn)},
    removeEventListener(name,fn){events.get(name)?.delete(fn)},matchMedia:()=>({matches:false})};
  let lock=Promise.resolve();
  const navigator={userAgent:'iPhone',platform:'iPhone',maxTouchPoints:5,userActivation:{isActive:true},
    clearAppBadge:async()=>{state.badges++},
    locks:{request(name,fn){assert.equal(name,storageKey);const result=lock.then(fn);lock=result.catch(()=>{});return result}},
    serviceWorker:{getRegistration:async()=>({active:{},pushManager:manager,
      getNotifications:async({tag})=>{state.notificationReads.push(tag);return state.notifications.filter(n=>n.tag===tag)}})}};
  const document={hidden:false,documentElement:{lang:'en'},
    addEventListener(name,fn){if(!docEvents.has(name))docEvents.set(name,new Set());docEvents.get(name).add(fn)},
    removeEventListener(name,fn){docEvents.get(name)?.delete(fn)}};
  const context=vm.createContext({window:win,parent:win,document,navigator,Notification:notifications,
    localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)},
    crypto:webcrypto,Response,AbortSignal,TextEncoder,Uint8Array,Intl,queueMicrotask,atob,btoa,Date:Clock,
    setTimeout(fn,delay=0){const id=++timerID;timers.set(id,{fn,at:state.now+delay});return id},clearTimeout:id=>timers.delete(id),
    fetch:async(url,options)=>{
      assert.equal(url,'https://codex-alerts.unified-codex.workers.dev/v1');
      assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
      const data=options.body?JSON.parse(options.body):{op:'key'};
      state.calls.push(data);
      state.transports.push({op:data.op,keepalive:options.keepalive,
        bytes:options.body?new TextEncoder().encode(options.body).byteLength:0});
      const reply=await state.respond?.(data);
      return reply||Response.json(data.op==='key'?{publicKey:Buffer.alloc(65,4).toString('base64url')}:
        data.op==='save'?savedFilters(data.filters):{ok:true,...(data.op==='test'&&data.delay===15?{delayed:true}:{})});
    }
  });
  vm.runInContext(registry,context);
  configure(win); // Trusted test fixture only, before the fixed controllers load.
  vm.runInContext(source,context);
  const host=win.codexPush.host(login,()=>state.update?.(),()=>state.alive);
  const idle=async()=>{await new Promise(setImmediate);await new Promise(setImmediate)};
  return {state,host,win,context,document,navigator,notifications,initial,record,store,subscription,timers,
    snapshot:()=>plain(host.snapshot()),ops:()=>state.calls.map(call=>call.op),
    idle,online(){for(const fn of events.get('online')||[])fn()},
    focus(){for(const fn of events.get('focus')||[])fn()},
    visibility(hidden){document.hidden=hidden;for(const fn of docEvents.get('visibilitychange')||[])fn()},
    async advance(ms){
      state.now+=ms;
      for(let n=0;n<20;n++){
        const next=[...timers].find(([,timer])=>timer.at<=state.now);
        if(!next)return;
        timers.delete(next[0]);next[1].fn();await idle();
      }
      assert.fail('unbounded explicit-test timer');
    }
  };
}

for(const op of ['test','delayedTest'])test(op+' releases controls after a stalled subscription lookup',async()=>{
  const h=harness(),reply=deferred();
  await h.idle();
  h.state.getSubscription=()=>reply.promise;
  const pending=h.host.handle({scope:'bounties',op});
  await h.idle();
  assert(h.snapshot().working);
  await h.advance(21000);
  assert(!h.snapshot().working);
  await pending;
  reply.resolve(h.state.native);await h.idle();
  assert.deepEqual(h.ops(),[]);
  assert.deepEqual(h.record(),h.initial);
  h.host.stop();
});

// Only model DOM behavior used by these controls. Real guest and opaque-frame
// interaction is also exercised by the browser regression gate.
function controlsHarness(h){
  class Element{
    constructor(tag){
      this.tag=tag;this.children=[];this.dataset={};this.attributes=new Map();
      this.textContent='';this.value='';this.hidden=this.disabled=this.checked=this.open=false;
    }
    append(...nodes){this.children.push(...nodes)}
    after(node){this.next=node}
    setAttribute(name,value){this.attributes.set(name,value)}
    getAttribute(name){return this.attributes.get(name)}
    click(){if(!this.disabled)this.onclick?.()}
  }
  const all=element=>[element,...element.children.flatMap(all)];
  h.document.createElement=tag=>new Element(tag);
  h.document.body=new Element('body');
  h.win.codexPreferences={readJSON:()=>null};
  vm.runInContext(controls,h.context);
  const requests=[],post=request=>requests.push(plain(request));
  // Direct UI checks capture requests; synchronization only runs when a test
  // explicitly advances the synthetic clock.
  h.win.codexPushControls.receive({enabled:[]},post);
  const box=new Element('div'),render=h.win.codexPushControls.bind(box,'bounties');
  const panel=box.next;
  const status=all(panel).find(el=>el.getAttribute('role')==='status');
  const syncStatus=all(panel).find(el=>el.dataset.pushSync==='bounties');
  const receive=(next=h.snapshot(),locale='en')=>{
    h.win.codexPushControls.receive(next,post);
    render(locale,localizedWords(locale));
  };
  receive();
  const toggle=all(panel).find(el=>el.tag==='button'&&el.textContent==='Enable on this device');
  return {panel,status,syncStatus,toggle,
    summary:panel.children[0],requests,receive,render,
    tracker(scope){
      const box=new Element('div'),render=h.win.codexPushControls.bind(box,scope),panel=box.next;
      return {panel,summary:panel.children[0],render,
        status:all(panel).find(el=>el.getAttribute('role')==='status'),
        syncStatus:all(panel).find(el=>el.dataset.pushSync===scope)};
    }};
}

// Connect the real calculator controls to the real host, like the private frame
// channel, while keeping subscriptions, API responses and time synthetic.
function connectedControls(h,prefs){
  const ui=controlsHarness(h),requests=[],jobs=new Set();
  h.win.codexPreferences.readJSON=key=>prefs.get(key)||null;
  const post=request=>{
    requests.push(plain(request));
    const job=h.host.handle(request);jobs.add(job);
    void job.then(()=>jobs.delete(job),()=>jobs.delete(job));
  };
  const receive=(next=h.snapshot())=>{
    h.win.codexPushControls.receive(next,post);
    ui.render('en',controlWords);
  };
  h.state.update=()=>receive();receive();
  return {...ui,requests,receive,
    change(key,value){prefs.set(key,value);h.win.codexPushControls.changed()},
    async settle(){
      await h.idle();
      for(let n=0;n<5&&jobs.size;n++){await Promise.all([...jobs]);await h.idle()}
      assert.equal(jobs.size,0,'control requests must settle');
    }
  };
}

const fissureKey='codex-fissure-favorites-v1';
const fissureFavorite=node=>({mode:0,node});
const fixtures={
  fissures:{key:fissureKey,prefs:nodes=>({nodes}),rows:[fissureFavorite('Hepit (Void)'),fissureFavorite('Ukko (Void)')]},
  bounties:{key:'codex-bounties-v1',prefs:rows=>rows,
    rows:[{board:'e',tier:'T1',mission:'Capture',search:'first'},{board:'e',tier:'T2',mission:'Rescue',search:'second'}]},
  arbitrations:{key:'codex-arbitrations-v1',prefs:favorites=>({favorites}),rows:['SolNode25','SolNode81']},
  teshin:{key:'codex-teshin-v1',prefs:favorites=>({favorites,sound:'void',volume:55}),rows:['umbra','kuva']},
  future:{key:'codex-alert-fixture-v1',prefs:items=>({items}),rows:[{id:'first'},{id:'second'}]}
};
// Extend only a trusted VM fixture before loading the consumers. There is no
// production API that lets a message or a preference register an alert tool.
function futureAdapter(win){
  win.codexAlertTools={...win.codexAlertTools,
    future:{key:fixtures.future.key,field:'items',title:controlWords.length,extraKeys:[]},
    unsupported:{key:'codex-unsupported-fixture-v1',field:null,title:controlWords.length+1,extraKeys:[]}};
  win.codexAlertAdapters={...win.codexAlertAdapters,future:{watch:[],
    sanitize:values=>Array.isArray(values)?values.filter(row=>typeof row?.id==='string').map(({id})=>({id})):[],
    monitor:(value,read,desktop)=>!!(Array.isArray(value?.items)&&value.items.length&&desktop)}};
}
const matrixScopes=[...scopes,'future'];
async function connectedFixture(scope,login){
  const h=harness(login,scope==='future'?futureAdapter:undefined),fixture=fixtures[scope];
  await h.idle();h.store({...h.initial,enabled:[scope]});
  const ui=connectedControls(h,new Map([[fixture.key,fixture.prefs([])]]));
  const view=scope==='bounties'?ui:ui.tracker(scope);
  await h.advance(801);await ui.settle();h.state.calls.length=0;
  return {h,ui,view,...fixture};
}

async function enrollmentFixture(login){
  const h=harness(login);
  h.store(null);h.state.native=null;h.notifications.permission='default';
  if(login)h.win.codexMemory={};
  await h.idle();
  const ui=connectedControls(h,new Map());
  assert(ui.toggle&&!ui.toggle.hidden&&!ui.toggle.disabled);
  return {h,ui};
}
test('a missed activation shows a retry without requesting permission or enrolling',async()=>{
  for(const login of ['','account-fixture']){
    const {h,ui}=await enrollmentFixture(login);
    h.navigator.userActivation.isActive=false;
    ui.toggle.click();await ui.settle();
    assert.equal(h.snapshot().notice,'retry');
    assert.equal(h.snapshot().enabling,'');
    assert.equal(ui.status.hidden,false);
    assert.match(ui.status.textContent,/again|retry/i);
    assert(!ui.toggle.disabled&&!ui.toggle.hidden);
    assert.equal(h.state.prompts+h.state.subscriptions,0);
    assert.deepEqual(h.ops(),[]);assert.equal(h.record(),null);
    h.host.stop();
  }
});
test('a late panel warm-up cannot erase the permission denial from an enable click',async()=>{
  for(const login of ['','account-fixture']){
    const {h,ui}=await enrollmentFixture(login),key=deferred();
    h.state.respond=data=>data.op==='key'?key.promise:undefined;
    ui.panel.open=true;ui.panel.ontoggle();await h.idle();
    assert.deepEqual(h.ops(),['key']);
    h.notifications.requestPermission=async()=>h.notifications.permission='denied';
    ui.toggle.click();await h.idle();
    const denied=ui.status.textContent;
    assert.equal(h.snapshot().notice,'permission');
    assert(!ui.status.hidden);assert.match(denied,/settings/i);
    key.resolve();await ui.settle();
    assert.equal(h.snapshot().notice,'permission');
    assert.equal(ui.status.textContent,denied);assert(!ui.status.hidden);
    assert(!ui.toggle.disabled&&!ui.toggle.hidden);
    assert.deepEqual(h.ops(),['key']);assert.equal(h.record(),null);
    h.host.stop();
  }
});
test('denied permission points phones to settings and desktop browsers to their site controls',async()=>{
  const h=harness();await h.idle();
  const {receive,status}=controlsHarness(h),messages=new Set();
  const denied={supported:true,enabled:[],notice:'permission',noticeScope:'bounties'};
  for(const locale of Object.keys(catalog.codexAlertWords)){
    receive({...denied,mobile:false,ios:false},locale);
    const desktop=localizedWords(locale)[2];
    assert.equal(status.textContent,desktop);assert(!status.hidden);
    for(const ios of [true,false]){
      receive({...denied,mobile:true,ios},locale);
      assert(!status.hidden&&status.textContent);
      assert.notEqual(status.textContent,desktop,locale+' mobile guidance must work without an address bar');
      if(locale==='en'){
        assert.match(status.textContent,/settings/i);
        assert.doesNotMatch(status.textContent,/address bar/i);
      }
      if(ios)messages.add(status.textContent);
    }
  }
  assert.equal(messages.size,11);
  h.host.stop();
});
test('dismissing the permission prompt keeps the enable button available',async()=>{
  for(const login of ['','account-fixture']){
    const {h,ui}=await enrollmentFixture(login);
    h.notifications.requestPermission=async()=>'default';
    ui.toggle.click();await ui.settle();
    assert.equal(h.snapshot().notice,'dismissed');
    assert(!ui.status.hidden);assert.equal(ui.status.textContent,controlWords[9]);
    assert(!ui.toggle.disabled&&!ui.toggle.hidden);
    assert.equal(h.record(),null);assert.deepEqual(h.ops(),[]);
    h.host.stop();
  }
});
test('stalled browser calls release the button and late replies cannot enroll a device',async()=>{
  for(const login of ['','account-fixture'])for(const step of ['permission','subscription']){
    const {h,ui}=await enrollmentFixture(login),entered=deferred(),reply=deferred();
    if(step==='permission'){
      h.notifications.requestPermission=async()=>{
        entered.resolve();return h.notifications.permission=await reply.promise;
      };
    }else{
      h.notifications.permission='granted';
      h.state.getSubscription=()=>{entered.resolve();return reply.promise};
    }
    ui.toggle.click();await entered.promise;
    assert(ui.toggle.disabled&&!ui.status.hidden);
    await h.advance(60000);await ui.settle();
    assert.equal(h.snapshot().notice,'retry');
    assert.equal(h.snapshot().enabling,'');assert.equal(h.snapshot().asking,false);
    assert(!ui.toggle.disabled&&!ui.toggle.hidden);
    const retry=ui.status.textContent;
    assert(!ui.status.hidden&&retry);
    reply.resolve(step==='permission'?'granted':null);await h.idle();
    assert.equal(ui.status.textContent,retry);
    assert.equal(h.state.subscriptions,0);assert.deepEqual(h.ops(),[]);assert.equal(h.record(),null);
    h.host.stop();
  }
});
test('enable shows the permission prompt, registration progress and confirmed enrollment in order',async()=>{
  for(const login of ['','account-fixture']){
    const {h,ui}=await enrollmentFixture(login);
    const permission=deferred(),saving=deferred(),saved=deferred();
    h.notifications.requestPermission=async()=>{
      h.state.prompts++;
      return h.notifications.permission=await permission.promise;
    };
    h.state.respond=data=>{
      if(data.op==='save'){saving.resolve();return saved.promise}
    };
    ui.toggle.click();await h.idle();
    assert.equal(h.snapshot().enabling,'bounties');assert.equal(h.snapshot().asking,true);
    assert.equal(ui.toggle.textContent,'Enabling…');assert(ui.toggle.disabled&&!ui.toggle.hidden);
    assert.equal(ui.toggle.getAttribute('aria-busy'),'true');
    assert.equal(ui.status.textContent,controlWords[8]);assert(!ui.status.hidden);
    ui.toggle.click();assert.equal(h.state.prompts,1);assert.equal(h.state.subscriptions,0);
    permission.resolve('granted');await saving.promise;
    assert.equal(h.snapshot().asking,false);assert.equal(h.snapshot().enabling,'bounties');
    assert.equal(ui.toggle.textContent,'Enabling…');assert(ui.toggle.disabled&&!ui.toggle.hidden);
    assert.equal(ui.status.textContent,'Registering this device…');assert(!ui.status.hidden);
    assert.deepEqual(h.snapshot().enabled,[],'the service has not confirmed this device yet');
    saved.resolve(Response.json({ok:true}));await ui.settle();
    assert.deepEqual(h.ops(),['key','save']);assert.equal(h.state.subscriptions,1);
    assert.equal(h.state.calls.at(-1).guest,!login);
    assert.equal(h.snapshot().enabling,'');assert.equal(h.snapshot().asking,false);
    assert.deepEqual(h.snapshot().enabled,['bounties']);
    assert.equal(ui.toggle.textContent,'Disable for this tracker');assert(!ui.toggle.hidden&&!ui.toggle.disabled);
    assert.equal(ui.toggle.getAttribute('aria-busy'),'false');
    await h.advance(801);await ui.settle();
    assert.match(ui.summary.textContent,/On$/);
    h.host.stop();
  }
});
test('migration opt-out needs the current enrollment, a gesture and a successful removal',async()=>{
  for(const login of ['','fixture-account']){
    const h=harness(login),request={scope:'fissures',op:'retire'};
    h.store({...h.initial,owner:'other-profile'});
    await h.host.handle(request);assert.equal(h.record().owner,'other-profile');
    h.store(h.initial);h.navigator.userActivation.isActive=false;await h.host.handle(request);
    assert.deepEqual(h.ops(),[]);assert.equal(h.state.unsubscribes,0);
    h.navigator.userActivation.isActive=true;
    h.state.respond=()=>Response.json({code:'unavailable'},{status:503});
    await h.host.handle(request);
    assert.equal(h.snapshot().pending,true);
    assert.deepEqual(h.ops(),['off']);assert.equal(h.state.unsubscribes,1);
    h.state.respond=undefined;h.online();await h.idle();
    assert.equal(h.record(),null);assert.deepEqual(h.ops(),['off','off']);
    assert.equal(h.state.unsubscribes,1);h.host.stop();
  }
});
test('the fixed registry has complete adapters, built-in routes and explicit localized titles',()=>{
  const tools=JSON.parse(fs.readFileSync('tools.json','utf8'));
  assert.deepEqual(Object.keys(catalog.codexAlertAdapters),scopes);
  assert(Object.isFrozen(catalog.codexAlertTools));assert(Object.isFrozen(catalog.codexAlertAdapters));
  for(const scope of scopes){
    const meta=catalog.codexAlertTools[scope],adapter=catalog.codexAlertAdapters[scope];
    assert(Object.hasOwn(tools,scope));assert.equal(meta.key,fixtures[scope].key);
    assert(Object.isFrozen(meta));assert(Object.isFrozen(meta.extraKeys));assert(Object.isFrozen(adapter));assert(Object.isFrozen(adapter.watch));
    assert.equal(typeof adapter.sanitize,'function');assert.equal(typeof adapter.monitor,'function');
    assert(Number.isInteger(meta.title)&&meta.title>=4);
    for(const text of Object.values(catalog.codexAlertWords))assert(text.split('|')[meta.title]?.trim(),scope+' title missing');
  }
});

test('Steel Path Honors sends only unique rotating reward IDs and clears them when unstarred',async()=>{
  const rewards=['umbra','kuva','kitgun','forma','zaw','endo','rifle','shotgun'];
  for(const login of ['','account-fixture']){
    const {h,ui,key,prefs}=await connectedFixture('teshin',login);
    ui.change(key,prefs(['unknown','umbra',null,{id:'kuva'},...rewards,'shotgun','__proto__']));
    await h.advance(801);await ui.settle();
    assert.deepEqual(h.state.calls.at(-1).filters,{teshin:rewards});
    ui.change(key,prefs([]));await h.advance(801);await ui.settle();
    assert.deepEqual(h.state.calls.at(-1).filters,{teshin:[]});
    h.host.stop();
  }
});

test('legacy save replies cannot confirm a mixed enrollment or an edit that includes Honors',async()=>{
  for(const login of ['','account-fixture']){
    const h=harness(login);await h.idle();
    const filters={bounties:[],arbitrations:['SolNode25'],teshin:['umbra']};
    const enable={scope:'teshin',op:'enable',lang:'en',filters};
    h.state.respond=()=>Response.json({ok:true});
    await h.host.handle(enable);
    assert.deepEqual(h.state.calls.at(-1).filters,filters);
    assert.deepEqual(h.snapshot().enabled,h.initial.enabled);
    assert.equal(h.record().unconfirmed,true);
    h.state.respond=undefined;await h.host.handle(enable);
    assert.deepEqual(h.snapshot().enabled,[...h.initial.enabled,'teshin']);
    const clear={...enable,op:'sync',filters:{...filters,teshin:[]}};
    h.state.respond=()=>Response.json({ok:true});await h.host.handle({...clear,syncId:1});
    assert.equal(h.snapshot().syncResult.ok,false);
    assert.equal(h.snapshot().syncResult.failure.reason,'ClientResponse');
    h.state.respond=undefined;await h.host.handle({...clear,syncId:2});
    assert.deepEqual(h.snapshot().syncResult,{id:2,ok:true});
    h.host.stop();
  }
});

test('unregistered scopes and registry entries without adapters cannot enroll or inherit bounty filters',async()=>{
  const h=harness('',futureAdapter);await h.idle();
  const value=[{mission:'Capture',tier:'T1'}];
  for(const scope of ['unsupported','other','__proto__','https://example.invalid/']){
    assert(!h.win.codexPush.names.includes(scope));
    assert.deepEqual(plain(h.win.codexPush.sanitize(scope,value)),[]);
    await h.host.handle({scope,op:'enable',filters:{[scope]:value}});
  }
  assert.deepEqual(h.ops(),[]);assert.deepEqual(h.record(),h.initial);h.host.stop();
});

test('local monitoring uses the same adapters while retaining each tracker audio and desktop rules',async()=>{
  const h=harness('',futureAdapter),values=new Map(),watchers=new Map(),enabled=new Set(),loaded=[];
  for(const scope of matrixScopes){
    const f=fixtures[scope],value=f.prefs(f.rows);
    if(scope!=='bounties')value.sound='';
    values.set(f.key,value);
  }
  values.set('codex-bounties-v1-audio',{sound:''});
  h.win.codexPreferences={readJSON:key=>values.get(key),watch:(key,fn)=>watchers.set(key,fn)};
  h.win.codexDesktop={enabled:scope=>enabled.has(scope)};
  h.win.codexPushControls={changed(){}};
  h.win.loadCodexTool=scope=>loaded.push(scope);
  vm.runInContext(localAlerts,h.context);await h.idle();assert.deepEqual(loaded,[]);
  for(const scope of matrixScopes){
    loaded.length=0;enabled.add(scope);watchers.get(fixtures[scope].key)();enabled.delete(scope);
    assert.deepEqual(loaded,[scope]);
  }
  loaded.length=0;
  const honors=fixtures.teshin.key;
  values.set(honors,{favorites:['unknown'],sound:'void'});watchers.get(honors)();
  assert.deepEqual(loaded,[],'Unrecognized rewards cannot start the monitor');
  values.set(honors,{favorites:['umbra']});watchers.get(honors)();
  assert.deepEqual(loaded,['teshin'],'A starred reward uses the default tone');
  values.set(honors,{favorites:[]});loaded.length=0;
  values.set(fissureKey,{nodes:fixtures.fissures.rows});
  watchers.get(fissureKey)();assert.equal(loaded.at(-1),'fissures','legacy fissure default tone remains active');
  values.set(fissureKey,{nodes:fixtures.fissures.rows,sound:''});loaded.length=0;
  values.set('codex-bounties-v1-audio',{sound:'orokin'});watchers.get('codex-bounties-v1-audio')();
  assert.deepEqual(loaded,['bounties']);values.set('codex-bounties-v1-audio',{sound:''});loaded.length=0;
  values.set('codex-arbitrations-v1',{favorites:['SolNode81'],sound:'',tones:[['SolNode81','sonar']]});
  watchers.get('codex-arbitrations-v1')();assert.deepEqual(loaded,['arbitrations']);h.host.stop();
});

test('failed favorite saves stay pending and recover on foreground or online without idle retries',async()=>{
  for(const status of [429,503,'network']){
    const h=harness();await h.idle();
    h.store({...h.initial,enabled:['fissures']});
    const first={nodes:[fissureFavorite('Hepit (Void)')]};
    const latest={nodes:[...first.nodes,fissureFavorite('Ukko (Void)')]};
    const ui=connectedControls(h,new Map([[fissureKey,first]]));
    await h.advance(801);await ui.settle();
    const signature=h.record().signature;
    h.state.calls.length=0;ui.requests.length=0;
    h.state.respond=()=>{
      if(status==='network')throw Error('private transport detail');
      return Response.json(status===429?{code:'limit',reason:'api',retryAfter:60}:{code:'unavailable'},{status});
    };
    ui.change(fissureKey,latest);await h.advance(801);await ui.settle();
    assert.deepEqual(h.ops(),['save']);assert.equal(h.record().signature,signature);
    assert.deepEqual(h.snapshot().enabled,['fissures']);assert.equal(h.snapshot().syncResult.ok,false);
    for(let n=0;n<5;n++)ui.receive();
    if(status===429){
      h.focus();await h.advance(801);await ui.settle();
      assert.deepEqual(h.ops(),['save'],'foreground must respect the API retry deadline');
    }
    await h.advance(60000);await ui.settle();
    assert.deepEqual(h.ops(),['save'],'a failed save must not create an idle retry loop');
    h.state.respond=undefined;
    if(status==='network')h.online();else h.focus();
    await h.advance(801);await ui.settle();
    assert.deepEqual(h.ops(),['save','save']);
    assert.deepEqual(h.state.calls.at(-1).filters.fissures,latest.nodes);
    assert.notEqual(h.record().signature,signature);assert.equal(h.snapshot().syncResult.ok,true);
    assert.equal(h.snapshot().notice,'','recovery clears its own synchronization failure');
    for(let n=0;n<10;n++)ui.receive();
    await h.advance(300000);await ui.settle();
    assert.deepEqual(h.ops(),['save','save'],'successful acknowledgement must end synchronization');
    assert(!ui.requests.some(r=>r.op==='test'||r.op==='delayedTest'));
    h.host.stop();
  }
});

test('a lost favorite-save reply cannot certify an edit back to the old selection, even after a reload',async()=>{
  for(const scope of matrixScopes)for(const login of ['','account-fixture']){
    const {h,ui,key,prefs,rows}=await connectedFixture(scope,login);
    let remote=[];
    h.state.respond=data=>{
      remote=data.filters[scope];
      throw Error('synthetic lost reply after acceptance');
    };
    ui.change(key,prefs(rows));await h.advance(801);await ui.settle();
    assert.deepEqual(remote,rows);assert.equal(h.snapshot().syncResult.ok,false);
    const disk=h.record();h.host.stop();
    const next=harness(login,scope==='future'?futureAdapter:undefined);await next.idle();next.store(disk);
    next.state.respond=data=>{remote=data.filters[scope]};
    const restored=connectedControls(next,new Map([[key,prefs([])]]));
    await next.advance(801);await restored.settle();
    assert.deepEqual(next.ops(),['save'],'an ambiguous write invalidates the signature shortcut');
    assert.deepEqual(remote,[]);assert.equal(next.snapshot().syncResult.ok,true);
    next.focus();await next.advance(801);await restored.settle();
    assert.deepEqual(next.ops(),['save'],'a confirmed write restores the normal weekly renewal policy');
    next.host.stop();
  }
});

test('successful HTTP status without a positive favorite acknowledgment leaves settings unconfirmed',async()=>{
  const {h,ui,key,prefs,rows}=await connectedFixture('arbitrations','');
  h.state.respond=()=>Response.json({ok:false});
  ui.change(key,prefs(rows));await h.advance(801);await ui.settle();
  assert.equal(h.snapshot().syncResult.ok,false);assert.equal(h.snapshot().syncResult.failure.reason,'ClientResponse');
  h.host.stop();
});

test('every enabled tracker exposes unconfirmed favorites independently of successful test receipts',async()=>{
  for(const login of ['', 'account-fixture']){
    const h=harness(login);await h.idle();h.store({...h.initial});
    const key='codex-arbitrations-v1',prefs=new Map([[key,{favorites:['SolNode25']}],['codex-bounties-v1',[]]]);
    const ui=connectedControls(h,prefs),arb=ui.tracker('arbitrations'),disabled=ui.tracker('fissures');
    const render=()=>arb.render('en',controlWords);
    render();await h.advance(801);await ui.settle();
    h.state.respond=data=>data.op==='test'?Response.json({ok:true,tag:'push-test-'+h.state.now}):undefined;
    await h.host.handle({scope:'arbitrations',op:'test'});
    await h.host.receipt({tool:'arbitrations',guest:!login,tag:'push-test-'+h.state.now,display:'submitted'});
    assert.equal(h.snapshot().notice,'received');
    h.state.respond=data=>data.op==='save'?Response.json({code:'unavailable',reason:'ServicePaused',
      endpoint,token:'private-fixture',detail:'private-fixture'},{status:503}):undefined;
    ui.change(key,{favorites:['SolNode25','SolNode81']});
    assert.match(arb.summary.textContent,/Saving favorites/);
    assert.match(ui.summary.textContent,/Saving favorites/);
    await h.advance(801);await ui.settle();render();
    assert.equal(h.snapshot().notice,'received','a settings failure must preserve the explicit test result');
    assert.deepEqual(h.snapshot().syncResult.failure,{status:503,code:'unavailable',reason:'ServicePaused'});
    for(const tracker of [ui,arb]){
      assert.match(tracker.summary.textContent,/Favorites not confirmed/);
      assert.match(tracker.syncStatus.textContent,/Favorite changes have not been confirmed for alerts/);
      assert.match(tracker.syncStatus.textContent,/unavailable · HTTP 503 · ServicePaused/);
      assert.equal(tracker.syncStatus.hidden,false);
    }
    assert.equal(disabled.syncStatus.hidden,true);
    assert.match(arb.status.textContent,/Test reached this device/);
    assert(!JSON.stringify(h.snapshot()).includes('private-fixture'));
    assert(!arb.syncStatus.textContent.includes(endpoint));
    const attempts=h.state.calls.filter(call=>call.op==='save').length;
    await h.advance(60000);await ui.settle();
    assert.equal(h.state.calls.filter(call=>call.op==='save').length,attempts);
    h.state.respond=data=>data.op==='test'?Response.json({ok:true,tag:'push-test-'+h.state.now}):undefined;
    await h.host.handle({scope:'arbitrations',op:'test'});render();
    assert.match(arb.status.textContent,/Test sent/);
    assert.match(arb.syncStatus.textContent,/not been confirmed/,'another successful test must not cover unsaved favorites');
    assert.equal(h.state.calls.filter(call=>call.op==='save').length,attempts);
    arb.panel.open=true;arb.panel.ontoggle();await h.advance(801);await ui.settle();render();
    assert.equal(h.snapshot().syncResult.ok,true);
    assert.deepEqual(h.state.calls.at(-1).filters.arbitrations,['SolNode25','SolNode81']);
    assert.equal(arb.syncStatus.hidden,true);assert.equal(arb.summary.textContent,'Alerts while closed · On');
    assert.match(arb.status.textContent,/Test sent/);
    assert.equal(ui.syncStatus.textContent,'Add a favorite to receive alerts.');
    h.host.stop();
  }
});

test('test success does not erase favorite-save rate limits or empty-favorite guidance',async()=>{
  const h=harness();await h.idle();h.store({...h.initial});
  const key='codex-arbitrations-v1',ui=connectedControls(h,new Map([[key,{favorites:[]}],['codex-bounties-v1',[]]]));
  const arb=ui.tracker('arbitrations');
  await h.advance(801);await ui.settle();
  h.state.respond=data=>data.op==='test'?Response.json({ok:true,tag:'push-test-'+h.state.now}):undefined;
  await h.host.handle({scope:'arbitrations',op:'test'});arb.render('en',controlWords);
  assert.match(arb.status.textContent,/Test sent/);
  assert.equal(arb.syncStatus.textContent,'Add a favorite to receive alerts.');
  h.state.respond=()=>Response.json({code:'limit',reason:'api',retryAfter:60},{status:429});
  ui.change(key,{favorites:['SolNode81']});await h.advance(801);await ui.settle();
  const failed=h.snapshot().syncResult;
  assert.equal(failed.ok,false);assert.equal(failed.failure.reason,'api');
  assert.match(arb.syncStatus.textContent,/Too many requests from this connection/);
  h.state.respond=data=>data.op==='test'?Response.json({ok:true,tag:'push-test-'+h.state.now}):undefined;
  await h.host.handle({scope:'arbitrations',op:'test'});
  const attempts=h.state.calls.filter(call=>call.op==='save').length;
  h.focus();await h.advance(801);await ui.settle();
  assert.equal(h.state.calls.filter(call=>call.op==='save').length,attempts,'a test cannot bypass the filter-save retry deadline');
  assert.match(arb.syncStatus.textContent,/not been confirmed/);
  await h.advance(60000);await ui.settle();
  assert.equal(h.state.calls.filter(call=>call.op==='save').length,attempts,'no idle retry after the deadline');
  h.focus();await h.advance(801);await ui.settle();
  assert.equal(h.state.calls.filter(call=>call.op==='save').length,attempts+1);
  assert.equal(arb.syncStatus.hidden,true);h.host.stop();
});

test('active API retry deadlines remain visible even with an older independent sync failure',async()=>{
  for(const scope of matrixScopes)for(const login of ['','account-fixture'])
    for(const prior of [null,{status:503,code:'unavailable'},{status:429,code:'limit',reason:'api',retryAfter:1}]){
    const {h,ui,view,key,prefs,rows}=await connectedFixture(scope,login);
    if(prior){
      h.state.respond=()=>Response.json(prior,{status:prior.status});
      ui.change(key,prefs(rows.slice(0,1)));await h.advance(801);await ui.settle();await h.advance(1001);
    }
    h.state.respond=()=>Response.json({code:'limit',reason:'api',retryAfter:60},{status:429});
    await h.host.handle({scope,op:'test'});
    const deadline=h.snapshot().failure.retryAt,attempts=h.state.calls.filter(call=>call.op==='save').length;
    h.state.respond=undefined;ui.change(key,prefs(rows));
    await h.advance(801);await ui.settle();
    assert(h.state.now<deadline);
    assert.equal(h.state.calls.filter(call=>call.op==='save').length,attempts,'check both independent retry deadlines');
    assert.match(view.summary.textContent,/Favorites not confirmed/,'a blocked save must not claim it is still saving');
    assert.match(view.syncStatus.textContent,/Too many requests from this connection/);
    await h.advance(60000);await ui.settle();
    assert.equal(h.state.calls.filter(call=>call.op==='save').length,attempts,'the deadline alone cannot trigger a retry');
    h.focus();await h.advance(801);await ui.settle();
    assert.equal(h.state.calls.filter(call=>call.op==='save').length,attempts+1);h.host.stop();
  }
});

test('bounded settings saves request keepalive using the UTF-8 byte limit',async()=>{
  const h=harness();await h.idle();h.store({...h.initial,enabled:['bounties']});
  const save=(search,syncId)=>h.host.handle({scope:'bounties',op:'sync',syncId,lang:'en',
    filters:{bounties:[{mission:'fixture',tier:'fixture',search}]}});
  await save('',1);
  assert.equal(h.state.transports.at(-1).keepalive,true);
  const available=49152-h.state.transports.at(-1).bytes;
  const unicode='é'.repeat(Math.floor(available/2))+(available%2?'a':'');
  await save(unicode,2);
  assert.equal(h.state.transports.at(-1).bytes,49152);
  assert.equal(h.state.transports.at(-1).keepalive,true);
  assert(JSON.stringify(h.state.calls.at(-1)).length<49152,'Unicode code units are not the request byte count');
  h.state.respond=()=>Response.json({code:'payload'},{status:413});
  const before=h.state.calls.length;
  await save(unicode+'é',3);
  assert.equal(h.state.transports.at(-1).bytes,49154);
  assert.equal(h.state.transports.at(-1).keepalive,false,'oversized settings retain the ordinary request path');
  assert.equal(h.state.calls.at(-1).filters.bounties[0].search,unicode+'é');
  assert.equal(h.state.calls.length,before+1,'a rejected request is not resent');
  assert.equal(h.snapshot().syncResult.failure.status,413);
  h.state.respond=undefined;await h.host.handle({scope:'bounties',op:'test'});
  assert.equal(h.state.transports.at(-1).op,'test');assert.equal(h.state.transports.at(-1).keepalive,false);
  await h.host.handle({scope:'bounties',op:'allOff'});
  assert.equal(h.state.transports.at(-1).op,'off');assert.equal(h.state.transports.at(-1).keepalive,true);h.host.stop();
});

test('a keepalive transport rejection preserves pending favorites without resending',async()=>{
  const h=harness();await h.idle();h.store({...h.initial,enabled:['arbitrations']});
  h.state.respond=()=>{throw TypeError('synthetic keepalive budget')};
  await h.host.handle({scope:'arbitrations',op:'sync',syncId:1,lang:'en',filters:{arbitrations:['SolNode81']}});
  assert.deepEqual(h.ops(),['save']);assert.equal(h.state.transports[0].keepalive,true);
  assert.deepEqual(h.snapshot().syncResult,{id:1,ok:false,failure:{code:'unavailable',reason:'ClientNetwork'}});
  assert.equal(h.record().signature,h.initial.signature);h.host.stop();
});

test('favorite-save status is localized and clears only for the acknowledged revision',async()=>{
  const h=harness();await h.idle();h.store({...h.initial,enabled:['arbitrations']});
  const key='codex-arbitrations-v1',ui=connectedControls(h,new Map([[key,{favorites:[]}]])),arb=ui.tracker('arbitrations');
  const locales=['en','es','pt','fr','ru','de','it','pl','zh','ja','ar'],saving=new Set(),failed=new Set();
  for(const locale of locales){arb.render(locale,controlWords);saving.add(arb.summary.textContent.split(' · ')[1])}
  assert.equal(saving.size,locales.length);await h.advance(801);await ui.settle();
  h.state.respond=()=>Response.json({code:'unavailable',reason:'private-fixture'},{status:503});
  ui.change(key,{favorites:['SolNode25']});await h.advance(801);await ui.settle();
  for(const locale of locales){
    arb.render(locale,controlWords);failed.add(arb.syncStatus.textContent);
    assert.equal(arb.syncStatus.hidden,false);assert(!arb.syncStatus.textContent.includes('private-fixture'));
  }
  assert.equal(failed.size,locales.length);
  const entered=deferred(),response=deferred();
  h.state.respond=()=>{entered.resolve();return response.promise};
  ui.change(key,{favorites:['SolNode25','SolNode81']});await h.advance(801);await entered.promise;
  ui.change(key,{favorites:['SolNode81']});
  response.resolve(Response.json({ok:true}));await ui.settle();arb.render('en',controlWords);
  assert.match(arb.summary.textContent,/Saving favorites/,'an old successful save must not claim the latest edit is ready');
  h.state.respond=undefined;await h.advance(801);await ui.settle();
  assert.deepEqual(h.state.calls.at(-1).filters.arbitrations,['SolNode81']);
  assert.equal(arb.summary.textContent,'Alerts while closed · On');assert.equal(arb.syncStatus.hidden,true);h.host.stop();
});

test('hidden favorites waiting behind a test flush as soon as the test finishes',async()=>{
  for(const scope of matrixScopes)for(const login of ['', 'account-fixture'])for(const op of ['test','delayedTest']){
    const {h,ui,key,prefs,rows}=await connectedFixture(scope,login);
    const entered=deferred(),response=deferred();
    h.state.respond=data=>{if(data.op==='test'){entered.resolve();return response.promise}};
    ui.change(key,prefs(rows));
    const testing=h.host.handle({scope,op});await entered.promise;h.visibility(true);
    assert.deepEqual(h.ops(),['test']);
    response.resolve(Response.json({ok:true,tag:'push-test-'+h.state.now,...(op==='delayedTest'?{delayed:true}:{})}));
    await testing;await ui.settle();
    assert.deepEqual(h.ops(),['test','save'],'hidden favorites must not wait for another debounce timer');
    assert.deepEqual(h.state.calls.at(-1).filters,{[scope]:rows});
    assert.equal(h.state.calls.at(-1).guest,!login);assert.equal(h.state.transports.at(-1).keepalive,true);
    assert.equal(h.snapshot().syncResult.ok,true);assert.equal(h.timers.size,0);h.host.stop();
  }
});

test('a newer hidden favorite revision flushes immediately after an older save',async()=>{
  for(const scope of matrixScopes)for(const login of ['','account-fixture'])for(const status of [200,503]){
    const {h,ui,key,prefs,rows}=await connectedFixture(scope,login);
    const entered=deferred(),response=deferred();let held=true;
    h.state.respond=()=>{if(held){held=false;entered.resolve();return response.promise}};
    ui.change(key,prefs(rows.slice(0,1)));await h.advance(801);await entered.promise;
    ui.change(key,prefs(rows));h.visibility(true);
    response.resolve(Response.json(status===200?savedFilters(h.state.calls.at(-1).filters):{code:'unavailable'},{status}));await ui.settle();
    assert.deepEqual(h.ops(),['save','save']);
    assert.deepEqual(h.state.calls.at(-1).filters,{[scope]:rows});assert.equal(h.state.calls.at(-1).guest,!login);
    assert.equal(h.snapshot().syncResult.ok,true);assert.equal(h.timers.size,0);
    h.host.stop();
  }
});

test('hidden save failures remain visible without an automatic retry loop',async()=>{
  for(const scope of matrixScopes)for(const login of ['','account-fixture']){
    const {h,ui,view,key,prefs,rows}=await connectedFixture(scope,login);
    h.state.respond=data=>data.op==='save'?Response.json({code:'unavailable'},{status:503}):Response.json({ok:true,tag:'push-test-'+h.state.now});
    ui.change(key,prefs(rows));h.visibility(true);await ui.settle();
    assert.deepEqual(h.ops(),['save']);assert.equal(h.timers.size,0);
    assert.match(view.summary.textContent,/Favorites not confirmed/);
    await h.host.handle({scope,op:'test'});view.render('en',['Desktop','Test']);
    assert.match(view.status.textContent,/Test sent/);assert.match(view.syncStatus.textContent,/not been confirmed/);
    for(let n=0;n<5;n++){ui.receive();await ui.settle()}
    await h.advance(60000);await ui.settle();assert.deepEqual(h.ops(),['save','test']);h.host.stop();
  }
});

test('favorites changed during first enrollment reconcile for guest and account owners',async()=>{
  for(const scope of matrixScopes)for(const login of ['','codex-alerts-fixture']){
    const h=harness(login,scope==='future'?futureAdapter:undefined);await h.idle();h.store(null);
    const {key,prefs,rows}=fixtures[scope],first=rows.slice(0,1);
    const ui=connectedControls(h,new Map([[key,prefs(first)]])),entered=deferred(),response=deferred();
    h.state.respond=data=>{assert.equal(data.op,'save');entered.resolve();return response.promise};
    const enrolling=h.host.handle({scope,op:'enable',lang:'en',filters:{[scope]:first}});
    await entered.promise;assert.equal(h.snapshot().working,true);
    assert.deepEqual(h.state.calls.at(-1).quiet,[0,0],'legacy Workers receive the neutral compatibility value');
    ui.change(key,prefs(rows));
    response.resolve(Response.json(savedFilters(h.state.calls.at(-1).filters)));await enrolling;
    h.state.respond=undefined;await h.advance(801);await ui.settle();
    assert.deepEqual(h.ops(),['save','save']);
    assert.deepEqual(h.state.calls.at(-1).filters,{[scope]:rows});
    assert.equal(h.state.calls.at(-1).guest,!login);assert.deepEqual(h.snapshot().enabled,[scope]);
    assert.equal(ui.requests.length,1);assert.equal(ui.requests[0].op,'sync');
    assert.deepEqual(h.snapshot().syncResult,{id:ui.requests[0].syncId,ok:true});
    await h.advance(60000);await ui.settle();assert.deepEqual(h.ops(),['save','save']);h.host.stop();
  }
});

test('an acknowledgement covers only the favorite revision actually saved',async()=>{
  const h=harness();await h.idle();h.store({...h.initial,enabled:['fissures']});
  const nodes=[fissureFavorite('Hepit (Void)')],ui=connectedControls(h,new Map([[fissureKey,{nodes}]]));
  await h.advance(801);await ui.settle();
  const entered=deferred(),response=deferred();
  h.state.respond=()=>{entered.resolve();return response.promise};
  ui.change(fissureKey,{nodes:[...nodes,fissureFavorite('Ukko (Void)')]});
  await h.advance(801);await entered.promise;
  const sending=ui.requests.at(-1).syncId;
  const latest={nodes:[...nodes,fissureFavorite('Ukko (Void)'),fissureFavorite('Teshub (Void)')]};
  ui.change(fissureKey,latest);
  ui.receive({...h.snapshot(),syncResult:{id:sending-1,ok:true}});
  response.resolve(Response.json({ok:true}));await ui.settle();
  h.state.respond=undefined;await h.advance(801);await ui.settle();
  assert.equal(h.state.calls.filter(r=>r.op==='save').length,3);
  assert.deepEqual(h.state.calls.at(-1).filters.fissures,latest.nodes);
  assert(h.snapshot().syncResult.id>sending);assert.equal(h.snapshot().syncResult.ok,true);
  await h.advance(60000);await ui.settle();assert.equal(h.state.calls.length,3);h.host.stop();
});

test('a sync rejected during another action retries once after that action finishes',async()=>{
  const h=harness();await h.idle();h.store({...h.initial,enabled:['fissures']});
  const first={nodes:[fissureFavorite('Hepit (Void)')]},latest={nodes:[...first.nodes,fissureFavorite('Ukko (Void)')]};
  const ui=connectedControls(h,new Map([[fissureKey,first]]));await h.advance(801);await ui.settle();
  const entered=deferred(),response=deferred();
  h.state.respond=()=>{entered.resolve();return response.promise};
  // A channel message can reach the host before its busy snapshot reaches the
  // calculator. Drop only that first update to exercise the real rejection.
  const update=h.state.update;h.state.update=()=>{h.state.update=update};
  const testing=h.host.handle({scope:'fissures',op:'test'});
  await entered.promise;ui.change(fissureKey,latest);await h.advance(801);await ui.settle();
  assert.equal(h.snapshot().syncResult.ok,false);assert.equal(h.snapshot().working,true);
  response.resolve(Response.json({ok:true}));await testing;h.state.respond=undefined;
  await h.advance(801);await ui.settle();
  assert.deepEqual(h.state.calls.at(-1).filters.fissures,latest.nodes);
  assert.equal(h.state.calls.length,3);assert.equal(h.snapshot().syncResult.ok,true);
  await h.advance(60000);await ui.settle();assert.equal(h.state.calls.length,3);h.host.stop();
});

test('foreground reconciliation accepts a fresh signature without a network save',async()=>{
  const h=harness();await h.idle();h.store({...h.initial,enabled:['fissures']});
  const ui=connectedControls(h,new Map([[fissureKey,{nodes:[fissureFavorite('Hepit (Void)')]}]]));
  await h.advance(801);await ui.settle();
  const first=h.snapshot().syncResult.id;
  h.focus();h.visibility(true);h.visibility(false);await h.advance(801);await ui.settle();
  assert.deepEqual(h.ops(),['save']);assert(h.snapshot().syncResult.id>first);assert.equal(h.snapshot().syncResult.ok,true);
  for(let n=0;n<10;n++)ui.receive();
  await h.advance(60000);await ui.settle();assert.deepEqual(h.ops(),['save']);h.host.stop();
});

test('synchronization acknowledges only bounded request IDs and keeps explicit test failures visible',async()=>{
  const h=harness();await h.idle();
  const sync={scope:'bounties',op:'sync',lang:'en',filters:{bounties:[],arbitrations:[]}};
  await h.host.handle({...sync,syncId:1});
  assert.deepEqual(h.snapshot().syncResult,{id:1,ok:true});
  for(const syncId of [0,-1,1.5,1e9+1,Infinity,'1',endpoint]){
    await h.host.handle({...sync,syncId});
    assert.deepEqual(h.snapshot().syncResult,{id:1,ok:true});
  }
  h.state.respond=()=>Response.json({code:'limit',reason:'delivery',retryAfter:3600},{status:429});
  await h.host.handle({scope:'bounties',op:'test'});
  const failure=h.snapshot().failure;
  assert.equal(h.snapshot().notice,'limit');
  h.state.respond=undefined;
  await h.host.handle({...sync,syncId:2});
  assert.deepEqual(h.ops(),['save','test'],'an unchanged signature must not call save');
  assert.deepEqual(h.snapshot().syncResult,{id:2,ok:true});
  assert.equal(h.snapshot().notice,'limit');assert.deepEqual(h.snapshot().failure,failure);
  await h.host.handle({...sync,syncId:3,filters:{bounties:[],arbitrations:['SolNode25']}});
  assert.deepEqual(h.ops(),['save','test','save']);
  assert.equal(h.snapshot().notice,'limit');assert.deepEqual(h.snapshot().failure,failure);
  assert.deepEqual(h.snapshot().syncResult,{id:3,ok:true});h.host.stop();
});

test('fixed rate limits render distinct localized messages with bounded private-safe retry details',async()=>{
  const h=harness();await h.idle();const ui=controlsHarness(h);
  const locales=['en','es','pt','fr','ru','de','it','pl','zh','ja','ar'],english=new Set();
  for(const reason of ['api','cooldown','delivery','edits','devices']){
    h.state.respond=()=>Response.json({code:'limit',reason,retryAfter:60,endpoint,token:h.initial.token},{status:429});
    await h.host.handle({scope:'bounties',op:'test'});
    const snapshot=h.snapshot();
    assert.deepEqual(snapshot.failure,{status:429,code:'limit',reason,retryAfter:60,retryAt:h.state.now+60000});
    assert.equal(h.win.codexPush.errorDetail(snapshot.failure),'');
    let en;
    for(const locale of locales){
      ui.receive(snapshot,locale);
      const expected=h.win.codexPush.limitMessage(snapshot.failure,locale);
      assert.equal(ui.status.textContent,expected);assert.equal(ui.status.hidden,false);
      const time=new Intl.DateTimeFormat(locale,{timeStyle:'medium'}).format(h.state.now+60000);
      assert(expected.includes(time));assert(!expected.includes('undefined'));
      assert(!expected.includes(endpoint));assert(!expected.includes(h.initial.token));
      if(locale==='en'){en=expected;english.add(expected)}else assert.notEqual(expected,en);
    }
    assert.equal(h.win.codexPush.limitMessage(snapshot.failure,'unknown-locale'),en);
    assert(!JSON.stringify(snapshot).includes(endpoint));assert(!JSON.stringify(snapshot).includes(h.initial.token));
  }
  assert.equal(english.size,5,'each fixed limit must describe its actual cause');
  for(const retryAfter of [1,86400,0,-1,86401,Infinity,'60',endpoint]){
    h.state.respond=()=>Response.json({code:'limit',reason:'api',retryAfter},{status:429});
    await h.host.handle({scope:'bounties',op:'test'});
    const detail=h.snapshot().failure,valid=Number.isInteger(retryAfter)&&retryAfter>0&&retryAfter<=86400;
    assert.equal(detail.retryAfter,valid?retryAfter:undefined);
    assert.equal(detail.retryAt,valid?h.state.now+retryAfter*1000:undefined);
  }
  for(const retryAt of [0,-1,h.state.now+86400001,Infinity,'60',endpoint,{url:endpoint}]){
    h.state.respond=()=>Response.json({code:'limit',reason:'api',retryAt},{status:429});
    await h.host.handle({scope:'bounties',op:'test'});
    assert.deepEqual(h.snapshot().failure,{status:429,code:'limit',reason:'api'});
    assert.equal(h.win.codexPush.limitMessage(h.snapshot().failure,'en'),'Too many requests from this connection.');
  }
  h.state.respond=()=>Response.json({code:'limit',reason:endpoint,retryAfter:60,body:h.initial.token},{status:429});
  await h.host.handle({scope:'bounties',op:'test'});
  assert.deepEqual(h.snapshot().failure,{status:429,code:'limit'});
  assert.equal(h.win.codexPush.limitMessage(h.snapshot().failure,'en'),'');
  ui.receive();assert(!/minute/i.test(ui.status.textContent),'unknown limits cannot promise a one-minute recovery');
  assert(!ui.status.textContent.includes(endpoint));h.host.stop();
});

test('explicit immediate and delayed tests use current enrollment',async()=>{
  for(const scope of matrixScopes)for(const login of ['','account-fixture'])for(const op of ['test','delayedTest']){
    const h=harness(login,scope==='future'?futureAdapter:undefined);await h.idle();
    const enrollment={...h.initial,enabled:[scope]};h.store(enrollment);
    await h.host.handle({scope,op});
    assert.deepEqual(h.ops(),['test']);
    assert.equal(h.state.calls[0].delay,op==='delayedTest'?15:undefined);
    assert.equal(h.snapshot().notice,op==='delayedTest'?'queued':'sent');
    assert.deepEqual(h.record(),enrollment);
    assert.equal(h.state.subscriptions+h.state.unsubscribes+h.state.prompts,0);h.host.stop();
  }
});

test('404 and 410 retire the whole enrollment and require explicit opt-in without resending',async()=>{
  for(const status of [404,410])for(const login of ['','codex-alerts-fixture']){
    const h=harness(login);await h.idle();
    h.state.respond=data=>data.op==='test'?Response.json({code:'subscription'},{status}):undefined;
    await h.host.handle({scope:'bounties',op:'test'});
    assert.deepEqual(h.ops(),['test']);assert.equal(h.record(),null);
    assert.deepEqual(h.snapshot().enabled,[]);assert.equal(h.snapshot().notice,'expired');
    assert.equal(h.state.unsubscribes,1);assert.equal(h.state.subscriptions,0);
    await h.host.handle({scope:'bounties',op:'test'});
    assert.deepEqual(h.ops(),['test'],'expired tests must not retry automatically');
    await h.host.handle({scope:'bounties',op:'enable',lang:'en',filters:{bounties:[]}});
    assert.deepEqual(h.ops(),['test','key','save']);
    assert.equal(h.state.subscriptions,1);assert.deepEqual(h.snapshot().enabled,['bounties']);
    assert.equal(h.state.calls.at(-1).guest,!login);
  }
});

test('service failures preserve enrollment and expose only fixed public diagnostics',async()=>{
  const cases=[
    [502,{code:'vapid',reason:'BadJwtToken'},'service','vapid · HTTP 502 · BadJwtToken'],
    [502,{code:'vapid',reason:'VapidPkHashMismatch'},'service','vapid · HTTP 502 · VapidPkHashMismatch'],
    [502,{code:'payload',reason:'BadWebPushRequest'},'service','payload · HTTP 502 · BadWebPushRequest'],
    [502,{code:'provider'},'service','provider · HTTP 502'],
    [503,{code:'unavailable',reason:'ServiceUnavailable'},'service','unavailable · HTTP 503 · ServiceUnavailable'],
    [429,{code:'limit',reason:'TooManyRequests'},'limit','limit · HTTP 429 · TooManyRequests'],
    [403,{},'service','HTTP 403'],
    [502,{code:endpoint,reason:'BadJwtToken '+endpoint,body:'x'.repeat(43)},'service','HTTP 502']
  ];
  for(const [status,body,notice,detail] of cases){
    const h=harness();await h.idle();
    h.state.respond=()=>Response.json(body,{status});
    await h.host.handle({scope:'bounties',op:'test'});
    assert.deepEqual(h.record(),h.initial);assert.deepEqual(h.ops(),['test']);
    assert.equal(h.snapshot().notice,notice);
    assert.equal(h.win.codexPush.errorDetail(h.snapshot().failure),detail);
    assert.equal(h.state.subscriptions+h.state.unsubscribes,0);
    const snapshot=JSON.stringify(h.snapshot());
    assert(!snapshot.includes(endpoint));assert(!snapshot.includes(h.initial.token));
    h.host.stop();
  }
  for(const malformed of [false,true]){
    const h=harness();await h.idle();
    const privateMessage='private transport detail '+endpoint+' '+h.initial.token;
    h.state.respond=()=>{if(malformed)return new Response(privateMessage);throw new TypeError(privateMessage)};
    await h.host.handle({scope:'bounties',op:'test'});
    assert.equal(h.snapshot().notice,'service');assert.deepEqual(h.record(),h.initial);
    assert.deepEqual(h.ops(),['test']);assert.equal(h.state.unsubscribes,0);
    const reason=malformed?'ClientResponse':'ClientNetwork';
    assert.deepEqual(h.snapshot().failure,{code:'unavailable',reason});
    assert.equal(h.win.codexPush.errorDetail(h.snapshot().failure),'unavailable · '+reason);
    const exposed=JSON.stringify(h.snapshot());
    assert(!exposed.includes(endpoint));assert(!exposed.includes(h.initial.token));assert(!exposed.includes('private transport detail'));
    await h.advance(600000);h.focus();await h.advance(0);
    assert.deepEqual(h.ops(),['test'],'classified failures must not automatically resend');h.host.stop();
  }
  const h=harness();await h.idle();
  h.state.respond=()=>new Response(endpoint+' '+h.initial.token,{status:502});
  await h.host.handle({scope:'bounties',op:'test'});
  assert.deepEqual(h.snapshot().failure,{status:502},'non-JSON HTTP failures retain their actual status');
  assert.equal(h.win.codexPush.errorDetail(h.snapshot().failure),'HTTP 502');
  assert.deepEqual(h.record(),h.initial);assert.deepEqual(h.ops(),['test']);h.host.stop();
});

test('fixed failure stages cross the host boundary without private text or unrelated retry metadata',async()=>{
  const stages=['ClientNetwork','ClientResponse','ServicePaused','ApiLimiter','Dispatch','DispatchOverloaded','SenderPrepare','ProviderTransport'];
  for(const reason of stages){
    const h=harness();await h.idle();const ui=controlsHarness(h);
    h.state.respond=()=>Response.json({code:'unavailable',reason,endpoint,token:h.initial.token,
      message:'private upstream body',retryAfter:60,retryAt:h.state.now+60000},{status:503});
    await h.host.handle({scope:'bounties',op:'test'});
    const failure={status:503,code:'unavailable',reason};
    assert.deepEqual(h.snapshot().failure,failure);
    const detail='unavailable · HTTP 503 · '+reason;
    assert.equal(h.win.codexPush.errorDetail(failure),detail);
    assert.equal(h.win.codexPush.limitMessage(failure,'en'),'');
    ui.receive();assert(ui.status.textContent.endsWith('('+detail+')'));
    const exposed=JSON.stringify(h.snapshot())+ui.status.textContent;
    assert(!exposed.includes(endpoint));assert(!exposed.includes(h.initial.token));assert(!exposed.includes('private upstream body'));
    assert.deepEqual(h.record(),h.initial);assert.deepEqual(h.ops(),['test']);
    assert.equal(h.state.subscriptions+h.state.unsubscribes+h.state.prompts,0);h.host.stop();
  }
  for(const reason of [endpoint,'ClientNetwork '+endpoint,'private upstream body',{message:endpoint},['ClientNetwork'],null]){
    const h=harness();await h.idle();
    h.state.respond=()=>Response.json({code:endpoint,reason,status:200,message:h.initial.token,
      retryAfter:60,retryAt:h.state.now+60000},{status:502});
    await h.host.handle({scope:'bounties',op:'test'});
    assert.deepEqual(h.snapshot().failure,{status:502});
    assert.equal(h.win.codexPush.errorDetail(h.snapshot().failure),'HTTP 502');
    assert.deepEqual(h.record(),h.initial);assert.deepEqual(h.ops(),['test']);h.host.stop();
  }
});

test('missing or replaced native subscriptions are retired before sending a test',async()=>{
  for(const changed of [false,true]){
    const h=harness();await h.idle();
    h.state.native=changed?h.subscription(endpoint+'-replacement'):null;
    await h.host.handle({scope:'bounties',op:'delayedTest'});
    assert.deepEqual(h.ops(),['off']);assert.equal(h.record(),null);
    assert.equal(h.snapshot().notice,'expired');assert.equal(h.state.unsubscribes,0);
    assert.equal(h.state.native?.endpoint,changed?endpoint+'-replacement':undefined);
  }
});

test('revoked permission removes enrollment without requesting permission or sending a test',async()=>{
  for(const permission of ['denied','default']){
    const h=harness();await h.idle();h.notifications.permission=permission;
    await h.host.handle({scope:'bounties',op:'test'});
    assert.deepEqual(h.ops(),['off']);assert.equal(h.record(),null);
    assert.equal(h.snapshot().notice,'permission');assert.equal(h.state.prompts,0);
  }
  const h=harness();await h.idle();h.navigator.userActivation.isActive=false;
  await h.host.handle({scope:'bounties',op:'test'});
  assert.deepEqual(h.ops(),[]);assert.deepEqual(h.record(),h.initial);
});

test('late test responses cannot retire another profile or a renewed endpoint',async()=>{
  for(const switched of [false,true]){
    const h=harness();await h.idle();
    const entered=deferred(),response=deferred();
    h.state.respond=data=>{assert.equal(data.op,'test');entered.resolve();return response.promise};
    const testing=h.host.handle({scope:'bounties',op:'test'});
    await entered.promise;
    const replacement={...h.initial,endpoint:endpoint+'-new',
      ...(switched?{owner:'different-profile',token:'y'.repeat(43)}:{})};
    h.store(replacement);h.state.native=h.subscription(replacement.endpoint);
    response.resolve(Response.json({code:'subscription'},{status:410}));
    await testing;
    assert.deepEqual(h.record(),replacement);assert.equal(h.state.unsubscribes,0);
    assert.deepEqual(h.ops(),['test']);
  }
  const h=harness();await h.idle();
  const entered=deferred(),response=deferred();
  h.state.respond=()=>{entered.resolve();return response.promise};
  const testing=h.host.handle({scope:'bounties',op:'test'});
  await entered.promise;h.state.alive=false;h.host.stop();
  response.resolve(Response.json({code:'subscription'},{status:410}));await testing;
  assert.deepEqual(h.record(),h.initial);assert.equal(h.state.unsubscribes,0);
});

async function heldSettingsSave({op='sync',renew=false,first=false,locks=true}={}){
  const h=harness('signed-in-fixture');await h.idle();
  if(!locks)h.navigator.locks=undefined;
  if(first)h.store(null);
  if(renew)h.state.native=h.subscription(endpoint+'-renewed');
  const entered=deferred(),response=deferred();
  h.state.respond=data=>{if(data.op==='save'){entered.resolve();return response.promise}};
  const request={scope:'arbitrations',op,lang:'en',syncId:1,filters:{bounties:[],arbitrations:['SolNode43']}};
  const saving=h.host.handle(request);
  await entered.promise;
  return {h,request,async confirm(){response.resolve(Response.json({ok:true}));await saving}};
}

test('a remount or interrupted sign-out during a favorite save keeps existing alerts enrolled',async()=>{
  for(const remount of [true,false]){
    const {h,request,confirm}=await heldSettingsSave();
    if(remount)h.host.stop();else h.state.alive=false;
    await confirm();
    assert.deepEqual(h.ops(),['save']);assert.equal(h.state.unsubscribes,0);
    assert.equal(h.record().owner,h.initial.owner);assert.equal(h.record().token,h.initial.token);
    assert.deepEqual(h.record().enabled,h.initial.enabled);
    h.state.alive=true;
    const next=remount?h.win.codexPush.host(h.initial.owner,()=>{},()=>true):h.host;
    await next.handle({...request,syncId:2});
    assert.deepEqual(h.ops(),['save'],'the exact acknowledged settings need no repeated save');
    await next.handle({...request,syncId:3,filters:{bounties:[],arbitrations:['SolNode81']}});
    assert.deepEqual(h.ops(),['save','save']);assert.deepEqual(h.state.calls.at(-1).filters.arbitrations,['SolNode81']);
    next.stop();
  }
});
test('a confirmed tracker disable survives host replacement without removing other trackers',async()=>{
  const {h,confirm}=await heldSettingsSave({op:'disable'});
  h.host.stop();await confirm();
  assert.deepEqual(h.ops(),['save']);assert.equal(h.state.unsubscribes,0);
  assert.deepEqual(h.record().enabled,['bounties']);
});
test('explicit sign-out retires the same enrollment even during an in-flight endpoint renewal',async()=>{
  for(const renew of [false,true]){
    const {h,confirm}=await heldSettingsSave({renew});
    h.state.alive=false;h.host.stop();
    const logout=h.win.codexPush.logout(h.initial.owner);
    await confirm();await logout;
    assert.deepEqual(h.ops(),['save','off']);
    assert.equal(h.state.calls[1].endpoint,h.state.calls[0].endpoint);
    assert.equal(h.state.unsubscribes,1);assert.equal(h.record(),null);
  }
});
test('a confirmed logout survives navigation while its device lock is still queued',async()=>{
  for(const mode of ['save','renew','first']){
    const {h,confirm}=await heldSettingsSave({first:mode==='first',op:mode==='first'?'enable':'sync',renew:mode==='renew'});
    // The signing-out tab can navigate after 1.5 s. Simulate losing its
    // queued lock entirely while the original tab still receives the reply.
    const lost=deferred();h.navigator.locks.request=()=>lost.promise;
    const closing=h.win.codexPush.logout(h.initial.owner);
    const marker={owner:h.initial.owner,token:h.state.calls[0].token,endpoint:h.state.calls[0].endpoint,pending:true};
    assert.deepEqual(h.record(),marker,'cleanup intent must be synchronous');
    await h.advance(1501);lost.resolve();await closing;
    await confirm();assert.deepEqual(h.record(),marker,'a late save must not revive the profile');
    h.host.stop();
    const next=harness('other-account');next.store(marker);next.state.native=next.subscription(marker.endpoint);
    await next.idle();
    assert.deepEqual(next.ops(),['off']);assert.equal(next.state.calls[0].endpoint,marker.endpoint);
    assert.equal(next.state.unsubscribes,1);assert.equal(next.record(),null);next.host.stop();
  }
});
test('sign-out leaves another session and guest alerts untouched',async()=>{
  for(const login of ['','other-account']){
    const h=harness(login);await h.idle();
    for(const owner of ['signed-in-fixture','','guest'])await h.win.codexPush.logout(owner);
    assert.deepEqual(h.record(),h.initial);assert.deepEqual(h.ops(),[]);
    assert.equal(h.state.unsubscribes,0);h.host.stop();
  }
});
test('late acknowledgements and queued sign-out cannot replace or retire a different enrollment',async()=>{
  for(const switched of [false,true]){
    const {h,confirm}=await heldSettingsSave();
    h.host.stop();
    const logout=h.win.codexPush.logout(h.initial.owner);
    const replacement={...h.initial,owner:switched?'other-account':h.initial.owner,token:'y'.repeat(43)};
    h.store(replacement);await confirm();await logout;
    assert.deepEqual(h.ops(),['save']);assert.equal(h.state.unsubscribes,0);
    assert.deepEqual(h.record(),replacement);
  }
});
test('a save cannot undo removal without Web Locks or retain an abandoned first enrollment',async()=>{
  for(const mode of ['save','renew','first']){
    const first=mode==='first';
    const {h,confirm}=await heldSettingsSave({first,op:first?'enable':'sync',renew:mode==='renew',locks:false});
    h.host.stop();
    if(!first)await h.win.codexPush.logout(h.initial.owner);
    await confirm();
    assert.deepEqual(h.ops(),['save','off']);assert.equal(h.state.unsubscribes,1);
    assert.equal(h.record(),null);
  }
});

test('reconnecting during initial enrollment cannot undo its confirmation behind the same device lock',async()=>{
  for(const login of ['','account-fixture']){
    const h=harness(login);await h.idle();h.store(null);
    const entered=deferred(),response=deferred();
    h.state.respond=data=>{if(data.op==='save'){entered.resolve();return response.promise}};
    const enabling=h.host.handle({scope:'arbitrations',op:'enable',lang:'en',filters:{arbitrations:['SolNode81']}});
    await entered.promise;assert.equal(h.record().pending,true);h.online();
    response.resolve(Response.json({ok:true}));await enabling;await h.idle();
    assert.deepEqual(h.ops(),['save']);assert.deepEqual(h.snapshot().enabled,['arbitrations']);
    assert.equal(h.state.unsubscribes,0);h.host.stop();
  }
});

test('an invalid success body cannot claim a test was sent or a device was removed',async()=>{
  const h=harness();await h.idle();
  h.state.respond=()=>Response.json({});
  await h.host.handle({scope:'arbitrations',op:'test'});
  assert.equal(h.snapshot().notice,'service');assert.equal(h.snapshot().failure.reason,'ClientResponse');
  await h.host.handle({scope:'arbitrations',op:'allOff'});
  assert.equal(h.snapshot().pending,true);assert.equal(h.snapshot().failure.reason,'ClientResponse');
  h.state.respond=undefined;h.online();await h.idle();
  assert.equal(h.record(),null);assert.deepEqual(h.ops(),['test','off','off']);h.host.stop();
});

test('a stalled native opt-out releases the controls and stays pending until cleanup succeeds',async()=>{
  for(const method of ['getSubscription','unsubscribe']){
    const h=harness(),blocked=deferred();await h.idle();
    h.state[method]=()=>blocked.promise;
    const pending=h.host.handle({scope:'bounties',op:'allOff'});
    await h.idle();
    assert(h.snapshot().working);
    await h.advance(21000);assert(!h.snapshot().working);await pending;
    assert.equal(h.record().pending,true);
    assert.deepEqual(h.snapshot().enabled,[]);
    delete h.state[method];h.online();await h.idle();
    assert.equal(h.record(),null);
    const attempts=h.state.unsubscribes;
    blocked.resolve(h.subscription(endpoint));await h.idle();
    assert.equal(h.state.unsubscribes,attempts);
    assert.equal(h.state.subscriptions,0);
    h.host.stop();
  }
});
test('cleanup does not unsubscribe a replacement that appears while native state is being read',async()=>{
  const h=harness();await h.idle();
  const nativeRead=deferred(),release=deferred();let reads=0;
  h.state.getSubscription=()=>++reads===1?h.state.native:(nativeRead.resolve(),release.promise);
  h.state.respond=()=>Response.json({code:'subscription'},{status:410});
  const testing=h.host.handle({scope:'bounties',op:'test'});
  await nativeRead.promise;
  const replacement={...h.initial,owner:'different-profile',token:'y'.repeat(43),endpoint:endpoint+'-new'};
  h.store(replacement);h.state.native=h.subscription(replacement.endpoint);
  release.resolve(h.subscription(endpoint));await testing;
  assert.deepEqual(h.record(),replacement);assert.equal(h.state.unsubscribes,0);
  assert.notEqual(h.snapshot().notice,'expired');
});

test('unsubscribe false clears absent/replaced subscriptions but keeps a matching one pending',async()=>{
  for(const replacement of [null,endpoint+'-replacement']){
    const h=harness();await h.idle();
    h.state.respond=()=>Response.json({code:'subscription'},{status:410});
    h.state.unsubscribe=()=>{h.state.native=replacement?h.subscription(replacement):null;return false};
    await h.host.handle({scope:'bounties',op:'test'});
    assert.equal(h.record(),null);assert.equal(h.snapshot().notice,'expired');
    assert.equal(h.state.native?.endpoint,replacement||undefined);
    assert.deepEqual(h.ops(),['test']);
  }
  const h=harness();await h.idle();
  h.state.respond=()=>Response.json({code:'subscription'},{status:410});
  h.state.unsubscribe=()=>false;
  await h.host.handle({scope:'bounties',op:'test'});
  assert.equal(h.record().pending,true);assert.equal(h.record().expired,true);
  assert.deepEqual(h.snapshot().enabled,[]);assert.equal(h.snapshot().pending,true);
  h.state.unsubscribe=undefined;h.online();await h.idle();
  assert.equal(h.record(),null);assert.deepEqual(h.ops(),['test']);
  assert.equal(h.state.subscriptions,0,'cleanup must never silently enroll again');
});

test('all supported languages render recovery and device-receipt messages and sanitize diagnostics',async()=>{
  const h=harness();await h.idle();
  const {receive,status,summary}=controlsHarness(h);
  const locales=['en','es','pt','fr','ru','de','it','pl','zh','ja','ar'];
  const seen=new Map();
  for(const notice of ['expired','service','permission','sent','received','displayFailed','testExpired','unconfirmed'])for(const locale of locales){
    receive({supported:true,enabled:notice==='service'?['bounties']:[],
      notice,noticeScope:'bounties',failure:{code:'vapid',reason:'BadJwtToken'}},locale);
    assert.equal(status.hidden,false);assert(status.textContent.endsWith('(vapid · BadJwtToken)'));
    assert(!status.textContent.includes('undefined'));assert(status.textContent.length>35);
    if(locale==='en')seen.set(notice,status.textContent);
    else assert.notEqual(status.textContent,seen.get(notice),locale+' needs its own message');
    if(notice==='service')assert(summary.textContent.includes(' · '));
  }
  receive({supported:true,enabled:['bounties'],notice:'service',noticeScope:'bounties',
    failure:{code:endpoint,reason:'BadJwtToken '+endpoint,status:502}});
  assert(status.textContent.endsWith('(HTTP 502)'));assert(!status.textContent.includes(endpoint));
});

test('all locales explain cross-device alert refresh only for account profiles',async()=>{
  const h=harness();await h.idle();
  const ui=controlsHarness(h),translated=new Set();
  for(const locale of ['en','es','pt','fr','ru','de','it','pl','zh','ja','ar']){
    delete h.win.codexMemory;ui.receive(h.snapshot(),locale);
    const guest=ui.panel.children[1].textContent;
    h.win.codexMemory={};ui.receive(h.snapshot(),locale);
    const signed=ui.panel.children[1].textContent;
    assert(signed.startsWith(guest+' '));
    const note=signed.slice(guest.length+1);
    assert(note.includes('Unified Tools'));
    translated.add(note);
  }
  assert.equal(translated.size,11);
});

test('guest and account devices clear legacy schedules on normal sync without sharing timezone or re-enrolling',async()=>{
  for(const login of ['','account-fixture'])for(const hours of [[240,0],[0,0]]){
    const {h,ui}=await connectedFixture('bounties',login);
    const current=h.record();
    assert(!Object.hasOwn(current,'quiet'));
    h.store({...current,quiet:hours});
    assert(!Object.hasOwn(h.snapshot(),'quiet'));
    await h.host.handle({scope:'bounties',op:'quiet',quiet:[10,20]});
    assert.deepEqual(h.ops(),[]);
    h.focus();await h.advance(801);await ui.settle();
    assert.deepEqual(h.ops(),['save']);
    const save=h.state.calls[0];
    assert.deepEqual(save.quiet,[0,0]);
    assert.equal(save.zone,'UTC');assert.equal(save.guest,!login);
    assert.equal(save.token,current.token);assert.equal(save.endpoint,current.endpoint);
    assert(ui.requests.every(r=>!Object.hasOwn(r,'quiet')&&!Object.hasOwn(r,'zone')));
    assert(!Object.hasOwn(h.record(),'quiet'));assert(!Object.hasOwn(h.record(),'zone'));
    h.focus();await h.advance(801);await ui.settle();
    assert.deepEqual(h.ops(),['save'],'confirmed legacy migration is not repeated');
    assert.equal(h.state.prompts+h.state.subscriptions+h.state.unsubscribes,0);
    h.host.stop();
  }
});

test('failed legacy settings cleanup retries on reconnect and preserves the enrollment',async()=>{
  for(const login of ['','account-fixture']){
    const {h,ui}=await connectedFixture('arbitrations',login);
    const current=h.record();
    h.store({...current,quiet:[1200,420]});
    h.state.respond=()=>Response.json({},{status:503});
    h.focus();await h.advance(801);await ui.settle();
    assert.equal(h.record().unconfirmed,true);
    assert.deepEqual(h.snapshot().enabled,['arbitrations']);
    h.state.respond=undefined;h.online();await h.advance(801);await ui.settle();
    assert.deepEqual(h.ops(),['save','save']);
    for(const save of h.state.calls)assert.deepEqual(save.quiet,[0,0]);
    assert.equal(h.record().token,current.token);
    assert(!Object.hasOwn(h.record(),'quiet'));assert(!h.record().unconfirmed);
    h.host.stop();
  }
});

test('remote acceptance alone does not claim device receipt; exact submitted receipt does',async()=>{
  for(const login of ['','signed-in-fixture']){
    const h=harness(login);await h.idle();const tag='push-test-'+h.state.now;
    h.state.respond=()=>Response.json({ok:true,tag});
    await h.host.handle({scope:'bounties',op:'test'});
    assert.equal(h.snapshot().notice,'sent');assert.equal(h.record().test.tag,tag);
    const receipt={tag,tool:'bounties',guest:!login,display:'submitted'};
    for(const changed of [{tag:tag+'1'},{tool:'arbitrations'},{guest:!!login},{display:'invented'}]){
      assert.equal(h.host.receipt({...receipt,...changed}),false);
      assert.equal(h.snapshot().notice,'sent');
    }
    assert.equal(h.host.receipt({...receipt,display:'failed'}),false);
    assert.equal(h.snapshot().notice,'displayFailed');
    assert.equal(h.host.receipt(receipt),true);
    assert.equal(h.snapshot().notice,'received');assert.equal(h.record().test.state,'received');
    assert.equal(h.host.receipt(receipt),false,'one receipt must not replay sound');
    await h.advance(90000);
    assert.deepEqual(h.ops(),['test']);assert.equal(h.state.notificationReads.length,0);
    const exposed=JSON.stringify(h.snapshot());
    assert(!exposed.includes(endpoint));assert(!exposed.includes(h.initial.token));assert(!exposed.includes(tag));
    h.host.stop();
  }
});

test('locked delayed test resumes once and a matching native notification confirms receipt',async()=>{
  const h=harness('signed-in-fixture');await h.idle();const tag='push-test-'+h.state.now;
  h.state.respond=()=>Response.json({ok:true,delayed:true,tag});
  await h.host.handle({scope:'bounties',op:'delayedTest'});
  h.visibility(true);await h.advance(45000);
  assert.deepEqual(h.ops(),['test']);assert.equal(h.state.notificationReads.length,0);
  h.state.notifications=[{tag,data:{tool:'bounties',guest:false}}];
  h.visibility(false);h.focus();h.focus();await h.advance(0);
  assert.equal(h.snapshot().notice,'received');assert.deepEqual(h.state.notificationReads,[tag]);
  assert.deepEqual(h.ops(),['test'],'positive local evidence needs no status request');
  const next=h.win.codexPush.host('signed-in-fixture',()=>{},()=>true);
  assert.equal(next.snapshot().notice,'received','a reload retains only the short-lived local result');
  next.stop();h.host.stop();
});

test('delayed-test provider failure is read on return with safe diagnostics and no resend',async()=>{
  for(const [code,reason] of [['vapid','BadJwtToken'],['unavailable','ProviderTransport']]){
    const h=harness();await h.idle();const tag='push-test-'+h.state.now;
    h.state.respond=data=>Response.json(data.op==='test'?{ok:true,delayed:true,tag}:
      {ok:true,tag,state:'failed',code,reason,private:endpoint,token:h.initial.token,retryAfter:60});
    await h.host.handle({scope:'bounties',op:'delayedTest'});
    h.visibility(true);await h.advance(45000);h.visibility(false);await h.advance(0);
    assert.deepEqual(h.ops(),['test','testStatus']);assert.equal(h.state.calls.at(-1).tag,tag);
    assert.equal(h.snapshot().notice,'service');assert.deepEqual(h.snapshot().failure,{code,reason});
    assert.equal(h.win.codexPush.errorDetail(h.snapshot().failure),code+' · '+reason);
    assert.equal(h.record().enabled.length,2);assert.equal(h.state.unsubscribes,0);
    const saved=JSON.stringify(h.record().test);
    assert(!saved.includes(endpoint));assert(!saved.includes(h.initial.token));
    await h.advance(600000);h.focus();await h.advance(0);
    assert.deepEqual(h.ops(),['test','testStatus'],'no idle polling or automatic resend');h.host.stop();
  }
});

test('unknown or expired delayed outcomes do not claim native delivery or retire enrollment',async()=>{
  for(const state of ['expired','unknown']){
    const h=harness();await h.idle();const tag='push-test-'+h.state.now;
    h.state.respond=data=>Response.json(data.op==='test'?{ok:true,delayed:true,tag}:{ok:true,tag,state});
    await h.host.handle({scope:'bounties',op:'delayedTest'});await h.advance(20000);
    assert.equal(h.snapshot().notice,state==='expired'?'testExpired':'unconfirmed');
    assert.deepEqual(h.ops(),['test','testStatus']);assert.equal(h.state.unsubscribes,0);h.host.stop();
  }
});

test('explicit test observation is bounded and never queries notification history',async()=>{
  const h=harness();await h.idle();const tag='push-test-'+h.state.now;
  h.state.respond=data=>Response.json(data.op==='test'?{ok:true,delayed:true,tag}:{ok:true,tag,state:'queued'});
  await h.host.handle({scope:'bounties',op:'delayedTest'});
  for(const ms of [20000,20000,45000])await h.advance(ms);
  assert.equal(h.snapshot().notice,'unconfirmed');assert.deepEqual(h.state.notificationReads,[tag,tag,tag]);
  assert.deepEqual(h.ops(),['test','testStatus','testStatus','testStatus']);
  await h.advance(500000);h.focus();await h.advance(0);
  assert.equal(h.state.calls.length,4);assert.equal(h.timers.size,0);h.host.stop();
});

test('stale test-status replies cannot overwrite a new profile, test or stopped host',async()=>{
  for(const changed of ['owner','test','stop']){
    const h=harness();await h.idle();const tag='push-test-'+h.state.now;
    const entered=deferred(),response=deferred();
    h.state.respond=data=>data.op==='test'?Response.json({ok:true,delayed:true,tag}):
      (entered.resolve(),response.promise);
    await h.host.handle({scope:'bounties',op:'delayedTest'});
    await h.advance(20000);await entered.promise;
    const replacement=changed==='owner'?{...h.initial,owner:'other',token:'y'.repeat(43)}:
      {...h.record(),test:{...h.record().test,tag:tag+'1'}};
    if(changed==='stop')h.host.stop();else h.store(replacement);
    response.resolve(Response.json({ok:true,tag,state:'failed',code:'vapid'}));await h.idle();
    assert.notEqual(h.snapshot().notice,'service');
    if(changed!=='stop')assert.deepEqual(h.record(),replacement);
    assert.equal(h.state.unsubscribes,0);h.host.stop();
  }
});

test('a receipt faster than the test API waits for its exact tag without losing preview',async()=>{
  const h=harness();await h.idle();const tag='push-test-'+h.state.now;
  const entered=deferred(),response=deferred();
  h.state.respond=()=>{entered.resolve();return response.promise};
  const request=h.host.handle({scope:'bounties',op:'test'});await entered.promise;
  const receipt={tag,tool:'bounties',guest:true,display:'submitted'};
  const old=h.host.receipt({...receipt,tag:'push-test-'+(h.state.now-40000)});
  const arrived=h.host.receipt(receipt);
  assert.equal(typeof arrived.then,'function');assert.notEqual(h.snapshot().notice,'received');
  response.resolve(Response.json({ok:true,tag}));await request;
  assert.equal(await old,false);assert.equal(await arrived,true);
  assert.equal(h.snapshot().notice,'received');assert.equal(h.host.receipt(receipt),false);h.host.stop();
});

test('a sibling receipt updates shared status without consuming the initiating preview',async()=>{
  const h=harness('account-fixture');await h.idle();const tag='push-test-'+h.state.now;
  h.state.respond=()=>Response.json({ok:true,tag});
  await h.host.handle({scope:'bounties',op:'test'});
  const sibling=h.win.codexPush.host('account-fixture',()=>{},()=>true);
  const receipt={tag,tool:'bounties',guest:false,display:'submitted'};
  assert.equal(sibling.receipt(receipt),false);
  assert.equal(h.snapshot().notice,'received','stale local sent text must not mask shared receipt');
  assert.equal(h.host.receipt(receipt),true);assert.equal(h.host.receipt(receipt),false);
  assert.equal(h.host.receipt({...receipt,display:'failed'}),false);
  assert.equal(h.snapshot().notice,'received','late failure must not downgrade confirmed receipt');
  sibling.stop();h.host.stop();
});

test('settings saved during a receipt preserve the latest local test result',async()=>{
  const h=harness();await h.idle();const tag='push-test-'+h.state.now;
  h.state.respond=()=>Response.json({ok:true,tag});
  await h.host.handle({scope:'bounties',op:'test'});
  const entered=deferred(),response=deferred();
  h.state.respond=data=>{assert.equal(data.op,'save');entered.resolve();return response.promise};
  const saving=h.host.handle({scope:'bounties',op:'sync',lang:'en',filters:{bounties:[],arbitrations:[]}});
  await entered.promise;
  assert.equal(h.host.receipt({tag,tool:'bounties',guest:true,display:'submitted'}),true);
  response.resolve(Response.json({ok:true}));await saving;
  assert.equal(h.record().test.state,'received');assert.equal(h.snapshot().notice,'received');h.host.stop();
});

test('concurrent observers share one bounded check slot and cannot rewind its result',async()=>{
  const h=harness();await h.idle();const tag='push-test-'+h.state.now;
  const entered=deferred(),response=deferred();
  h.state.respond=data=>data.op==='test'?Response.json({ok:true,delayed:true,tag}):(entered.resolve(),response.promise);
  await h.host.handle({scope:'bounties',op:'delayedTest'});
  const sibling=h.win.codexPush.host('',()=>{},()=>true);await h.idle();
  await h.advance(20000);await entered.promise;
  assert.deepEqual(h.ops(),['test','testStatus']);
  response.resolve(Response.json({ok:true,tag,state:'sent'}));await h.idle();
  assert.equal(h.record().test.checks,1);assert.equal(h.record().test.state,'sent');
  assert.deepEqual(h.ops(),['test','testStatus'],'sibling must not reuse the completed observation slot');
  sibling.stop();h.host.stop();
});

test('a temporarily unavailable worker cannot cancel an enrollment during sync or testing',async()=>{
  for(const login of ['','account'])for(const op of ['sync','test','delayedTest']){
    for(const registration of [undefined,{active:null},{active:{}}]){
      const h=harness(login);
      await h.idle();
      const get=h.navigator.serviceWorker.getRegistration;
      h.navigator.serviceWorker.getRegistration=async()=>registration;
      const sync={scope:'bounties',op:'sync',syncId:1,lang:'en',filters:{bounties:[],arbitrations:[]}};
      await h.host.handle({...sync,op});
      assert.deepEqual(h.ops(),[],'No opt-out or delivery without a functioning manager');
      assert.deepEqual(h.record(),h.initial);
      if(op==='sync')assert.equal(h.snapshot().syncResult.ok,false);
      else assert.equal(h.snapshot().notice,'error');
      h.navigator.serviceWorker.getRegistration=get;
      await h.host.handle({...sync,syncId:2});
      assert.deepEqual(h.ops(),['save']);
      assert.equal(h.snapshot().syncResult.ok,true);
      assert.equal(h.state.subscriptions,0);
      h.host.stop();
    }
  }
});

test('renewed native subscriptions persist the new endpoint without carrying the old test',async()=>{
  for(const replacement of [true,false]){
    const h=harness();await h.idle();const tag='push-test-'+h.state.now;
    h.state.respond=data=>data.op==='test'?Response.json({ok:true,tag}):undefined;
    await h.host.handle({scope:'bounties',op:'test'});
    h.state.native=replacement?h.subscription(endpoint+'-renewed'):null;
    await h.host.handle({scope:'bounties',op:replacement?'sync':'enable',lang:'en',filters:{bounties:[],arbitrations:[]}});
    assert.equal(h.record().endpoint,h.state.native.endpoint);
    assert.notEqual(h.record().endpoint,endpoint);assert.equal(h.record().test,undefined);
    assert.equal(h.state.calls.at(-1).endpoint,h.state.native.endpoint);
    assert.equal(h.state.subscriptions,replacement?0:1);h.host.stop();
  }
});
