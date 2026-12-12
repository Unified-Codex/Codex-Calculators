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
let providers=[],mode='login',busy=false,binding,base={},prefs={},revision,port,timer,pending,conflict=false;
let signingOut=false,blocked=false,active=false;
function status(index,risk=false) {
  $('status').textContent=words[index];$('status').toggleAttribute('data-risk',risk);
  $('retry').hidden=index!==14;
  $('latest').hidden=![21,22].includes(index);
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
const titles={login:0,signup:4,forgot:5,verify:9,reset:23};
function form(next) {
  mode=next;
  $('notice').textContent='';
  $('title').textContent=$('submit').textContent=words[titles[next]];
  $('identity').textContent=words[next==='login'?2:6];
  $('loginId').type=next==='login'?'text':'email';
  $('credentials').hidden=!providers.includes('password');
  $('oauth').hidden=next!=='login'||!providers.some(p=>p!=='password');
  for(const name of ['google','discord']) $(name).hidden=!providers.includes(name);
  for(const name of ['signup','forgot','verify']) $(name).hidden=next!=='login'||$('credentials').hidden;
  $('back').hidden=next==='login';
  $('password').autocomplete=next==='login'?'current-password':'new-password';
  document.querySelector('label small').hidden=!['reset','signup'].includes(next);
  for(const [name,show] of [['code',['verify','reset'].includes(next)],['password',!['forgot','verify'].includes(next)]]) {
    const input=$(name);input.value='';
    input.parentElement.hidden=!show;input.disabled=!show;input.required=show;
  }
}
function reset() {
  active=false;clearTimeout(timer);port?.close();port=null;
  $('surface').replaceChildren();$('profile').close();
  $('desk').hidden=true;
  $('credentials').reset();$('alias').value='';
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
  if(!conflict&&!signingOut&&!blocked){status(13);timer=setTimeout(sync,delay)}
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
      if(data.error){status(22,true);return}
      const {key,value}=data;
      if(!keys.includes(key) || (value!==null && typeof value!=='string'))return;
      if(value===null)delete prefs[key];else prefs[key]=value;
      if(key==='riven-language-preference')language(value==='auto'?guestLanguage:value);
      blocked=!valid(prefs);
      if(blocked){status(24,true);return}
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
  $('alias').value=data.alias||'';
  $('manage').hidden=!providers.includes('password');
  $('entry').hidden=true;$('desk').hidden=false;active=true;
  status(11);mount();
}
function check(data) {
  if(!active)return false;
  if(data.error===401 || (!data.error && data.binding!==binding)){exit();return false}
  if(data.error){status(14,true);return false}
  return true;
}
async function save() {
  let snapshot={...prefs};
  let r=await request('save',{binding,revision,prefs:snapshot});
  if(r.error===409) {
    const cloud=await request('load');
    if(!check(cloud))return;
    const combined=merge(base,prefs,cloud.prefs);
    if(combined.conflicts.length){conflict=true;status(21,true);return}
    // Keep the frame's old baseline for untouched keys. Otherwise a subsequent
    // edit from an old UI could silently overwrite a newer device's value.
    snapshot={...prefs};
    r=await request('save',{binding,revision:cloud.revision,prefs:combined.prefs});
  }
  if(!check(r))return;
  base=snapshot;
  const changed=keys.some(k=>base[k]!==r.prefs[k]);
  if(!changed)revision=r.revision;
  status(changed?22:11);
}
async function sync() {
  clearTimeout(timer);
  if(!active||blocked||conflict)return;
  if(pending)await pending;
  if(!active||blocked||conflict)return;
  if(!dirty()){status(11);return}
  if(pending)return;
  status(13);
  pending=save().finally(()=>{pending=null});
  await pending;
  if(active && dirty() && $('retry').hidden && !conflict && !blocked && !signingOut)schedule();
}
async function refresh() {
  if(!active||pending||signingOut||blocked||conflict||document.hidden)return;
  if(dirty()){await sync();return}
  const r=await request('load');
  if(!check(r)||dirty()||pending)return;
  if(r.revision!==revision)status(22);else status(11);
}
document.addEventListener('visibilitychange',refresh);
window.addEventListener('online',refresh);
setInterval(refresh,120000);
$('retry').onclick=refresh;
$('latest').onclick=()=>{if(!dirty()||confirm(words[25]))exit()};
$('logout').onclick=async()=>{
  if(signingOut)return;
  signingOut=true;$('logout').disabled=true;
  $('surface').inert=true;
  await sync();
  if(!active)return;
  if((!dirty()&&!blocked)||confirm(words[25])) {
    const r=await request('logout',{binding});
    if(!r.error||r.error===401){channel?.postMessage('logout');exit();return}
    status(26,true);
  }
  signingOut=false;$('logout').disabled=false;$('surface').inert=false;
};
$('manage').onclick=()=>{$('aliasStatus').textContent='';$('profile').showModal()};
$('close').onclick=()=>$('profile').close();
$('aliasForm').onsubmit=async e=>{
  e.preventDefault();
  const r=await request('alias',{binding,alias:$('alias').value.trim().toLowerCase()});
  if(r.error===401){exit();return}
  if(r.error){$('aliasStatus').textContent=words[r.error===409?27:28];return}
  $('profile').close();
};
async function submit(op) {
  if(busy)return;
  busy=true;
  for(const btn of $('entry').querySelectorAll('button'))btn.disabled=true;
  $('notice').textContent='';
  try {
    const body={id:$('loginId').value};
    if(!$('code').disabled)body.otp=$('code').value;
    if(!$('password').disabled)body.password=$('password').value;
    $('password').value='';$('code').value='';
    const result=await request(op,body);
    if(result.error){$('notice').textContent=words[result.error===429?29:result.error===503?28:30];return}
    if(op==='signup'||op==='forgot'){form(op==='signup'?'verify':'reset');$('notice').textContent=words[31];return}
    if(op==='reset'){form('login');$('notice').textContent=words[32];channel?.postMessage('reset');return}
    channel?.postMessage('login');exit();
  } finally {
    busy=false;
    for(const btn of $('entry').querySelectorAll('button'))btn.disabled=false;
  }
}
$('credentials').onsubmit=e=>{e.preventDefault();submit(mode)};
for(const op of ['signup','forgot','verify','back'])$(op).onclick=()=>form(op==='back'?'login':op);
for(const provider of ['google','discord'])$(provider).onclick=async()=>{
  if(busy)return;
  busy=true;$('password').value='';
  const result=await request('oauth',{provider});
  if(result.url){location.assign(result.url);return}
  $('notice').textContent=words[result.error===429?29:28];busy=false;
};
async function boot(){
  const failed=location.search||location.hash;
  if(failed)history.replaceState(null,'','/');
  const options=await request('options');
  if(options.error){$('notice').textContent=words[28];return}
  providers=options.providers;
  const data=await request('load');
  if(!data.error){start(data);return}
  if(data.error!==401){$('notice').textContent=words[28];return}
  form('login');
  if(failed)$('notice').textContent=words[30];
}
boot();
