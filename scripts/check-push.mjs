import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

// No browser subscription or provider is contacted. Exercise the actual parent
// controller with synthetic native state and explicit service responses.
const source=fs.readFileSync('js/push.js','utf8');
const controls=fs.readFileSync('js/push-controls.js','utf8');
const storageKey='codex-mission-push-v1';
const endpoint='https://web.push.apple.com/synthetic-not-a-real-device';
const plain=value=>JSON.parse(JSON.stringify(value));
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};

function harness(login=''){
  const initial={owner:login||'guest',token:'x'.repeat(43),endpoint,quiet:[240,0],
    enabled:['bounties','arbitrations'],signature:'fixture',updated:Date.now()};
  const storage=new Map([[storageKey,JSON.stringify(initial)]]),events=new Map();
  const state={alive:true,calls:[],unsubscribes:0,subscriptions:0,prompts:0,badges:0};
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
    serviceWorker:{getRegistration:async()=>({active:{},pushManager:manager})}};
  const document={hidden:false,documentElement:{lang:'en'},addEventListener(){}};
  const context=vm.createContext({window:win,parent:win,document,navigator,Notification:notifications,
    localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)},
    crypto:webcrypto,Response,AbortSignal,TextEncoder,Uint8Array,Intl,queueMicrotask,atob,btoa,setTimeout,clearTimeout,
    fetch:async(url,options)=>{
      assert.equal(url,'https://codex-alerts.unified-codex.workers.dev/v1');
      assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
      const data=options.body?JSON.parse(options.body):{op:'key'};
      state.calls.push(data);
      const reply=await state.respond?.(data);
      return reply||Response.json(data.op==='key'?{publicKey:Buffer.alloc(65,4).toString('base64url')}:
        {ok:true,...(data.op==='test'&&data.delay===15?{delayed:true}:{})});
    }
  });
  vm.runInContext(source,context);
  const host=win.codexPush.host(login,()=>{},()=>state.alive);
  return {state,host,win,context,document,navigator,notifications,initial,record,store,subscription,
    snapshot:()=>plain(host.snapshot()),ops:()=>state.calls.map(call=>call.op),
    async idle(){await new Promise(setImmediate);await lock;await new Promise(setImmediate)},
    online(){for(const fn of events.get('online')||[])fn()}
  };
}

// Only model DOM behavior used by these controls. Real guest and opaque-frame
// dialog interaction is also exercised by the browser regression gate.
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
    showModal(){this.open=true}
    close(){this.open=false}
    focus(){h.document.activeElement=this}
    click(){if(!this.disabled)this.onclick?.()}
    get valueAsNumber(){
      const match=/^(\d{2}):(\d{2})$/.exec(this.value);
      return match&&Number(match[1])<24&&Number(match[2])<60?
        (Number(match[1])*60+Number(match[2]))*60000:NaN;
    }
  }
  const all=element=>[element,...element.children.flatMap(all)];
  h.document.createElement=tag=>new Element(tag);
  h.document.body=new Element('body');
  h.win.codexPreferences={readJSON:()=>null};
  vm.runInContext(controls,h.context);
  const requests=[],post=request=>requests.push(plain(request));
  // Seed a known empty model so these tests do not schedule the independent
  // first-render favorite synchronization timer.
  h.win.codexPushControls.receive({enabled:[]},post);
  const box=new Element('div'),render=h.win.codexPushControls.bind(box,'bounties');
  const panel=box.next,dialog=h.document.body.children.find(el=>el.dataset.pushQuiet==='bounties');
  const quiet=all(panel).find(el=>el.getAttribute('aria-haspopup')==='dialog');
  const useQuiet=all(dialog).find(el=>el.type==='checkbox');
  const [from,to]=all(dialog).filter(el=>el.type==='time');
  const [cancel,save]=all(dialog).filter(el=>el.tag==='button');
  const status=all(panel).find(el=>el.getAttribute('role')==='status');
  const invalid=all(dialog).find(el=>el.getAttribute('role')==='alert');
  const times=all(dialog).find(el=>el.className==='push-quiet-times');
  const receive=(next=h.snapshot(),locale='en')=>{
    h.win.codexPushControls.receive(next,post);
    render(locale,['Desktop','Test','Permission','','','','','','','','Local error']);
  };
  receive();
  return {panel,dialog,quiet,useQuiet,from,to,cancel,save,status,invalid,times,
    summary:panel.children[0],requests,receive,render};
}

