import {keys,valid,validSnapshot,merge,tools,audioKey} from './preferences.mjs';
import {languages} from './words.mjs';
const $=id=>document.getElementById(id);
const guestLanguage=(navigator.languages?.[0]||navigator.language).split('-')[0];
const tool=new URLSearchParams(location.search).get('tool');
const target=tools.has(tool)?'?tool='+tool:'';
let words;
function language(lang) {
  const key=Object.hasOwn(languages,lang)?lang:'en';
  words=languages[key];
  document.documentElement.lang=key;
  document.documentElement.dir=key==='ar'?'rtl':'ltr';
  document.dispatchEvent(new Event('codex-language-changed'));
  for(const el of document.querySelectorAll('[data-t]')) el.textContent=words[el.dataset.t];
}
language(guestLanguage);
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('codex-accounts'):null;
let busy=false,binding,base={},prefs={},revision,port,timer,pending,conflict=false;
let signingOut=false,rejected=false,active=false,expired=null,owner,recovering=null;
let unconfirmed=new Set();
let peers,sessionName='',reading=0,refreshAfterSave=false,peerWarning;
const challenge=crypto.randomUUID(),stale=new Set();
let desktop,lastFrameInset,discardFrame=()=>{};
// Only a bounded CSS-pixel measurement crosses the private frame channel.
function frameBottomInset(){
  const value=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom'));
  return Math.min(100,Math.max(0,Number.isFinite(value)?value:0));
}
function sendFrameInset(){
  if(!active||!port)return;
  const bottom=frameBottomInset();
  if(bottom===lastFrameInset)return;
  lastFrameInset=bottom;port.postMessage({frameBottom:bottom});
}
window.addEventListener('resize',sendFrameInset);
window.visualViewport?.addEventListener('resize',sendFrameInset);
const holds=new Map(),heard=new Map();
// Only the outer shell can coordinate tabs. No credentials, saved builds or audio
// files go through the channel. Scope ephemeral claims to this login.
async function connectTabs(id){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id));
  if(binding!==id||!active)return;
  sessionName='codex-alerts-'+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
  if(typeof BroadcastChannel!=='function')return;
  peers=new BroadcastChannel(sessionName);
  peers.onmessage=({data})=>{
    if(!active||binding!==id||!data)return;
    if(data.type==='deleted'){exit();return}
    if(data.type==='expired'){expire();return}
    if(data.type==='saved'){
      if(pending)refreshAfterSave=true;else void refresh(true);
      return;
    }
    if(data.type==='heard')heard.set(data.id,data.end);
    if(data.type==='leaving'&&(dirty()||pending||conflict))peers.postMessage({type:'unsaved'});
    if(data.type==='unsaved')peerWarning?.(true);
  };
}
function otherEdits(){
  if(!peers)return false;
  return new Promise(resolve=>{
    const timeout=setTimeout(()=>peerWarning(false),350);
    peerWarning=value=>{clearTimeout(timeout);peerWarning=null;resolve(value)};
    peers.postMessage({type:'leaving'});
  });
}
function claimAlert({claim,events,scope},source){
  const now=Date.now();
  for(const [id,end] of heard)if(end<=now)heard.delete(id);
  if(!Number.isSafeInteger(claim)||!Array.isArray(events)||events.length>256||
     !window.codexPush.names.includes(scope))return;
  let remaining=events.length,allowed=false;
  const done=won=>{
    allowed||=won;
    if(--remaining===0&&port===source)source.postMessage({claim,allow:allowed});
  };
  for(const pair of events){
    const [key,end]=Array.isArray(pair)?pair:[];
    if(typeof key!=='string'||key.length>600||!Number.isSafeInteger(end)||end<=now||end>now+26*3600000){done(false);continue}
    const id=scope+':'+key;
    if(heard.has(id)||holds.size>=512){done(false);continue}
    const take=lock=>{
      if(!lock||port!==source||heard.has(id)){done(false);return}
      heard.set(id,end);
      peers?.postMessage({type:'heard',id,end});
      done(true);
      if(!navigator.locks)return;
      return new Promise(resolve=>{
        const release=()=>{clearTimeout(timer);holds.delete(id);resolve()};
        const timer=setTimeout(release,end-Date.now());
        holds.set(id,release);
      });
    };
    if(navigator.locks)void navigator.locks.request(sessionName+':'+id,{ifAvailable:true},take).catch(()=>done(false));
    else take(true);
  }
}
function status(index,risk=false) {
  if(index===3||index===10){
    if(conflict){index=9;risk=true}
    else if(rejected){index=11;risk=true}
    else if(dirty())index=5;
    else if(stale.size)index=10;
  }
  $('status').textContent=words[index];$('status').toggleAttribute('data-risk',risk);
  // A failed sign-out does not resolve a save error or a conflict. Leave
  // the existing Retry or Load latest action available.
  if(index===13)return;
  $('retry').hidden=index!==6;
  $('latest').hidden=![9,10].includes(index);
}
async function request(op,body={}) {
  let res;
  try {
    res=await fetch(window.codexApiOrigin+'/api/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-Codex':'1'},
      body:JSON.stringify(body),credentials:'include',cache:'no-store',redirect:'error',
      signal:AbortSignal.timeout(15000)});
    if(!res.ok) return {error:res.status};
    const data=await res.json();
    if((op==='save'||op==='load')&&!validSnapshot(data,body))return {error:503};
    return data;
  } catch {return {error:503}}
}
function reset() {
  cancelReturnRead();
  lastAlertRead=-Infinity;
  discardFrame();
  desktop?.stop();desktop=null;
  active=false;clearTimeout(timer);port?.close();port=null;
  peers?.close();peers=null;sessionName='';reading++;stale.clear();
  conflict=false;rejected=false;refreshAfterSave=false;
  for(const release of holds.values())release();
  heard.clear();
  $('surface').replaceChildren();
  binding=null;base={};prefs={};revision=null;owner=null;unconfirmed=new Set();
}
async function exit(cleanup) {
  desktop?.stop(true);expired=null;reset();
  if(cleanup){
    $('desk').hidden=true;
    await Promise.race([cleanup,new Promise(resolve=>setTimeout(resolve,1500))]);
  }
  location.replace('./?account=1');
}
function expire(retire=false){
  // An observed replacement login or a rejected session ends the original
  // device's consent. A frame reload or a failed request alone must not.
  const cleanup=retire&&sessionName?window.codexPush.logout(sessionName):null;
  if(!dirty()||!owner){exit(cleanup);return}
  if(retire)desktop?.stop(true);
  // Keep unsent settings only in this tab's shell. Remove all visible personal
  // data before offering a separate sign-in, and never hand the draft to a new user.
  expired={base,prefs,owner,unconfirmed};
  reset();signingOut=false;
  if($('accountDialog').open)$('accountDialog').close();
  $('desk').hidden=true;$('entry').hidden=false;$('oauth').hidden=true;
  $('notice').textContent=words[28];$('recovery').hidden=false;
}
async function recover(){
  if(!expired||recovering)return;
  const attempt=recovering={};
  const draft=expired;
  const data=await request('load',{challenge});
  if(recovering!==attempt)return;
  recovering=null;
  if(expired!==draft||data.error||draft.owner!==data.owner)return;
  const combined=merge(draft.base,draft.prefs,data.prefs,draft.unconfirmed);
  expired=null;
  $('recovery').hidden=true;$('notice').textContent='';
  $('logout').disabled=false;$('surface').inert=false;
  $('confirmDelete').disabled=$('cancelDelete').disabled=false;
  start(data,combined);
}
$('resume').onclick=recover;
$('discard').onclick=()=>{if(confirm(words[12]))exit()};
window.addEventListener('focus',()=>{if(expired)void recover()});
channel?.addEventListener('message',({data})=>{
  // Invalidate any in-flight proof from the previous session. Only a
  // same-owner load or explicit discard may consume a hidden draft.
  if(data==='logout'||data==='login'){recovering=null;reading++}
  if(data==='logout'&&active){desktop?.stop(true);expire();return}
  if(data==='login'){
    if(active)expire(true);
    if(expired)void recover();
  }
});
window.addEventListener('pagehide',reset);
window.addEventListener('pageshow',e=>{if(e.persisted)exit()});
function dirty() {return unconfirmed.size>0||keys.some(k=>prefs[k]!==base[k])}
window.addEventListener('beforeunload',e=>{
  if(expired||(active&&!signingOut&&(dirty()||pending))){e.preventDefault();e.returnValue=true}
});
function schedule(delay=1200) {
  clearTimeout(timer);
  if(!conflict&&!signingOut){status(5);timer=setTimeout(sync,delay)}
}
// Portau accepts connections from Pages. Only this fixed Pages helper
// gets a separate game channel. No preferences or account data are forwarded.
function attachPortau(link) {
  const url=new URL('./portau-link.html',location.href);
  const relay=document.createElement('iframe');
  relay.title='Portau';relay.hidden=true;relay.referrerPolicy='no-referrer';
  // A reload can resume this tab's game without sharing a seat across logins.
  const game=history.state?.portau||crypto.randomUUID();
  history.replaceState({...history.state,portau:game},'');
  relay.addEventListener('load',()=>{
    if(relay.isConnected)relay.contentWindow.postMessage({game},url.origin,[link]);
  },{once:true});
  relay.src=url.href;
  $('surface').querySelector('iframe[hidden]')?.remove();
  $('surface').append(relay);
}
// Only these public resources can be requested by the sandbox. Use the
// top-level Pages service worker so both modes share its validated 24h cache.
async function publicCatalog(name,force,reply){
  try{
    const r=await window.codexPublicCatalog(name,force,AbortSignal.timeout(18000));
    if(!r.ok)throw Error();
    const bytes=await r.arrayBuffer();
    const headers={};
    for(const key of ['X-Codex-Stale','X-Codex-Cached-At'])if(r.headers.has(key))headers[key]=r.headers.get(key);
    reply.postMessage({bytes,headers},[bytes]);
  }catch{reply.postMessage({error:true})}
  finally{reply.close()}
}
function mount(route=target,retry=false,preparing=false) {
  discardFrame();
  window.codexChromePalette?.(prefs['rc-pal']===''&&prefs['rc-pal-manual']!=='1'?undefined:prefs['rc-pal']);
  desktop?.stop();desktop=null;
  port?.close();port=null;stale.clear();
  const frame=document.createElement('iframe'),nonce=crypto.randomUUID();
  frame.title='Codex Calcs';
  frame.setAttribute('sandbox','allow-scripts allow-downloads allow-modals allow-popups allow-popups-to-escape-sandbox');
  frame.setAttribute('allow',"clipboard-write 'src'; autoplay 'src'");
  frame.setAttribute('aria-busy','true');
  const version=document.querySelector('meta[name="riven-version"]').content;
  // Opaque frames can't open Cache Storage. Only read exact public JS/CSS
  // entries in this release's completed manifest. Never fetch a supplied URL.
  let shell;
  async function findShell(){
    const prefix='riven-calculator-shell-v'+version+'-';
    for(const name of (await caches.keys()).reverse()){
      if(!name.startsWith(prefix))continue;
      const cache=await caches.open(name);
      const marker=await cache.match('./__revisions__');
      if(marker)return {cache,hashes:await marker.json()};
    }
  }
  async function asset(path,reply){
    let bytes=null;
    try{
      if(typeof path!=='string'||path.length>160||!/^[-\w./]+\.(js|css)$/.test(path)||path.includes('..'))return;
      const snapshot=await (shell??=findShell());
      if(!snapshot||!Object.hasOwn(snapshot.hashes,path))return;
      const response=await snapshot.cache.match('./'+path+'?v='+version);
      if(!response?.ok)return;
      const buffer=await response.arrayBuffer();
      const digest=await crypto.subtle.digest('SHA-256',buffer);
      const hash=Array.from(new Uint8Array(digest,0,12),b=>b.toString(16).padStart(2,'0')).join('');
      if(hash===snapshot.hashes[path])bytes=buffer;
    }catch{}
    finally{reply.postMessage(bytes,bytes?[bytes]:[]);reply.close()}
  }
  const release=(route?'&':'?')+'_codex_frame='+encodeURIComponent(version);
  const refresh=retry?'&_release_check='+encodeURIComponent(version):'';
  frame.src='./'+route+release+refresh+'#'+nonce;
  // Load only the public shell while sign-in is checked. Its bridge remains
  // paused: no settings or calculator scripts run before the verified reply.
  let waiting,released=!preparing;
  discardFrame=()=>{
    window.removeEventListener('message',connected);
    waiting?.ports[0].close();waiting=null;
    frame.remove();
  };
  function connected(event) {
    if(event.origin!=='null'||event.source!==frame.contentWindow||event.data?.nonce!==nonce||event.ports.length!==1)return;
    window.removeEventListener('message',connected);
    if(!released){waiting=event;return}
    connect(event);
  }
  function connect(event) {
    if(!active){event.ports[0].close();return}
    // A refreshed parent can be newer than the cached frame while an update waits.
    // Retry only the mismatched frame once, before handing over any settings.
    if(event.data.version!==version){
      event.ports[0].close();
      if(!retry)mount(route,true);
      else{frame.remove();status(10,true)}
      return;
    }
    port=event.ports[0];
    const source=port;
    desktop=window.codexDesktopHost(sessionName,state=>source.postMessage({desktop:state}),
      ()=>active&&!signingOut&&source===port);
    port.onmessage=({data,ports})=>{
      if(!active || signingOut || !data)return;
      if(data.asset&&ports.length===1){void asset(data.asset,ports[0]);return}
      if(data.catalog&&ports.length===1){void publicCatalog(data.catalog,data.force===true,ports[0]);return}
      if(tools.has(data.view)){
        // Only a known tool ID may enter the public URL. Preserve the tab's game ID.
        history.replaceState(history.state,'','./?tool='+data.view);
        return;
      }
      if(data.ready){frame.removeAttribute('aria-busy');window.codexLaunchComplete();return}
      if(data.remount&&tools.has(data.remount)){mount('?tool='+data.remount);return}
      if(data.rejected){rejected=true;status(11,true);return}
      if(data.error){status(10,true);return}
      if(data.desktop){void desktop.handle(data.desktop);return}
      if(data.claim){claimAlert(data,port);return}
      if(data.portau===true&&ports.length===1){attachPortau(ports[0]);return}
      const {key,value,previous}=data;
      if(!keys.includes(key) || (value!==null && typeof value!=='string'))return;
      if((prefs[key]??null)===value){stale.delete(key);return}
      const next={...prefs};
      if(value===null)delete next[key];else next[key]=value;
      if(!valid(next)){
        port.postMessage({patch:[{key,previous:value,value:prefs[key]??null}]});
        rejected=true;status(11,true);return;
      }
      if((prefs[key]??null)!==previous)conflict=true;
      prefs=next;rejected=false;
      if(key==='rc-pal')window.codexChromePalette?.(value);
      if(conflict){clearTimeout(timer);status(9,true);return}
      if(key==='riven-language-preference')language(value==='auto'?guestLanguage:value);
      schedule();
    };
    lastFrameInset=frameBottomInset();
    port.postMessage({...prefs,desktop:desktop.snapshot(),cachedAssets:!!navigator.serviceWorker?.controller,frameBottom:lastFrameInset});
  }
  window.addEventListener('message',connected);
  $('surface').replaceChildren(frame);
  return ()=>{
    released=true;
    const event=waiting;waiting=null;
    if(event)connect(event);
  };
}
const marker='codex-account-enabled-v1';
function remember(enabled) {
  try{if(enabled)localStorage.setItem(marker,'1');else localStorage.removeItem(marker)}catch{}
}
function entryReady(){
  $('entry').removeAttribute('aria-busy');
  $('title').dataset.t='0';$('title').textContent=words[0];
}
function start(data,recovered,releaseFrame) {
  entryReady();
  remember(true);
  history.replaceState(history.state,'','./'+target);
  owner=data.owner;binding=data.binding;revision=data.revision;base=data.prefs;
  prefs=recovered?.prefs||{...base};
  conflict=!!recovered?.conflicts.length;
  const lang=prefs['riven-language-preference'];
  if(lang && lang!=='auto')language(lang);
  window.codexChromePalette?.(prefs['rc-pal']===''&&prefs['rc-pal-manual']!=='1'?undefined:prefs['rc-pal']);
  $('entry').hidden=true;$('desk').hidden=false;active=true;
  status(3);void connectTabs(binding).finally(()=>{
    if(active&&binding===data.binding){if(releaseFrame)releaseFrame();else mount()}
  });
  if(dirty()&&!conflict)schedule();
}
function check(data) {
  if(!active)return false;
  if(data.error===401 || (!data.error && data.binding!==binding)){expire(true);return false}
  if(data.error){status(6,true);return false}
  return true;
}
// Only push keys whose open views can consume a change. Other settings
// still advance the server revision. Detect stale edits via the frame's previous value.
const liveKeys=new Set([audioKey,'codex-fissure-favorites-v1','codex-bounties-v1','codex-bounties-v1-hidden',
  'codex-arbitrations-v1','codex-arbitrations-v1-configs','codex-calcs-weekly-tracker-v1',
  'codex-calcs-weekly-hidden-v1','codex-teshin-weekly-purchase-v1','codex-dashboard-v1',
  'codex-circuit-wishlist-v1','codex-hidden-tools-v1','codex-tool-order-v2','codex-tools-default-page-v1',
  'codex-calcs-relic-settings-v1','codex-loadout-settings-v1','riven-language-preference','codex-timezone-preference-v1']);
