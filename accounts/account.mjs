import {keys,valid,validSnapshot,merge,tools,audioKey} from './preferences.mjs';
import {languages,handleLabels} from './words.mjs';
import {moveText} from './move-text.mjs';
const $=id=>document.getElementById(id);
const oldSite=new URL(document.documentElement.dataset.oldSite||'https://unified-codex.github.io/Codex-Calculators/');
const newSite=new URL(document.documentElement.dataset.newSite||'https://unified-tools.com/');
const localSite=new URL('./',location.href).href;
const onOld=localSite===oldSite.href&&oldSite.origin!==newSite.origin;
const onNew=localSite===newSite.href&&oldSite.origin!==newSite.origin;
const moveFlag=onNew&&new URLSearchParams(location.search).get('move');
// Match the calculator's Auto choice, including secondary browser languages.
function browserLanguage(){
  return window.codexBrowserLanguage(Object.keys(languages));
}
let sharedRiven=window.codexRivenFragment(location.hash);
const entryQuery=new URLSearchParams(location.search);
const tool=sharedRiven?'riven':entryQuery.get('tool');
const target=tools.has(tool)?'?tool='+tool:'';
// This override is public routing data. It never enters the synchronized settings.
const requested=entryQuery.get('lang');
let entryLanguage=target&&entryQuery.getAll('tool').length===1&&entryQuery.getAll('lang').length===1&&
  Object.hasOwn(languages,requested)?requested:null;
