import {keys,valid,merge} from './preferences.mjs';
import {languages} from './words.mjs';
const $=id=>document.getElementById(id);
const guestLanguage=navigator.language.split('-')[0];
let words;
function language(lang) {
  const key=Object.hasOwn(languages,lang)?lang:'en';
  words=languages[key];
  document.documentElement.lang=key;
  document.documentElement.dir=key==='ar'?'rtl':'ltr';
  for(const el of document.querySelectorAll('[data-t]')) el.textContent=words[el.dataset.t];
}
language(guestLanguage);
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('codex-accounts'):null;
let busy=false,binding,base={},prefs={},revision,port,timer,pending,conflict=false;
let signingOut=false,blocked=false,active=false;
function status(index,risk=false) {
  $('status').textContent=words[index];$('status').toggleAttribute('data-risk',risk);
  $('retry').hidden=index!==6;
  $('latest').hidden=![9,10].includes(index);
}
async function request(op,body={}) {
  let res;
  try {
    res=await fetch('/api/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-Codex':'1'},
      body:JSON.stringify(body),credentials:'same-origin',cache:'no-store',redirect:'error',
      signal:AbortSignal.timeout(15000)});
    if(!res.ok) return {error:res.status};
    return await res.json();
  } catch {return {error:503}}
}
function reset() {
  active=false;clearTimeout(timer);port?.close();port=null;
  $('surface').replaceChildren();
  binding=null;base={};prefs={};revision=null;
}
function exit() {reset();location.replace('/')}
channel?.addEventListener('message',()=>{if(active)exit()});
window.addEventListener('pagehide',reset);
window.addEventListener('pageshow',e=>{if(e.persisted)exit()});
function dirty() {return keys.some(k=>prefs[k]!==base[k])}
window.addEventListener('beforeunload',e=>{
  if(active&&!signingOut&&(dirty()||pending||blocked)){e.preventDefault();e.returnValue=true}
});
function schedule(delay=650) {
  clearTimeout(timer);
  if(!conflict&&!signingOut&&!blocked){status(5);timer=setTimeout(sync,delay)}
}
function mount() {
  const frame=document.createElement('iframe'),nonce=crypto.randomUUID();
  frame.title='Codex Calcs';
  frame.setAttribute('sandbox','allow-scripts allow-downloads allow-modals allow-popups allow-popups-to-escape-sandbox');
  frame.setAttribute('aria-busy','true');
  frame.src='/tools.html#'+nonce;
  function connected(event) {
    if(event.origin!=='null'||event.source!==frame.contentWindow||event.data?.nonce!==nonce||event.ports.length!==1)return;
    window.removeEventListener('message',connected);
    port=event.ports[0];
    port.onmessage=({data})=>{
      if(!active || signingOut || !data)return;
      if(data.ready){frame.removeAttribute('aria-busy');return}
      if(data.error){status(10,true);return}
      const {key,value}=data;
      if(!keys.includes(key) || (value!==null && typeof value!=='string'))return;
      if(value===null)delete prefs[key];else prefs[key]=value;
      if(key==='riven-language-preference')language(value==='auto'?guestLanguage:value);
      blocked=!valid(prefs);
      if(blocked){status(11,true);return}
      schedule();
    };
    port.postMessage(prefs);
  }
  window.addEventListener('message',connected);
  $('surface').replaceChildren(frame);
}
function start(data) {
  binding=data.binding;revision=data.revision;base=data.prefs;prefs={...base};
  const lang=base['riven-language-preference'];
  if(lang && lang!=='auto')language(lang);
  $('entry').hidden=true;$('desk').hidden=false;active=true;
  status(3);mount();
}
function check(data) {
  if(!active)return false;
  if(data.error===401 || (!data.error && data.binding!==binding)){exit();return false}
  if(data.error){status(6,true);return false}
  return true;
}
async function save() {
  let snapshot={...prefs};
  let r=await request('save',{binding,revision,prefs:snapshot});
  if(r.error===409) {
    const cloud=await request('load');
    if(!check(cloud))return;
    const combined=merge(base,prefs,cloud.prefs);
    if(combined.conflicts.length){conflict=true;status(9,true);return}
    // Keep the frame's old baseline for untouched keys. Otherwise a subsequent
    // edit from an old UI could silently overwrite a newer device's value.
    snapshot={...prefs};
    r=await request('save',{binding,revision:cloud.revision,prefs:combined.prefs});
  }
  if(!check(r))return;
  base=snapshot;
  const changed=keys.some(k=>base[k]!==r.prefs[k]);
  if(!changed)revision=r.revision;
  status(changed?10:3);
}
async function sync() {
  clearTimeout(timer);
  if(!active||blocked||conflict)return;
  if(pending)await pending;
  if(!active||blocked||conflict)return;
  if(!dirty()){status(3);return}
  if(pending)return;
  status(5);
  pending=save().finally(()=>{pending=null});
  await pending;
  if(active && dirty() && $('retry').hidden && !conflict && !blocked && !signingOut)schedule();
}
async function refresh() {
  if(!active||pending||signingOut||blocked||conflict||document.hidden)return;
  if(dirty()){await sync();return}
  const r=await request('load');
  if(!check(r)||dirty()||pending)return;
  if(r.revision!==revision)status(10);else status(3);
}
document.addEventListener('visibilitychange',refresh);
window.addEventListener('online',refresh);
setInterval(refresh,120000);
$('retry').onclick=refresh;
$('latest').onclick=()=>{if(!dirty()||confirm(words[12]))exit()};
$('logout').onclick=async()=>{
  if(signingOut)return;
  signingOut=true;$('logout').disabled=true;
  $('surface').inert=true;
  await sync();
  if(!active)return;
  if((!dirty()&&!blocked)||confirm(words[12])) {
    const r=await request('logout',{binding});
    if(!r.error||r.error===401){channel?.postMessage('logout');exit();return}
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
  signingOut=true;
  clearTimeout(timer);
  $('remove').disabled=confirmField.disabled=$('cancelDelete').disabled=true;
  $('deleteError').textContent='';
  await pending;
  if(!active)return;
  const result=await request('delete',{binding,confirmation:confirmField.value});
  if(!result.error||result.error===401){channel?.postMessage('logout');exit();return}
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
  const result=await request('oauth',{provider});
  if(result.url){
    const url=new URL(result.url);
    if(/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url.origin) &&
       url.pathname==='/auth/v1/authorize' && url.searchParams.get('provider')===provider &&
       url.searchParams.get('redirect_to')===location.origin+'/callback'){
      location.assign(url.href);return;
    }
  }
  for(const p of allowed)$(p).disabled=false;
  $('notice').textContent=words[result.error===429?15:14];busy=false;
};
async function boot(){
  const signedIn=location.search==='?signed-in=1',failed=location.search||location.hash;
  if(failed)history.replaceState(null,'','/');
  const options=await request('options');
  if(options.error){$('notice').textContent=words[14];return}
  const providers=allowed.filter(p=>options.providers?.includes(p));
  if(!providers.length){$('notice').textContent=words[14];return}
  const data=await request('load');
  if(!data.error){
    if(signedIn)channel?.postMessage('login');
    start(data);return;
  }
  if(data.error!==401){$('notice').textContent=words[14];return}
  for(const p of providers)$(p).hidden=false;
  $('oauth').hidden=false;
  if(failed)$('notice').textContent=words[16];
}
boot();