function adopt(r,snapshot=base){
  const patch=[];
  for(const key of keys){
    if(snapshot[key]===r.prefs[key])continue;
    if(prefs[key]!==snapshot[key]){
      if(prefs[key]!==r.prefs[key])conflict=true;
      continue;
    }
    const value=r.prefs[key]??null;
    if(liveKeys.has(key))patch.push({key,value,previous:snapshot[key]??null});
    else stale.add(key);
    if(value===null)delete prefs[key];else prefs[key]=value;
    if(key==='riven-language-preference')language(value==='auto'||!value?guestLanguage:value);
  }
  if(patch.length)port?.postMessage({patch});
  base=r.prefs;revision=r.revision;
  status(3);
}
async function save() {
  const session=binding;
  function capture(){
    // Retain intent until a conditional write is acknowledged, even if a
    // subsequent edit restores the old value while the request is pending.
    for(const key of keys)if(prefs[key]!==base[key])unconfirmed.add(key);
    return {...prefs};
  }
  let snapshot=capture();
  let r=await request('save',{binding,revision,prefs:snapshot});
  if(session!==binding)return;
  if(r.error===409) {
    const cloud=await request('load');
    if(session!==binding||!check(cloud))return;
    const combined=merge(base,prefs,cloud.prefs,unconfirmed);
    if(combined.conflicts.length){conflict=true;status(9,true);return}
    // Reconcile only after the conditional save succeeds. Never acknowledge
    // a newer edit that arrived while the request was in flight.
    snapshot=capture();
    r=await request('save',{binding,revision:cloud.revision,prefs:combined.prefs});
  }
  if(session!==binding||!check(r))return;
  reading++;
  unconfirmed.clear();
  adopt(r,snapshot);
  peers?.postMessage({type:'saved'});
}
async function sync() {
  clearTimeout(timer);
  if(!active||conflict)return;
  if(pending)await pending;
  if(!active||conflict)return;
  if(!dirty()){status(3);return}
  if(pending)return;
  status(5);
  pending=save().finally(()=>{pending=null});
  await pending;
  if(active && dirty() && $('retry').hidden && !conflict && !signingOut)schedule();
  else if(refreshAfterSave&&!dirty()){refreshAfterSave=false;void refresh(true)}
}
async function refresh(peer=false) {
  if(!active||pending||signingOut||conflict||(peer!==true&&document.hidden))return;
  if(dirty()){await sync();return}
  cancelReturnRead();
  lastRead=Date.now();
  const serial=++reading;
  const r=await request('load');
  if(serial!==reading||!check(r)||dirty()||pending||signingOut||conflict)return;
  if(r.revision!==revision)adopt(r);else status(3);
}
// Same-browser saves notify peers immediately. A different device can change
// favorites even during a short absence. Coalesce visibility and focus, with
// one trailing read for rapid returns. Never poll or subscribe on the user's behalf.
let lastRead=Date.now(),returnRead,lastAlertRead=-Infinity;
function cancelReturnRead(){
  clearTimeout(returnRead);
  returnRead=undefined;
}
function hasDeviceAlerts(){
  const state=desktop?.snapshot();
  return !!state&&(state.push?.enabled?.length||window.codexPush.names.some(scope=>state[scope]));
}
function onReturn(event){
  if(document.hidden){cancelReturnRead();return}
  if(!active||signingOut||conflict||!navigator.onLine)return;
  if(!hasDeviceAlerts()){
    if(event.type==='visibilitychange'&&Date.now()-lastRead>=120000)void refresh();
    return;
  }
  if(returnRead!==undefined)return;
  returnRead=setTimeout(()=>{
    returnRead=undefined;
    if(!active||document.hidden||!navigator.onLine||signingOut||conflict||!hasDeviceAlerts())return;
    lastAlertRead=performance.now();
    if(pending)refreshAfterSave=true;
    else void refresh();
  },Math.max(200,10000-(performance.now()-lastAlertRead)));
}
document.addEventListener('visibilitychange',onReturn);
window.addEventListener('focus',onReturn);
window.addEventListener('online',()=>void refresh());
$('retry').onclick=refresh;
$('latest').onclick=()=>{if(!dirty()||confirm(words[12]))exit()};
async function endSession(session,reason){
  // A stale cookie can belong to a new account. Retire only this session's
  // alerts and keep the replacement login's marker and other devices intact.
  if(reason==='expired')peers?.postMessage({type:'expired'});
  else{
    remember(false);
    if(reason==='deleted')peers?.postMessage({type:'deleted'});
    channel?.postMessage('logout');
  }
  if(dialog.open)dialog.close();
  $('desk').hidden=true;discardFrame();desktop?.stop(true);
  await Promise.race([window.codexPush.logout(sessionName),new Promise(resolve=>setTimeout(resolve,1500))]);
  if(binding!==session)return;
  if(reason==='expired')expire();else exit();
}
$('logout').onclick=async()=>{
  if(signingOut)return;
  const session=binding;
  signingOut=true;$('logout').disabled=true;
  $('surface').inert=true;
  await sync();
  if(!active||binding!==session)return;
  const other=await otherEdits();
  if(!active||binding!==session)return;
  if((!other&&!dirty())||confirm(words[other?29:12])) {
    const r=await request('logout',{binding});
    if(!active||binding!==session)return;
    if(!r.error)return endSession(session,'logout');
    if(r.error===401)return endSession(session,'expired');
    status(13,true);
  }
  signingOut=false;$('logout').disabled=false;$('surface').inert=false;
};
const dialog=$('accountDialog'),confirmField=$('confirmDelete');
$('manage').onclick=()=>{
  if(!active||signingOut)return;
  confirmField.value='';
  $('remove').disabled=true;
  $('deleteError').textContent='';
  dialog.showModal();
};
$('cancelDelete').onclick=()=>dialog.close();
dialog.oncancel=e=>{if(signingOut)e.preventDefault()};
dialog.onclose=()=>{confirmField.value=''};
confirmField.oninput=()=>{$('remove').disabled=signingOut||confirmField.value!=='DELETE'};
$('remove').onclick=async()=>{
  if(!active||signingOut||!dialog.open||confirmField.value!=='DELETE')return;
  const session=binding;
  signingOut=true;
  clearTimeout(timer);
  $('remove').disabled=confirmField.disabled=$('cancelDelete').disabled=true;
  $('deleteError').textContent='';
  await pending;
  if(!active||binding!==session)return;
  const result=await request('delete',{binding,confirmation:confirmField.value});
  if(!active||binding!==session)return;
  if(!result.error)return endSession(session,'deleted');
  if(result.error===401)return endSession(session,'expired');
  signingOut=confirmField.disabled=$('cancelDelete').disabled=false;
  confirmField.value='';
  $('deleteError').textContent=words[result.error===412?26:27];
  if(dirty())schedule();
};
const allowed=['google','discord'];
for(const provider of allowed)$(provider).onclick=async()=>{
  if(busy)return;
  busy=true;
  for(const p of allowed)$(p).disabled=true;
  try {
    const encode=value=>btoa(String.fromCharCode(...new Uint8Array(value)))
      .replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
    const verifier=encode(crypto.getRandomValues(new Uint8Array(32)));
    const proof=encode(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
    sessionStorage.setItem('codex-sign-in-proof',verifier);
    const params=new URLSearchParams({provider,challenge:proof});
    if(target)params.set('tool',tool);
    location.assign(window.codexApiOrigin+'/start?'+params);
  }catch{
    for(const p of allowed)$(p).disabled=false;
    $('notice').textContent=words[14];busy=false;
  }
};
async function boot(){
  const ticket=location.hash.match(/^#finish=([\w-]{43})$/)?.[1];
  let failed=new URLSearchParams(location.search).has('error')||!!location.hash&&!ticket;
  if(failed||ticket)history.replaceState(null,'','./?account=1'+(target?'&tool='+tool:''));
  if(failed&&!ticket){
    try{sessionStorage.removeItem('codex-sign-in-proof')}catch{}
  }
  let remembered=!!ticket;
  try{remembered||=localStorage.getItem(marker)==='1'}catch{}
  const releaseFrame=!failed&&remembered?mount(target,false,true):null;
  if(ticket){
    let verifier;
    try{
      verifier=sessionStorage.getItem('codex-sign-in-proof');
      sessionStorage.removeItem('codex-sign-in-proof');
    }catch{}
    failed=!verifier||!!(await request('claim',{ticket,verifier})).error;
  }
  const serial=++reading;
  const data=failed?{error:401}:await request('load',{challenge});
  // Another tab may switch accounts or sign out after the server read and
  // before this tab receives the reply. Never mount that old account.
  if(serial!==reading){exit();return}
  if(!data.error){
    if(ticket)channel?.postMessage('login');
    start(data,undefined,releaseFrame);return;
  }
  discardFrame();entryReady();window.codexLaunchComplete();
  if(data.error!==401){$('notice').textContent=words[14];return}
  if(!failed)remember(false);
  const options=await request('options');
  const providers=allowed.filter(p=>options.providers?.includes(p));
  if(!providers.length){$('notice').textContent=words[14];return}
  for(const p of providers)$(p).hidden=false;
  $('oauth').hidden=false;
  if(failed||ticket)$('notice').textContent=words[16];
}
// Only public, release-versioned assets and validated catalogs use this cache.
window.codexOffline(async()=>{
  if(expired||recovering||busy||signingOut||conflict||rejected)return false;
  if(!active)return !$('oauth').hidden;
  if(pending||dirty())await sync();
  return active&&!signingOut&&!expired&&!pending&&!dirty()&&!conflict&&!rejected;
});
boot();