test('explicit immediate and delayed tests use current enrollment and bypass device quiet hours',async()=>{
  for(const op of ['test','delayedTest']){
    const h=harness();await h.idle();
    await h.host.handle({scope:'bounties',op});
    assert.deepEqual(h.ops(),['test']);
    assert.equal(h.state.calls[0].delay,op==='delayedTest'?15:undefined);
    assert.equal(h.snapshot().notice,op==='delayedTest'?'queued':'sent');
    assert.deepEqual(h.record(),h.initial);
    assert.equal(h.state.subscriptions+h.state.unsubscribes+h.state.prompts,0);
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
    [502,{code:'vapid',reason:'BadJwtToken'},'service','vapid: BadJwtToken'],
    [502,{code:'vapid',reason:'VapidPkHashMismatch'},'service','vapid: VapidPkHashMismatch'],
    [502,{code:'payload',reason:'BadWebPushRequest'},'service','payload: BadWebPushRequest'],
    [502,{code:'provider'},'service','provider'],
    [503,{code:'unavailable',reason:'ServiceUnavailable'},'service','unavailable: ServiceUnavailable'],
    [429,{code:'limit',reason:'TooManyRequests'},'limit','limit: TooManyRequests'],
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
  }
  for(const malformed of [false,true]){
    const h=harness();await h.idle();
    h.state.respond=()=>{if(malformed)return new Response('not JSON');throw new TypeError('network detail must stay private')};
    await h.host.handle({scope:'bounties',op:'test'});
    assert.equal(h.snapshot().notice,'service');assert.deepEqual(h.record(),h.initial);
    assert.deepEqual(h.ops(),['test']);assert.equal(h.state.unsubscribes,0);
    assert.equal(h.win.codexPush.errorDetail(h.snapshot().failure),'unavailable');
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

test('all supported languages render recovery/service/permission messages and sanitize diagnostics',async()=>{
  const h=harness();await h.idle();
  const {receive,status,summary}=controlsHarness(h);
  const locales=['en','es','pt','fr','ru','de','it','pl','zh','ja','ar'];
  const seen=new Map();
  for(const notice of ['expired','service','permission'])for(const locale of locales){
    receive({supported:true,enabled:notice==='service'?['bounties']:[],quiet:[240,0],
      notice,noticeScope:'bounties',failure:{code:'vapid',reason:'BadJwtToken'}},locale);
    assert.equal(status.hidden,false);assert(status.textContent.endsWith('(vapid: BadJwtToken)'));
    assert(!status.textContent.includes('undefined'));assert(status.textContent.length>35);
    if(locale==='en')seen.set(notice,status.textContent);
    else assert.notEqual(status.textContent,seen.get(notice),locale+' needs its own message');
    if(notice==='service')assert(summary.textContent.includes(' · '));
  }
  receive({supported:true,enabled:['bounties'],notice:'service',noticeScope:'bounties',
    failure:{code:endpoint,reason:'BadJwtToken '+endpoint,status:502}});
  assert(status.textContent.endsWith('(HTTP 502)'));assert(!status.textContent.includes(endpoint));
});

test('new enrollments keep quiet hours Off and dialog drafts persist only on Save',async()=>{
  const h=harness();await h.idle();h.store(null);h.state.native=null;
  await h.host.handle({scope:'bounties',op:'enable',lang:'en',filters:{bounties:[]}});
  assert.deepEqual(h.record().quiet,[0,0]);
  const ui=controlsHarness(h),calls=h.state.calls.length;
  assert.equal(ui.quiet.textContent,'Quiet hours · Off');assert.equal(ui.quiet.hidden,false);
  ui.quiet.click();
  assert.equal(ui.dialog.open,true);assert.equal(ui.useQuiet.checked,false);
  assert.deepEqual([ui.from.value,ui.to.value],['22:00','08:00']);
  assert.equal(ui.times.hidden,true);assert.equal(ui.from.disabled,true);
  ui.useQuiet.checked=true;ui.useQuiet.onchange();
  ui.from.value='04:00';ui.to.value='09:30';
  assert.equal(ui.times.hidden,false);assert.equal(ui.from.disabled,false);
  ui.cancel.click();
  assert.equal(ui.dialog.open,false);assert.deepEqual(ui.requests,[]);
  assert.equal(h.state.calls.length,calls);assert.deepEqual(h.record().quiet,[0,0]);
  ui.quiet.click();
  assert.equal(ui.useQuiet.checked,false);
  assert.deepEqual([ui.from.value,ui.to.value],['22:00','08:00'],'Cancel must discard the draft');
  ui.useQuiet.checked=true;ui.useQuiet.onchange();ui.from.value='04:00';ui.to.value='09:30';
  ui.save.click();
  assert.equal(ui.dialog.open,false);assert.equal(ui.requests.length,1);
  assert.equal(ui.requests[0].op,'quiet');assert.deepEqual(ui.requests[0].quiet,[240,570]);
  assert.deepEqual(h.record().quiet,[0,0],'the host alone persists requested settings');
  await h.host.handle(ui.requests[0]);ui.receive();
  assert.deepEqual(h.record().quiet,[240,570]);assert.equal(h.state.calls.length,calls+1);
  assert.equal(ui.quiet.textContent,'Quiet hours · On');
});

test('quiet dialog preserves custom ranges, rejects invalid drafts and saves Off explicitly',async()=>{
  const h=harness();await h.idle();const ui=controlsHarness(h);
  ui.quiet.click();
  assert.equal(ui.useQuiet.checked,true);
  assert.deepEqual([ui.from.value,ui.to.value],['04:00','00:00']);
  ui.from.value='06:00';ui.to.value='06:00';ui.save.click();
  assert.equal(ui.dialog.open,true);assert.equal(ui.invalid.hidden,false);
  assert.equal(h.document.activeElement,ui.from);assert.deepEqual(ui.requests,[]);
  ui.from.value='';ui.save.click();
  assert.equal(ui.dialog.open,true);assert.deepEqual(ui.requests,[]);
  ui.cancel.click();ui.quiet.click();
  assert.deepEqual([ui.from.value,ui.to.value],['04:00','00:00']);
  assert.equal(ui.invalid.hidden,true);assert.deepEqual(h.record().quiet,[240,0]);
  // Enter is a direct button action, so the account iframe needs no native form.
  let prevented=0;
  ui.to.onkeydown({key:'Enter',repeat:true,preventDefault(){prevented++}});
  assert.deepEqual(ui.requests,[]);
  ui.to.onkeydown({key:'Enter',isComposing:true,preventDefault(){prevented++}});
  assert.equal(prevented,1);assert.deepEqual(ui.requests,[]);
  ui.to.onkeydown({key:'Enter',preventDefault(){prevented++}});
  assert.equal(prevented,2);assert.equal(ui.requests.length,1);
  assert.deepEqual(ui.requests[0].quiet,[240,0]);
  await h.host.handle(ui.requests[0]);ui.receive();
  assert.deepEqual(h.record().quiet,[240,0]);
  ui.quiet.click();ui.useQuiet.checked=false;ui.useQuiet.onchange();
  assert.equal(ui.times.hidden,true);assert.equal(ui.to.disabled,true);
  ui.save.click();
  assert.equal(ui.requests.length,2);assert.deepEqual(ui.requests[1].quiet,[0,0]);
  await h.host.handle(ui.requests[1]);ui.receive();
  assert.deepEqual(h.record().quiet,[0,0]);assert.equal(ui.quiet.textContent,'Quiet hours · Off');
  assert.deepEqual(h.ops(),['save','save']);
});