const languageQuery=()=>entryLanguage?'&lang='+entryLanguage:'';
if(target)document.querySelector('#entry a[data-t="2"]').setAttribute('href','?guest=1&tool='+encodeURIComponent(tool)+languageQuery()+sharedRiven);
let words,moveLabels,handles;
function language(lang) {
  const key=Object.hasOwn(languages,lang)?lang:browserLanguage();
  words=languages[key];
  moveLabels=moveText(key);handles=handleLabels(key);
  document.documentElement.lang=key;
  document.documentElement.dir=key==='ar'?'rtl':'ltr';
  document.dispatchEvent(new Event('codex-language-changed'));
  for(const el of document.querySelectorAll('[data-t]')) el.textContent=words[el.dataset.t];
  for(const el of document.querySelectorAll('[data-move]'))el.textContent=moveLabels[el.dataset.move];
  for(const el of document.querySelectorAll('[data-handle]'))el.textContent=handles[el.dataset.handle];
  if(!$('publicProfile').hidden)renderHandle();
}
function resumeLanguage(value){
  if(entryLanguage){
    entryLanguage=null;
    const url=new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(history.state,'',url);
  }
  language(value);
}
language(entryLanguage);
$('moveAccount').hidden=!onOld;
let opening=window.codexOpening?.take();
const channel=opening?.channel??(typeof BroadcastChannel==='function'?new BroadcastChannel('codex-accounts'):null);
let busy=false,binding,base={},prefs={},revision,port,timer,pending,conflict=false;
window.addEventListener('languagechange',()=>{
  const lang=prefs['riven-language-preference'];
  if(!entryLanguage&&(!lang||lang==='auto'))language();
});
const rejected=new Set();
let signingOut=false,active=false,expired=null,owner,recovering=null;
let unconfirmed=new Set();
let collisions=new Set(),manualRetry=false,capacity=false;
function collide(...names){
  for(const key of names)collisions.add(key);
  conflict=collisions.size>0;
}
let peers,sessionName='',reading=0,refreshAfterSave=false;
const peerChecks=new Set();
const challenge=opening?.challenge??crypto.randomUUID(),stale=new Set();
let desktop,lastFrameInset,discardFrame=()=>{};
let supportPort;
const supportDialog=codexSupportDialog(key=>supportLabels[key]?.[document.documentElement.lang]||key,()=>{
  if(supportPort&&supportPort===port&&active&&!signingOut){
    $('surface').querySelector('iframe')?.focus({preventScroll:true});
    supportPort.postMessage({supportClosed:true});
  }
  supportPort=null;
});
// An installing worker can publish verified rewards while the old controller
// stays active. Relay just the build identifier, never a URL or script.
let rewardBuild;
navigator.serviceWorker?.addEventListener('message',event=>{
  const {data}=event;
  if(!event.isTrusted||event.origin!==location.origin||event.source?.scriptURL!==new URL('./sw.js',location.href).href||
    data?.type!=='REWARDS_READY'||data.version!==window.CODEX_VERSION||
    typeof data.build!=='string'||!/^[a-f0-9]{24}$/.test(data.build)||data.build===rewardBuild)return;
  rewardBuild=data.build;
  if(active)port?.postMessage({rewardBuild});
});
// The first install can finish after the signed-in frame is already open.
// Signal only availability. Asset requests still go through readAsset.
navigator.serviceWorker?.addEventListener('controllerchange',event=>{
  if(event.isTrusted&&active&&!signingOut&&navigator.serviceWorker.controller?.scriptURL===new URL('./sw.js',location.href).href)
    port?.postMessage({cachedAssets:true});
});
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
    if(data.type==='profile'){initialList=null;profileGeneration++;void readProfile();return}
    if(data.type==='expired'){expire();return}
    if(data.type==='renewed'){scheduleRenewal(data.after);return}
    if(data.type==='saved'){
      if(pending)refreshAfterSave=true;else void refresh(true);
      return;
    }
    if(data.type==='heard')heard.set(data.id,data.end);
    if(data.type==='leaving'&&(dirty()||pending||conflict))peers.postMessage({type:'unsaved'});
    if(data.type==='unsaved')for(const warn of peerChecks)warn(true);
  };
}
function otherEdits(){
  if(!peers)return false;
  return new Promise(resolve=>{
    const timeout=setTimeout(()=>finish(false),350);
    function finish(value){clearTimeout(timeout);peerChecks.delete(finish);resolve(value)}
    peerChecks.add(finish);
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
    else if(capacity&&dirty()){index=6;risk=true}
    else if(rejected.size){index=11;risk=true}
    else if(manualRetry&&dirty()){index=6;risk=true}
    else if(dirty())index=5;
    else if(stale.size)index=10;
  }
  if(capacity&&(index===6||index===9))index=33;
  $('status').dataset.t=String(index);
  $('status').textContent=words[index];$('status').toggleAttribute('data-risk',risk);
  // A failed sign-out does not resolve a save error or a conflict. Leave
  // the existing Retry or Load latest action available.
  if(index===13)return;
  $('retry').hidden=index!==6&&(index!==33||conflict);
  $('latest').hidden=![9,10,33].includes(index);
  $('reviewEdits').hidden=!conflict;
}
// Separate valid documents can be too large together. Keep this tab's
// valid draft and ancestor intact, including any unacknowledged changes.
// Only Retry may re-read the cloud, merge and conditionally submit again.
function pauseForSpace(){
  clearTimeout(timer);
  capacity=manualRetry=true;
  status(conflict?9:6,true);
}
async function request(op,body={},started) {
  let res;
  try {
    res=await (started??fetch(window.codexApiOrigin+'/api/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-Codex':'1'},
      body:JSON.stringify(body),credentials:'include',cache:'no-store',redirect:'error',
      signal:AbortSignal.timeout(15000)}));
    if(!res)return {error:503};
    if(!res.ok) return {error:res.status};
    const data=await res.json();
    if((op==='save'||op==='load')&&!validSnapshot(data,body))return {error:503};
    return data;
  } catch {return {error:503}}
}
function reset() {
  scheduleRenewal();
  clearHandle();
  cancelMove();
  closeReview();
  for(const cancel of peerChecks)cancel(true);
  collisions=new Set();
  manualRetry=capacity=false;
  cancelReturnRead();
  lastAlertRead=-Infinity;
  discardFrame();
  if(history.state?.portau){
    const {portau,portauSession,...rest}=history.state;
    history.replaceState(rest,'');
  }
  desktop?.stop();desktop=null;
  active=false;clearTimeout(timer);port?.close();port=null;
  peers?.close();peers=null;sessionName='';reading++;stale.clear();
  conflict=false;rejected.clear();refreshAfterSave=false;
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
  expired={base,prefs,revision,owner,unconfirmed,collisions,manualRetry};
  reset();signingOut=false;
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
  for(const key of draft.collisions)if(draft.prefs[key]!==data.prefs[key]){
    combined.conflicts.push(key);
    if(draft.prefs[key]===undefined)delete combined.prefs[key];else combined.prefs[key]=draft.prefs[key];
  }
  expired=null;
  $('recovery').hidden=true;$('notice').textContent='';
  $('logout').disabled=false;$('surface').inert=false;
  $('confirmDelete').disabled=$('cancelDelete').disabled=false;
  manualRetry=draft.manualRetry;
  if(!valid(combined.prefs)){
    // Do not send an oversized document to the private frame on re-login.
    // The draft was validated before expiry and belongs to this same owner.
    combined.prefs=draft.prefs;
    combined.base=draft.base;
    combined.revision=draft.revision;
    unconfirmed=draft.unconfirmed;
    capacity=manualRetry=true;
  }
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
  if(manualRetry&&dirty()){status(6,true);return}
  manualRetry=false;
  if(!conflict&&!signingOut){status(5);timer=setTimeout(sync,delay)}
}
// Reuse the existing unique Portau claim. A directory outage must never block
// sign-in, start a second profile, or expose a provider's name as a fallback.
// null = unknown, '' = the directory confirmed this account has no public name.
const handleDialog=$('handleDialog'),handleField=$('handleField');
const handleSkip='codex-handle-prompt-v1';
let publicName=null,profileGeneration=0,claiming=false,profileTimer,initialList;
function cancelProfileTimer(){
  clearTimeout(profileTimer);
  window.removeEventListener('codex-launch-ready',delayProfile);
}
function delayProfile(){
  cancelProfileTimer();
  profileTimer=setTimeout(()=>void readProfile(),1200);
}
function scheduleProfile(){
  // The directory shares the session queue. A slow first render must not
  // consume the quick-reload window. Bound the wait if the frame stalls.
  cancelProfileTimer();
  if(window.codexLaunchReady)return delayProfile();
  window.addEventListener('codex-launch-ready',delayProfile,{once:true});
  profileTimer=setTimeout(delayProfile,1800);
}
function renderHandle(){
  $('publicProfile').hidden=!onNew;
  $('profileValue').textContent=publicName||'';
  $('profileValue').parentElement.hidden=!publicName;
  $('chooseHandle').hidden=!!publicName;
  $('chooseHandle').textContent=publicName===null?words[7]:handles.title;
}
function clearHandle(){
  cancelProfileTimer();
  initialList=null;
  profileGeneration++;publicName=null;claiming=false;
  resetSharing();activeReview=null;
  if(handleDialog.open)handleDialog.close();
  handleField.value='';handleField.disabled=true;
  $('profileValue').textContent='';$('publicProfile').hidden=true;
  try{sessionStorage.removeItem(handleSkip)}catch{}
}
function acceptProfile(result,notify=false){
  const next=result.profile===null&&!result.problem?'':result.profile?.name;
  if(typeof next!=='string'||(next!==''&&!/^[A-Za-z0-9_]{3,20}$/.test(next)))return false;
  cancelProfileTimer();
  if(publicName!==next){
    publicName=next;profileGeneration++;
    document.dispatchEvent(new Event('codex-profile-changed'));
    port?.postMessage({publicName});
    if(notify)peers?.postMessage({type:'profile'});
    if(publicName&&handleDialog.open)handleDialog.close();
    renderHandle();
  }
  refreshInboxCount(result.profile);
  return true;
}
function showHandle(){
  if(!active||signingOut||!onNew||publicName!==''||handleDialog.open||claiming)return;
  handleField.value='';handleField.disabled=$('handleSave').disabled=$('handleLater').disabled=false;
  $('handleError').textContent='';
  handleDialog.showModal();
}
// A slow first directory read may straddle the startup delay or a click.
// Share only the outstanding request. Later changes always get a fresh list.
function profileList(){
  cancelProfileTimer();
  if(publicName!==null)return request('portau',{binding,action:'list'});
  if(initialList)return initialList;
  const job=request('portau',{binding,action:'list'}).finally(()=>{
    if(initialList===job)initialList=null;
  });
  return initialList=job;
}
async function readProfile(prompt=false){
  if(!onNew||!active||signingOut||claiming)return;
  const session=binding,serial=profileGeneration;
  const reply=await profileList();
  if(!active||signingOut||session!==binding||serial!==profileGeneration||claiming)return;
  if(!acceptProfile(reply)){
    if(publicName===null)$('profileValue').parentElement.hidden=false;
    if(publicName===null)$('profileValue').textContent=words[14];
    return;
  }
  if(!prompt||publicName||$('desk').inert||document.querySelector('dialog[open]'))return;
  try{if(sessionName&&sessionStorage.getItem(handleSkip)===sessionName)return}catch{}
  showHandle();
}
$('chooseHandle').onclick=async()=>{
  if(publicName===null)await readProfile();
  if(shareBox.open&&inboxPage==='account')showHandle();
};
handleDialog.oncancel=e=>{if(claiming)e.preventDefault()};
handleDialog.onclose=()=>{
  handleField.value='';handleField.disabled=true;
  if(active&&publicName===''&&sessionName)try{sessionStorage.setItem(handleSkip,sessionName)}catch{}
};
$('handleLater').onclick=()=>handleDialog.close();
handleField.oninput=()=>{$('handleError').textContent=''};
handleField.onkeydown=e=>{
  if(e.key==='Enter'&&!e.repeat&&!e.isComposing){e.preventDefault();$('handleSave').click()}
};
$('handleSave').onclick=async()=>{
  if(!onNew||!active||signingOut||!handleDialog.open||claiming||publicName!=='')return;
  const name=handleField.value.trim();
  if(!/^[A-Za-z0-9_]{3,20}$/.test(name)){
    $('handleError').textContent=handles.format;
    handleField.focus();return;
  }
  const session=binding;
  profileGeneration++;claiming=true;
  handleField.disabled=$('handleSave').disabled=$('handleLater').disabled=true;
  const result=await request('portau',{binding,action:'claim',name});
  if(!active||signingOut||session!==binding)return;
  claiming=false;
  // Another tab may already have claimed a name. Adopt the directory's result.
  if(acceptProfile(result,true)&&publicName)return;
  handleField.disabled=$('handleSave').disabled=$('handleLater').disabled=false;
  $('handleError').textContent=result.problem==='taken'?handles.taken:words[14];
  handleField.focus();handleField.select();
};
// A review is valid for one frame of one authenticated session. A click in
// a tool can only open a recipient picker in this trusted account document.
let activeReview=null;
function currentReview(item){
  return active&&onNew&&!signingOut&&activeReview===item&&item.source===port&&item.session===binding;
}
async function sendReview(share){
  if(!active||!onNew||signingOut||!port||!validShareReview(share))return false;
  const previous=activeReview;
  if(previous&&(!previous.opened||previous.finishing))return false;
  const {id,kind,from,payload,created,title}=share;
  const item=activeReview={id,source:port,session:binding,opened:false,finishing:false};
  const channel=new MessageChannel();
  const shown=await new Promise(resolve=>{
    function done(ok){clearTimeout(timer);channel.port1.close();resolve(ok)}
    const timer=setTimeout(()=>done(false),20000);
    channel.port1.onmessage=({data})=>done(data===true);
    item.source.postMessage({shareReview:{id,kind,from,payload,created,title}},[channel.port2]);
  });
  if(!currentReview(item))return false;
  // The previous preview can still be open under the inbox.
  if(!shown){activeReview=previous;return false}
  item.opened=true;
  return true;
}
async function finishReview(source,id,reply){
  const item=activeReview;
  if(!item?.opened||source!==item.source||id!==item.id||item.finishing||!currentReview(item)){
    reply.postMessage(false);reply.close();return;
  }
  item.finishing=true;
  let ok=false;
  try{
    // Frame writes arrive in order before this request. A previously started
    // save can acknowledge an older snapshot, so drain any subsequent edits.
    // Leave the original in the inbox on conflicts, rejected or lost writes.
    while(currentReview(item)&&(pending||dirty())){
      if(conflict||manualRetry||rejected.size)return;
      await sync();
      if(!currentReview(item)||(!$('retry').hidden&&dirty()))return;
    }
    if(!currentReview(item)||conflict||manualRetry||rejected.size)return;
    const result=await request('portau',{binding,action:'finishShare',id});
    ok=currentReview(item)&&result.ok===true;
  }finally{
    item.finishing=false;
    reply.postMessage(ok);reply.close();
    if(currentReview(item)){
      if(ok)activeReview=null;
      shareSaveResult(ok);
    }
  }
}
// Portau accepts connections from Pages. Only this fixed Pages helper
// gets a separate game channel. No preferences or account data are forwarded.
function attachPortau(link) {
  const url=new URL('./portau-link.html',location.href);
  const relay=document.createElement('iframe');
  relay.title='Portau';relay.hidden=true;relay.referrerPolicy='no-referrer';
  // A reload can resume this tab's game without sharing a seat across logins.
  const sameSession=sessionName&&history.state?.portauSession===sessionName;
  const game=(sameSession&&history.state?.portau)||crypto.randomUUID();
  history.replaceState({...history.state,portau:game,portauSession:sessionName},'');
  // Separate from the calculator's game channel. Only this first-party relay
  // can receive a reserved seat. Never forward the account cookie or binding.
  const owner=port,channel=new MessageChannel();
  const current=()=>active&&!signingOut&&owner===port&&relay.isConnected&&!$('desk').inert;
  channel.port1.onmessage=async({data,ports})=>{
    const [reply]=ports;
    if(!reply||!current()||!onNew)return;
    const {action,name}=data||{};
    const allowed=['list','watch','claim','request','accept','decline','cancel','remove','block','unblock','invite','join','dismiss','erase'];
    if(!allowed.includes(action)||new URLSearchParams(location.search).get('tool')!=='portau'||
       (action!=='list'&&action!=='watch'&&navigator.userActivation?.isActive===false)){
      reply.postMessage({problem:'unavailable'});reply.close();return;
    }
    const generation=profileGeneration;
    const result=await (action==='list'?profileList():request('portau',{binding,action,name}));
    if(current()){
      // A Portau decision can resolve a pending request or remove a pending
      // message. Use its returned profile immediately. Watch tickets have none.
      const changedName=action==='claim'||action==='erase';
      if(!claiming&&action!=='watch'&&(changedName||generation===profileGeneration)){
        acceptProfile(result,changedName);
      }
      reply.postMessage(result.error?{problem:'unavailable'}:result);
    }
    reply.close();
  };
  relay.addEventListener('load',()=>{
    if(relay.isConnected)relay.contentWindow.postMessage({game},url.origin,[link,channel.port2]);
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
  if(rejected.size){rejected.clear();status(3)}
  const frame=document.createElement('iframe'),nonce=crypto.randomUUID();
  frame.title='Unified Tools';
  frame.setAttribute('sandbox','allow-scripts allow-downloads allow-modals allow-popups allow-popups-to-escape-sandbox');
  frame.setAttribute('allow',"clipboard-write 'src'; autoplay 'src'");
  frame.setAttribute('aria-busy','true');
  const releaseMeta=document.querySelector('meta[name="riven-version"]');
  const version=releaseMeta.content;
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
  async function readAsset(path){
    try{
      if(typeof path!=='string'||path.length>160||!/^[-\w./]+\.(js|css)$/.test(path)||path.includes('..'))return;
      const snapshot=await (shell??=findShell());
      if(!snapshot||!Object.hasOwn(snapshot.hashes,path))return;
      const response=await snapshot.cache.match('./'+path+'?v='+version);
      if(!response?.ok)return;
      const buffer=await response.arrayBuffer();
      const digest=await crypto.subtle.digest('SHA-256',buffer);
      const hash=Array.from(new Uint8Array(digest,0,12),b=>b.toString(16).padStart(2,'0')).join('');
      if(hash===snapshot.hashes[path])return buffer;
    }catch{}
    return null;
  }
  // Stage public bytes from the installed release only. With no explicit
  // link, include the public dashboard as a cache-only hint. The verified
  // frame still resolves its own saved default and language. No network.
  const prepared=new Map();
  if(preparing&&navigator.serviceWorker?.controller){
    for(const path of window.codexFrameFiles)prepared.set(path,readAsset(path));
    const hint=route?tool:'dashboard';
    if(Object.hasOwn(launchFiles,hint))for(const path of launchFiles[hint])prepared.set(path,readAsset(path));
  }
  async function stage(event){
    // Never hold up the handoff for a slow cache hit. The normal per-file
    // path can still consume outstanding reads after verification.
    const files=await Promise.all(Array.from(prepared,async ([path,job])=>[path,await job]));
    if(waiting!==event||released)return;
    const assets=files.filter(([,bytes])=>bytes);
    if(!assets.length||assets.length>32||assets.reduce((sum,[,bytes])=>sum+bytes.byteLength,0)>2097152)return;
    try{event.ports[0].postMessage({assets},assets.map(([,bytes])=>bytes))}
    catch{return} // A closed channel or transfer failure leaves per-file reads available.
    for(const [path] of assets)prepared.delete(path);
  }
  async function asset(path,reply){
    const job=prepared.get(path)??readAsset(path);
    prepared.delete(path);
    const bytes=await job;
    reply.postMessage(bytes??null,bytes?[bytes]:[]);reply.close();
  }
  const refresh=retry?'&_release_check='+encodeURIComponent(version):'';
  const tag=releaseMeta.dataset.shell;
  const build=!retry&&/^[a-f0-9]{24}$/.test(tag)?'&_codex_build='+tag:'';
  const cold=preparing&&!navigator.serviceWorker?.controller;
  const preload=cold&&!build?'&_codex_preload=1':'';
  // Exact builds share one immutable public document across visits and tool
  // links. Deliver the explicit route over the verified private channel.
  // Retries and older clients keep the original query-based handoff.
  const requested=route&&build?new URLSearchParams(route).get('tool'):null;
  const initialTool=tools.has(requested)?requested:null;
  const query=initialTool?'':route;
  const release=(query?'&':'?')+'_codex_frame='+encodeURIComponent(version);
  frame.src='./'+query+release+build+refresh+preload+'#'+nonce;
  // Load only the public shell while sign-in is checked. Its bridge remains
  // paused: no settings or calculator scripts run before the verified reply.
  let waiting,released=!preparing,firstVisit=false;
  let feedback,viewingHome=false;
  discardFrame=()=>{
    activeReview=null;
    supportPort=null;supportDialog.reset();
    feedback?.dispose();feedback=null;
    $('desk').inert=false;
    window.removeEventListener('message',connected);
    waiting?.ports[0].close();waiting=null;
    frame.remove();
  };
  function connected(event) {
    if(event.origin!=='null'||event.source!==frame.contentWindow||event.ports.length!==1)return;
    // This disposable hint port is separate from the authenticated bridge.
    if(event.data?.preload===nonce){
      if(cold&&build&&event.data.version===version)event.ports[0].postMessage(true);
      event.ports[0].close();return;
    }
    if(event.data?.nonce!==nonce)return;
    window.removeEventListener('message',connected);
    if(!released){
      waiting=event;
      if(prepared.size&&event.data.version===version&&event.data.stage===true)void stage(event);
      return;
    }
    connect(event);
  }
  function connect(event) {
    if(!active){event.ports[0].close();return}
    // A refreshed parent can be newer than the cached frame while an update waits.
    // Retry only the mismatched frame once, before handing over any settings.
    if(event.data.version!==version||initialTool&&event.data.stage!==true){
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
      if(data?.shareAccepted!==undefined&&ports.length===1){
        void finishReview(source,data.shareAccepted,ports[0]);return;
      }
      if(!active || signingOut || !data)return;
      if(data.activity===true){
        if(source===port&&!ports.length&&Object.keys(data).length===1&&navigator.userActivation?.isActive)
          void renewOnActivity();
        return;
      }
      if(data.sendShare===true){
        if(onNew&&source===port&&!$('desk').inert&&!$('desk').hidden&&!document.querySelector('dialog[open]')&&
          navigator.userActivation?.isActive!==false&&validShareBody(data.kind,data.payload,data.title))
          void openSend(data.kind,data.payload,data.title);
        return;
      }
      if(typeof data.prepareSupport==='boolean'){
        // Only prepare the fixed panel. The outer dialog owns consent and
        // opening it still requires the independent user activation below.
        if(source!==port||ports.length||Object.keys(data).length!==1||Array.isArray(data))return;
        if(!data.prepareSupport||(viewingHome&&!$('desk').hidden&&!$('desk').inert))
          supportDialog.prepare(data.prepareSupport);
        return;
      }
      if(data.support===true){
        // Keep the calculator sandbox unchanged. Only an explicit click can
        // open the fixed public tip panel, never a frame-supplied destination.
        if(source!==port||ports.length||Object.keys(data).length!==1||$('desk').hidden||$('desk').inert||
          document.querySelector('dialog[open]')||navigator.userActivation?.isActive===false)return;
        supportPort=source;
        supportDialog.show();
        return;
      }
      if(data.feedback===true){
        // Only an open request crosses the sandbox. The form, verification
        // token and optional public signature stay in the first-party document.
        const desk=$('desk');
        if(source!==port||desk.hidden||desk.inert||document.querySelector('dialog[open]')||
          navigator.userActivation?.isActive===false)return;
        if(publicName===null)void readProfile();
        if(!feedback){
          document.body.append($('accountFeedback').content.cloneNode(true));
          feedback=codexFeedbackDialog(()=>{
            desk.inert=false;
            if(source===port&&active&&!signingOut){
              frame.focus({preventScroll:true});
              source.postMessage({feedbackClosed:true});
            }
          },feedbackLabels,()=>publicName);
        }
        desk.inert=true;
        feedback.show();
        return;
      }
      if(data.asset&&ports.length===1){void asset(data.asset,ports[0]);return}
      if(data.catalog&&ports.length===1){void publicCatalog(data.catalog,data.force===true,ports[0]);return}
      if(tools.has(data.view)&&source===port&&!ports.length&&Object.keys(data).length===1){
        viewingHome=data.view==='home';
        if(!viewingHome)supportDialog.close();
        // Keep only an already validated parent fragment, never a URL from the frame.
        if(data.view!=='riven')sharedRiven='';
        history.replaceState(history.state,'','./?tool='+data.view+languageQuery()+sharedRiven);
        inboxViewChanged(data.view);
        return;
      }
      if(data.resumeLanguage===true&&entryLanguage&&Object.keys(data).length===1&&!ports.length){
        resumeLanguage(prefs['riven-language-preference']);
        return;
      }
      if(data.ready){
        frame.removeAttribute('aria-busy');
        // Match the benchmark's end point in this tab's Performance panel.
        // One timestamp only, without a tool name, session details or upload.
        if(!window.codexLaunchReady)try{performance.mark('codex-launch-ready')}catch{}
        window.codexLaunchComplete();
        if(restored){
          $('moveSummary').textContent=moveLabels.done.replace('{n}',String(restored.count));
          $('moveStop').textContent=moveLabels.close;
          $('moveDialog').showModal();
          restored=null;
        }
        return;
      }
      if(data.remount&&tools.has(data.remount)){mount('?tool='+data.remount);return}
      if(keys.includes(data.rejected)){
        if(!$('retry').hidden&&dirty())manualRetry=true;
        rejected.add(data.rejected);status(3);return;
      }
      if(keys.includes(data.restored)){
        // A save may have failed after the rejection. Keep its Retry action.
        if((prefs[data.restored]??null)===data.value&&rejected.delete(data.restored)&&$('retry').hidden)status(3);
        return;
      }
      if(data.error){status(10,true);return}
      if(data.desktop){void desktop.handle(data.desktop);return}
      if(data.claim){claimAlert(data,port);return}
      if(data.portau===true&&ports.length===1){attachPortau(ports[0]);return}
      const {key,value,previous}=data;
      if(!keys.includes(key) || (value!==null && typeof value!=='string'))return;
      if((prefs[key]??null)===value){stale.delete(key);if(rejected.delete(key)&&$('retry').hidden)status(3);return}
      const next={...prefs};
      if(value===null)delete next[key];else next[key]=value;
      if(!valid(next)){
        port.postMessage({patch:[{key,previous:value,value:prefs[key]??null}]});
        rejected.add(key);status(3);return;
      }
      if((prefs[key]??null)!==previous)collide(key);
      prefs=next;rejected.delete(key);
      if(key==='rc-pal')window.codexChromePalette?.(value);
      if(conflict){clearTimeout(timer);status(9,true);return}
      if(key==='riven-language-preference')resumeLanguage(value);
      schedule();
    };
    // Only a verified handoff knows the account language. Start this public
    // cache read now so a prepared tool cannot outrun its translations.
    const lang=document.documentElement.lang;
    const pack=lang!=='en'&&Object.hasOwn(languages,lang)?'i18n/generated-'+lang+'.js':null;
    const cachedAssets=!!navigator.serviceWorker?.controller;
    if(cachedAssets&&pack)prepared.set(pack,readAsset(pack));
    // On a cold return, give the verified route a head start alongside
    // the base scripts. Leave hidden-tool decisions to the normal router.
    const hints={};
    if(initialTool)hints.initialTool=initialTool;
    if(entryLanguage)hints.entryLanguage=entryLanguage;
    if(preparing&&!cachedAssets&&event.data.stage===true){
      const id=route?tool:prefs['codex-hidden-tools-v1']?null:prefs['codex-tools-default-page-v1']||'dashboard';
      hints.startupFiles=Object.hasOwn(launchFiles,id)?[...launchFiles[id]]:[];
      if(pack)hints.startupFiles.unshift(pack);
    }
    lastFrameInset=frameBottomInset();
    port.postMessage({...prefs,...hints,firstVisit,sharedRiven,publicName:publicName||'',portauSocialEnabled:onNew,desktop:desktop.snapshot(),cachedAssets,frameBottom:lastFrameInset});
    if(renewDue)port.postMessage({listenForActivity:true});
    if(rewardBuild)port.postMessage({rewardBuild});
  }
  window.addEventListener('message',connected);
  $('surface').replaceChildren(frame);
  return (introduce=false)=>{
    firstVisit=introduce;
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
function start(data,recovered,releaseFrame,login=false) {
  entryReady();
  $('moveHelp').hidden=$('moveRetry').hidden=true;
  remember(true);
  history.replaceState(history.state,'','./'+target+languageQuery()+sharedRiven);
  owner=data.owner;binding=data.binding;
  revision=recovered?.base?recovered.revision:data.revision;
  base=recovered?.base??data.prefs;
  prefs=recovered?.prefs||{...base};
  collide(...(recovered?.conflicts||[]));
  language(entryLanguage||prefs['riven-language-preference']);
  window.codexChromePalette?.(prefs['rc-pal']===''&&prefs['rc-pal-manual']!=='1'?undefined:prefs['rc-pal']);
  $('entry').hidden=true;$('desk').hidden=false;active=true;
  scheduleRenewal(data.renewAfter);
  status(3);void connectTabs(binding).finally(()=>{
    if(active&&binding===data.binding){
      renderHandle();
      // A new login with no saved preferences can introduce the account. An ordinary
      // return, remount or explicit tool launch needs no extra preference write.
      const introduce=login&&!Object.keys(base).length;
      // Claims, peer signals and explicit account actions read immediately.
      if(introduce)void readProfile(true);
      else if(onNew)scheduleProfile();
      if(releaseFrame)releaseFrame(introduce);else mount();
    }
  });
  if(dirty()&&!conflict)schedule();
}
function check(data) {
  if(!active)return false;
  if(data.error===401 || (!data.error && data.binding!==binding)){expire(true);return false}
  if(data.error){status(conflict?9:6,true);return false}
  return true;
}
// Only push keys whose open views can consume a change. Other settings
// still advance the server revision. Detect stale edits via the frame's previous value.
const liveKeys=new Set([audioKey,'codex-fissure-favorites-v1','codex-bounties-v1','codex-bounties-v1-hidden',
  'codex-favorite-groups-v1',
  'codex-arbitrations-v1','codex-arbitrations-v1-configs','codex-calcs-weekly-tracker-v1',
  'codex-calcs-weekly-hidden-v1','codex-teshin-weekly-purchase-v1','codex-teshin-v1','codex-dashboard-v1',
  'codex-circuit-wishlist-v1','codex-hidden-tools-v1','codex-tool-order-v2','codex-tools-default-page-v1',
  'codex-calcs-relic-settings-v1','codex-loadout-settings-v1','riven-language-preference','codex-timezone-preference-v1']);
function adopt(r,snapshot=base,next=r.prefs){
  scheduleRenewal(r.renewAfter);
  const patch=[],applied={...prefs},changed=[];
  for(const key of keys){
    if(snapshot[key]===next[key])continue;
    if(prefs[key]!==snapshot[key]){
      if(prefs[key]!==next[key])collide(key);
      continue;
    }
    const value=next[key]??null;
    if(value===null)delete applied[key];else applied[key]=value;
    changed.push(key);
  }
  // A new local edit can arrive during the conditional write. Check the
  // complete result before changing either the wrapper or its frame.
  if(changed.length&&!valid(applied)){
    for(const key of keys)if(prefs[key]!==snapshot[key])unconfirmed.add(key);
    pauseForSpace();return;
  }
  prefs=applied;
  for(const key of changed){
    const value=prefs[key]??null;
    if(liveKeys.has(key))patch.push({key,value,previous:snapshot[key]??null});
    else stale.add(key);
    if(key==='riven-language-preference')resumeLanguage(value);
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
  // A size retry starts from a new read. Sending the same stale revision
  // again can only cause another conflict and a rejected oversized save.
  let r=capacity?null:await request('save',{binding,revision,prefs:snapshot});
  if(session!==binding)return;
  if(!r||r.error===409) {
    const cloud=await request('load');
    if(session!==binding||!check(cloud))return;
    const combined=merge(base,prefs,cloud.prefs,unconfirmed);
    if(combined.conflicts.length){capacity=false;collide(...combined.conflicts);status(9,true);return}
    if(!valid(combined.prefs)){pauseForSpace();return}
    // Reconcile only after the conditional save succeeds. Never acknowledge
    // a newer edit that arrived while the request was in flight.
    snapshot=capture();
    r=await request('save',{binding,revision:cloud.revision,prefs:combined.prefs});
  }
  if(session!==binding||!check(r))return;
  reading++;
  capacity=false;
  unconfirmed.clear();
  adopt(r,snapshot);
  peers?.postMessage({type:'saved'});
}
async function sync() {
  clearTimeout(timer);
  if(!active||conflict||manualRetry)return;
  if(pending)await pending;
  if(!active||conflict||manualRetry)return;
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
  // This authenticated read covers a due renewal itself, including when
  // focus and the first foreground interaction happen together.
  scheduleRenewal();
  const serial=++reading;
  const r=await request('load');
  if(serial!==reading||!check(r)||dirty()||pending||signingOut||conflict)return;
  if(r.revision!==revision)adopt(r);
  else{scheduleRenewal(r.renewAfter);status(3)}
}
// A relative hint is advisory only. The vault checks the session, binding
// and actual refresh window. Never poll, extend the login or send token data
// to the calculator. Older Workers omit the hint and renew at the next read.
let renewalTimer,renewDue=false,renewGeneration=0;
function scheduleRenewal(after){
  clearTimeout(renewalTimer);
  renewGeneration++;renewDue=false;
  if(!onNew||!active||!Number.isSafeInteger(after)||after<=0||after>86400000)return;
  renewalTimer=setTimeout(()=>{
    renewDue=true;
    port?.postMessage({listenForActivity:true});
  },after);
}
async function renewOnActivity(){
  if(!renewDue||!active||document.hidden||!navigator.onLine||signingOut||pending||dirty()||conflict||$('desk').inert)return;
  renewDue=false;
  const session=binding,generation=renewGeneration;
  const result=await request('renew',{binding});
  if(!active||signingOut||binding!==session)return;
  if(result?.error===401){expire(true);return}
  if(renewGeneration!==generation)return;
  // Leave transient failures to the normal authenticated load/save path.
  if(!Number.isSafeInteger(result?.renewAfter)||result.renewAfter<60000)return;
  scheduleRenewal(result.renewAfter);
  peers?.postMessage({type:'renewed',after:result.renewAfter});
}
function activeInput(event){
  if(renewDue&&event.isTrusted&&!event.repeat&&event.target!==$('logout'))void renewOnActivity();
}
window.addEventListener('pointerup',activeInput,true);
window.addEventListener('keydown',activeInput,true);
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
$('retry').onclick=()=>{manualRetry=false;void refresh()};
$('latest').onclick=()=>{if(!dirty()||confirm(words[12]))exit()};
// Review both versions in this tab's private shell. A conditional write
// replaces only the conflicts shown. Another edit invalidates that review.
let review;
function closeReview(){
  review=null;
  if($('editDialog').open)$('editDialog').close();
  $('editRows').replaceChildren();
  $('keepEdits').disabled=true;
  $('cancelEdit').disabled=false;
}
function reviewFailed(){
  $('editStatus').textContent=moveLabels.again;
  $('cancelEdit').disabled=false;
  $('keepEdits').disabled=true;
}
function reviewRow(key,local,remote){
  const section=document.createElement('section'),title=document.createElement('h2');
  title.textContent=key.replace(/^(?:codex-|riven-)(?:calcs-|calculator-)?/,'').replace(/-v\d+/,'').replaceAll('-',' ');
  section.append(title);
  for(const [label,value] of [[moveLabels.mine,local],[moveLabels.remote,remote]]){
    const side=document.createElement('div'),text=document.createElement('pre');
    text.tabIndex=0;
    text.textContent=value===undefined?moveLabels.absent:value;
    side.append(label,text);
    section.append(side);
  }
  $('editRows').append(section);
}
$('reviewEdits').onclick=async()=>{
  if(!active||signingOut||!conflict||review)return;
  const attempt=review={session:binding};
  $('editStatus').textContent=moveLabels.checking;
  $('editDialog').showModal();
  await pending;
  if(review!==attempt||!active||binding!==attempt.session)return;
  const cloud=await request('load',{challenge});
  if(review!==attempt||!active||binding!==attempt.session)return;
  if(!check(cloud)||cloud.owner!==owner||!cloud.revision)return reviewFailed();
  const local={...prefs};
  collide(...merge(base,local,cloud.prefs,unconfirmed).conflicts);
  const replace=[...collisions].filter(k=>local[k]!==cloud.prefs[k]);
  attempt.cloud=cloud;attempt.local=local;attempt.replace=replace;
  for(const key of replace)reviewRow(key,local[key],cloud.prefs[key]);
  $('editStatus').textContent=replace.length?moveLabels.reviewHint:moveLabels.sameData;
  $('keepEdits').disabled=false;
};
$('cancelEdit').onclick=closeReview;
$('editDialog').oncancel=e=>{e.preventDefault();if(!$('cancelEdit').disabled)closeReview()};
$('keepEdits').onclick=async()=>{
  const attempt=review;
  if(!attempt?.cloud||!active||binding!==attempt.session||!conflict||pending||signingOut)return;
  const {cloud,local,replace}=attempt;
  if(keys.some(k=>prefs[k]!==local[k]))return reviewFailed();
  if(replace.length&&!confirm(moveLabels.confirm))return;
  $('keepEdits').disabled=$('cancelEdit').disabled=true;
  const next={...cloud.prefs};
  for(const k of replace)if(local[k]===undefined)delete next[k];else next[k]=local[k];
  if(!valid(next)){
    pauseForSpace();reviewFailed();
    $('editStatus').textContent=words[33];
    return;
  }
  // Do not retry a stale write or adopt the freshly read cloud as our base
  // until confirmation. A lost response requires another explicit review.
  const writing=replace.length?request('save',{binding,revision:cloud.revision,prefs:next}):request('load',{challenge});
  pending=writing;
  const result=await writing;
  if(pending===writing)pending=null;
  if(review!==attempt||!active||binding!==attempt.session)return;
  if(!check(result)||(!replace.length&&result.revision!==cloud.revision))return reviewFailed();
  reading++;
  // The confirmation saved only the reviewed conflicts. Rebase independent
  // edits (including a clock change alongside a remote timezone) for Retry.
  const retained=merge(base,local,result.prefs,unconfirmed).prefs;
  for(const k of collisions)unconfirmed.delete(k);
  collisions.clear();conflict=false;
  // Intervening edits never become part of the confirmed selection.
  for(const k of keys){
    if(prefs[k]===result.prefs[k])unconfirmed.delete(k);
    else if(prefs[k]!==local[k])collide(k);
  }
  closeReview();
  capacity=manualRetry=false;
  adopt(result,local,retained);
  if(dirty()&&!conflict){manualRetry=true;status(6,true)}
  if(replace.length)peers?.postMessage({type:'saved'});
};
async function endSession(session,reason){
  // A stale cookie can belong to a new account. Retire only this session's
  // alerts and keep the replacement login's marker and other devices intact.
  if(reason==='expired')peers?.postMessage({type:'expired'});
  else{
    remember(false);
    if(reason==='deleted')peers?.postMessage({type:'deleted'});
    channel?.postMessage('logout');
  }
  closeShares();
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
const confirmField=$('confirmDelete');
function resetDelete(){
  confirmField.value='';
  $('remove').disabled=true;
  $('deleteError').textContent='';
}
$('cancelDelete').onclick=()=>{if(!signingOut)closeShares()};
confirmField.oninput=()=>{$('remove').disabled=signingOut||confirmField.value!=='DELETE'};
$('remove').onclick=async()=>{
  if(!active||signingOut||!shareBox.open||inboxPage!=='account'||$('accountPane').hidden||confirmField.value!=='DELETE')return;
  const session=binding;
  signingOut=true;
  clearTimeout(timer);
  $('remove').disabled=confirmField.disabled=$('cancelDelete').disabled=true;
  $('shareTabs').inert=$('closeInbox').disabled=$('disclaimersOpen').disabled=true;
  $('deleteError').textContent='';
  await pending;
  if(!active||binding!==session)return;
  const result=await request('delete',{binding,confirmation:confirmField.value});
  if(!active||binding!==session)return;
  if(!result.error)return endSession(session,'deleted');
  if(result.error===401)return endSession(session,'expired');
  signingOut=confirmField.disabled=$('cancelDelete').disabled=false;
  $('shareTabs').inert=$('closeInbox').disabled=$('disclaimersOpen').disabled=false;
  confirmField.value='';
  $('deleteError').textContent=words[result.error===412?26:27];
  if(dirty())schedule();
};
const allowed=['google','discord'];
// The two sites share a cloud row, never a login. Compare only a per-attempt
// account proof and a digest of the verified revision + all syncable values.
// The tab's existing recovery challenge, binding and actual values stay here.
const moveKey='codex-account-move-v1';
let outgoing,incoming,restored;
const validDigest=x=>typeof x==='string'&&/^[\w-]{43}$/.test(x);
function validMove(m){
  return m&&typeof m.challenge==='string'&&/^[a-f0-9-]{36}$/.test(m.challenge)&&
    validDigest(m.identity)&&validDigest(m.save)&&allowed.includes(m.provider)&&
    Number.isSafeInteger(m.until)&&m.until>Date.now()&&m.until<=Date.now()+600000;
}
async function saveDigest(id,data){
  const ordered=JSON.stringify([id,data.revision,...keys.map(k=>data.prefs[k]??null)]);
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ordered));
  return btoa(String.fromCharCode(...new Uint8Array(hash))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
}
function stopAttempt(){
  clearTimeout(outgoing?.timeout);
  outgoing=null;
}
function cancelMove(){
  stopAttempt();
  if($('moveDialog').open)$('moveDialog').close();
}
$('moveDialog').addEventListener('cancel',stopAttempt);
$('moveStop').onclick=cancelMove;
function cleanSource(attempt){
  return active&&attempt===outgoing&&$('moveDialog').open&&binding===attempt.session&&
    !signingOut&&!dirty()&&!pending&&!conflict&&!rejected.size&&!stale.size;
}
function moveStopped(message){
  stopAttempt();
  $('moveReady').hidden=true;
  $('moveTry').hidden=false;
  $('moveSummary').textContent=message;
}
async function prepareMove(){
  if(!onOld||!active||signingOut||outgoing)return;
  const attempt=outgoing={session:binding};
  if(!$('moveDialog').open)$('moveDialog').showModal();
  $('moveTry').hidden=$('moveReady').hidden=true;
  $('moveSummary').textContent=moveLabels.checking;
  try{
    await sync();
    if(outgoing!==attempt)return;
    if(!cleanSource(attempt)||await otherEdits())throw Error();
    if(outgoing!==attempt)return;
    const id=crypto.randomUUID();
    const cloud=await request('load',{challenge:id,moving:true});
    if(outgoing!==attempt)return;
    if(!check(cloud)||!cleanSource(attempt))throw Error();
    if(cloud.revision!==revision||keys.some(k=>cloud.prefs[k]!==prefs[k])){
      status(10,true);throw Error();
    }
    attempt.revision=revision;
    const save=await saveDigest(id,cloud);
    if(outgoing!==attempt)return;
    attempt.message={challenge:id,identity:cloud.move?.identity,provider:cloud.move?.provider,save,until:Date.now()+600000};
    if(!validMove(attempt.message)||!cleanSource(attempt)||revision!==attempt.revision)throw Error();
    $('moveSummary').textContent=moveLabels.intro.replace('{provider}',providerLabel(attempt.message));
    $('moveReady').hidden=false;
  }catch{if(outgoing===attempt)moveStopped(moveLabels.unsynced)}
}
const providerLabel=m=>m.provider==='google'?'Google':'Discord';
$('moveAccount').onclick=$('moveTry').onclick=prepareMove;
$('moveReady').onclick=()=>{
  const attempt=outgoing;
  if(!attempt||!cleanSource(attempt)||!validMove(attempt.message)||attempt.revision!==revision)return moveStopped(moveLabels.unsynced);
  $('moveReady').hidden=true;
  // A second deliberate click keeps this navigation within user activation.
  attempt.popup=window.open(newSite.href+'?account=1&move=start','_blank');
  if(!attempt.popup)return moveStopped(moveLabels.blocked);
  attempt.timeout=setTimeout(()=>moveStopped(moveLabels.blocked),20000);
};
window.addEventListener('message',e=>{
  const attempt=outgoing;
  if(!onOld||!attempt?.popup||e.source!==attempt.popup||e.origin!==newSite.origin||e.data!=='codex-account-move-ready')return;
  if(!cleanSource(attempt)||!validMove(attempt.message)||attempt.revision!==revision)return moveStopped(moveLabels.unsynced);
  e.source.postMessage({type:'codex-account-move',...attempt.message},newSite.origin);
  cancelMove();
});
function receiveMove(){
  return new Promise(resolve=>{
    const parentTab=window.opener;
    if(!parentTab||parentTab===window)return resolve(null);
    function finish(data){
      clearTimeout(timeout);
      window.removeEventListener('message',receive);
      window.opener=null;
      resolve(data);
    }
    function receive(e){
      if(e.source!==parentTab||e.origin!==oldSite.origin||e.data?.type!=='codex-account-move'||!validMove(e.data))return;
      const {identity,challenge,save,provider,until}=e.data;
      finish({identity,challenge,save,provider,until});
    }
    const timeout=setTimeout(()=>finish(null),20000);
    window.addEventListener('message',receive);
    parentTab.postMessage('codex-account-move-ready',oldSite.origin);
  });
}
function moveError(message,retry=false){
  discardFrame();entryReady();window.codexLaunchComplete();
  $('oauth').hidden=true;
  $('notice').textContent=message;
  $('moveRetry').hidden=!retry;
  $('moveReviewLogin').hidden=message!==moveLabels.wrong;
}
$('moveRetry').onclick=()=>location.reload();
async function beginMove(){
  $('moveHelp').hidden=false;
  $('moveHelp').textContent=moveLabels.checking;
  if(moveFlag==='start'){
    sessionStorage.removeItem(moveKey);
    incoming=await receiveMove();
    if(incoming)sessionStorage.setItem(moveKey,JSON.stringify(incoming));
  }else if(moveFlag==='1')incoming=JSON.parse(sessionStorage.getItem(moveKey));
  if(!validMove(incoming))return false;
  history.replaceState(null,'','./?account=1&move=1');
  $('moveHelp').textContent=moveLabels.same.replace('{provider}',providerLabel(incoming));
  return true;
}
async function verifyMove(data,serial){
  if(data.move?.identity!==incoming.identity||data.move.provider!==incoming.provider)return moveError(moveLabels.wrong,true);
  if(await saveDigest(incoming.challenge,data)!==incoming.save)return moveError(moveLabels.changed);
  if(!validMove(incoming)||serial!==reading)return moveError(moveLabels.expired);
  // Re-open against the partitioned cookie and read storage again. Never
  // launch the tool frame or schedule a write until both reads agree.
  if(!incoming.checked){
    sessionStorage.setItem(moveKey,JSON.stringify({...incoming,checked:true}));
    location.reload();return;
  }
  sessionStorage.removeItem(moveKey);
  restored={count:Object.keys(data.prefs).length};
  incoming=null;
  start(data);
}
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
    if(onNew)params.set('site','root');
    if(incoming)params.set('move','1');
    if(target)params.set('tool',tool);
    location.assign(window.codexApiOrigin+'/start?'+params);
  }catch{
    for(const p of allowed)$(p).disabled=false;
    $('notice').textContent=words[14];busy=false;
  }
};
window.addEventListener('hashchange',()=>{
  if(!active||signingOut||!port)return;
  sharedRiven=window.codexRivenFragment(location.hash);
  if(sharedRiven)port.postMessage({sharedRiven});
});
async function boot(){
  const ticket=location.hash.match(/^#finish=([\w-]{43})$/)?.[1];
  let failed=new URLSearchParams(location.search).has('error')||!!location.hash&&!ticket&&!sharedRiven;
  if(failed||ticket)history.replaceState(null,'','./?account=1'+(target?'&tool='+tool:'')+(moveFlag?'&move=1':''));
  if(moveFlag){
    if(!await beginMove().catch(()=>false)){
      $('moveHelp').hidden=true;
      return moveError(moveLabels.expired);
    }
  }
  if(failed&&!ticket){
    try{sessionStorage.removeItem('codex-sign-in-proof')}catch{}
  }
  let remembered=!!ticket;
  try{remembered||=localStorage.getItem(marker)==='1'}catch{}
  const releaseFrame=!incoming&&!failed&&remembered?mount(target,false,true):null;
  let wrong=false;
  if(ticket){
    let verifier;
    try{
      verifier=sessionStorage.getItem('codex-sign-in-proof');
      sessionStorage.removeItem('codex-sign-in-proof');
    }catch{}
    const claim=verifier?await request('claim',{ticket,verifier,...(incoming?{identity:incoming.identity,challenge:incoming.challenge}:{})}):{error:403};
    failed=!!claim.error;wrong=claim.error===409;
  }
  const serial=++reading;
  const started=opening?.response;
  opening=null;
  const data=failed?{error:401}:await request('load',incoming?{challenge,moving:true,moveChallenge:incoming.challenge}:{challenge},started);
  // Another tab may switch accounts or sign out after the server read and
  // before this tab receives the reply. Never mount that old account.
  if(serial!==reading){if(incoming)return moveError(moveLabels.changed);exit();return}
  if(!data.error){
    if(ticket)channel?.postMessage('login');
    if(incoming){
      // Recovery on this tab must subsequently use its own fresh challenge.
      return verifyMove(data,serial).catch(()=>moveError(moveLabels.expired));
    }
    start(data,undefined,releaseFrame,!!ticket);return;
  }
  if(sharedRiven&&!failed){
    // An expired login or an unavailable account service must not strand a shared link.
    if(data.error===401)remember(false);
    location.replace('./?guest=1&tool=riven'+sharedRiven);return;
  }
  discardFrame();entryReady();window.codexLaunchComplete();
  if(data.error!==401){if(incoming)return moveError(words[14],true);$('notice').textContent=words[14];return}
  if(!failed)remember(false);
  const options=await request('options');
  const providers=allowed.filter(p=>options.providers?.includes(p)&&(!incoming||p===incoming.provider));
  if(!providers.length){$('notice').textContent=words[14];return}
  for(const p of providers)$(p).hidden=false;
  $('oauth').hidden=false;
  if(failed||ticket)$('notice').textContent=wrong?moveLabels.wrong:words[16];
}
// Only public, release-versioned assets and validated catalogs use this cache.
window.codexOffline(async()=>{
  if(expired||recovering||busy||signingOut||conflict||rejected.size)return false;
  if(!active)return !$('oauth').hidden;
  if(pending||dirty())await sync();
  return active&&!signingOut&&!expired&&!pending&&!dirty()&&!conflict&&!rejected.size;
});
boot();
