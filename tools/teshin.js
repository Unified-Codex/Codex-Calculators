
(()=>{'use strict';
const app=document.getElementById('teshinApp');if(!app)return;
const $=id=>document.getElementById(id);
const {WEEK,REWARDS,stateAt,PURCHASE_KEY,purchased}=window.codexHonorsRotation;
const { TEXT } = window.codex_teshin_strings;

function lang(){return TEXT[document.documentElement.lang]||TEXT.en}
function t(key){return lang()[key]||TEXT.en[key]||key}
function date(ts,opts){
 try{if(window.codexTime?.format)return window.codexTime.format(ts,opts);
   return new Intl.DateTimeFormat(document.documentElement.lang||'en',{...opts,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}).format(new Date(ts));}
 catch{return new Date(ts).toUTCString()}
}
const dateOpts={weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'};
const shortOpts={month:'short',day:'numeric'};
let currentWeek=Number.NaN;
function savePurchase(start,bought){window.codexPreferences.write(PURCHASE_KEY,JSON.stringify({start,bought}))}
function el(tag,cls,txt){const node=document.createElement(tag);if(cls)node.className=cls;if(txt!==undefined)node.textContent=txt;return node}
function formatDuration(ms){let left=Math.max(0,Math.ceil(ms/1000));const days=Math.floor(left/86400);left%=86400;const hours=Math.floor(left/3600);left%=3600;const minutes=Math.floor(left/60),secs=left%60;
 return `${days}d ${String(hours).padStart(2,'0')}h ${String(minutes).padStart(2,'0')}m ${String(secs).padStart(2,'0')}s`;
}

// Stars follow a reward across rotations, independently of its weekly purchase.
const scope='teshin',key=window.codexAlertTools[scope].key;
const prefs=window.codexPreferences,desktop=window.codexDesktop;
const sounds=['','void','sonar','orokin','surge',...window.warframeCues.ids];
const sound=$('teshinSound'),volume=$('teshinVolume'),preview=$('teshinPreview');
function settings(){
 const saved=prefs.readJSON(key,{});
 const favorites=REWARDS.filter(({id})=>Array.isArray(saved.favorites)&&saved.favorites.includes(id)).map(r=>r.id);
 return {favorites,sound:sounds.includes(saved.sound)?saved.sound:'void',
  volume:Number.isInteger(saved.volume)&&saved.volume>=1&&saved.volume<=100?saved.volume:55};
}
let config=settings();
const player=window.createFissureAudio(()=>!!config.sound&&config.favorites.length>0);
const words=()=> (window.fissureFavoriteWords[document.documentElement.lang]||window.fissureFavoriteWords.en).split('|');
function star(button,reward){
 const selected=config.favorites.includes(reward.id);
 button.type='button';button.dataset.reward=reward.id;
 button.setAttribute('aria-pressed',String(selected));
 button.title=words()[selected?15:14]+' · '+rivenUi(reward.name);
 button.setAttribute('aria-label',button.title);
 button.textContent=selected?'★':'☆';
}
function audioStatus(){
 preview.disabled=volume.disabled=!config.sound;
 $('teshinAudioNote').textContent=config.sound&&config.favorites.length&&!player.ready()?words()[17]:'';
}
function controls(){
 for(const button of app.querySelectorAll('button[data-reward]'))star(button,REWARDS.find(r=>r.id===button.dataset.reward));
 sound.value=config.sound;volume.value=config.volume;audioStatus();
}
function labels(){
 const w=words(),locale=document.documentElement.lang;
 $('teshinAlertHint').textContent=t('alerts');
 $('teshinSoundLabel').textContent=w[2];$('teshinVolumeLabel').textContent=w[9];
 preview.textContent=w[10];
 sound.replaceChildren(...sounds.map((id,i)=>new Option(window.warframeCues.label(id,locale)??w[i+3],id)));
 sound.value=config.sound;volume.value=config.volume;audioStatus();
}
function edit(apply,favoritesChanged=false){
 prefs.edit(key,()=>{
  const next=settings();
  apply(next);
  if(prefs.writeJSON(key,next)){
   config=next;
   if(favoritesChanged)window.codexPushControls.changed();
  }
  controls();observeWeek();
 });
}
app.addEventListener('click',event=>{
 const id=event.target.closest('button[data-reward]')?.dataset.reward;
 if(!id||!REWARDS.some(r=>r.id===id))return;
 // Another tab may apply the same change before the write lock is granted.
 const remove=config.favorites.includes(id);
 if(config.sound&&!remove)player.unlock(true);
 edit(next=>{
  const i=next.favorites.indexOf(id);
  if(remove&&i>=0)next.favorites.splice(i,1);
  if(!remove&&i<0)next.favorites.push(id);
 },true);
});
function playPreview(id=config.sound){
 if(id)player.preview(id,Number(volume.value));
 setTimeout(audioStatus,300);
}
sound.onchange=()=>{
 const id=sound.value;player.stop();playPreview(id);
 edit(next=>{next.sound=id});
};
preview.onclick=()=>playPreview();
volume.oninput=()=>player.volume(Number(volume.value));
volume.onchange=()=>{
 const level=Number(volume.value);
 edit(next=>{next.volume=level});
};
prefs.watch(key,()=>{
 const next=settings();
 if(config.sound!==next.sound)player.stop();
 config=next;player.volume(config.volume);controls();observeWeek();
});

// Observe the reset even on other tools. Never alert on first load, starring
// this week's reward, changing a display setting or returning days later.
let resetTimer,observedStart,watching=[],pending;
function flush(){
 const alert=pending;
 if(!alert)return;
 if(!alert.matches()||!config.sound){pending=null;return}
 if(!player.ready())return;
 pending=null;
 const {id,end,matches}=alert;
 window.codexAlerts.once(scope,[[id,end]],()=>{
  if(!matches()||!config.sound||!player.ready()||prefs.readJSON(key+'-heard')===id)return;
  if(!window.codexMemory)prefs.writeJSON(key+'-heard',id);
  player.play(config.sound,config.volume);
 });
}
function observeWeek(){
 clearTimeout(resetTimer);
 const now=Date.now(),w=stateAt(now),reward=REWARDS[w.number];
 const id='teshin|'+w.start,end=w.start+3600000;
 const matches=()=>Date.now()>=w.start&&Date.now()<end&&config.favorites.includes(reward.id);
 if(w.start>observedStart&&watching.includes(reward.id)&&matches()){
  if(desktop.enabled(scope))desktop.notify(scope,id,end,
   rivenUi(reward.name)+' · '+reward.price+' '+t('essence'),{start:w.start,matches});
  if(config.sound)pending={id,end,matches};
 }
 observedStart=w.start;
 watching=config.sound||desktop.enabled(scope)?config.favorites:[];
 if(watching.length)resetTimer=setTimeout(observeWeek,w.end-now);
 flush();
}
for(const event of ['keydown','click'])document.addEventListener(event,()=>{
 if(pending)setTimeout(flush,100);
});
desktop.bind(scope,observeWeek,()=>playPreview());
window.addEventListener('pageshow',observeWeek);
observeWeek();

function render(){
 observeWeek();
 const now=Date.now(),w=stateAt(now),n=REWARDS[w.number],next=REWARDS[(w.number+1)%8];currentWeek=w.start;
 labels();star($('teshinCurrentStar'),n);star($('teshinNextStar'),next);
 $('teshinTitle').textContent=t('title');$('teshinSubtitle').textContent=t('subtitle');$('teshinCycleTag').textContent=t('cycle');
 $('teshinCurrentHeading').textContent=t('current');$('teshinNextHeading').textContent=t('next');
 $('teshinCurrentName').textContent=rivenUi(n.name);$('teshinNextName').textContent=rivenUi(next.name);
 $('teshinCurrentCost').textContent=String(n.price);$('teshinNextCost').textContent=String(next.price);
 $('teshinEssenceLabel').textContent=t('essence');$('teshinNextEssenceLabel').textContent=t('essence');
 $('teshinWeekNumber').textContent=t('week').replace('{n}',String(w.number+1));
 $('teshinResetLabel').textContent=t('reset');$('teshinScheduleTitle').textContent=t('schedule');$('teshinScheduleDesc').textContent=t('scheduleDesc');
 $('teshinResetDate').textContent=date(w.end,dateOpts);$('teshinCurrentDates').textContent=date(w.start,shortOpts)+' – '+date(w.end-1,shortOpts);
 $('teshinNote').textContent=window.codexAccountText?.().teshin||t('note');$('teshinSourceLink').textContent=t('source');
 $('teshinTimezone').textContent=t('zone')+': '+(window.codexTime?.zone?.()||Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC').replaceAll('_',' ');
 const purchasedBox=$('teshinPurchased');purchasedBox.checked=purchased(w.start);$('teshinPurchasedLabel').textContent=t(purchasedBox.checked?'marked':'mark');
 const umbra=(8-w.number)%8;
 const available=umbra===0?t('thisWeek'):new Intl.RelativeTimeFormat(document.documentElement.lang||'en').format(umbra,'week');
 $('teshinNextUmbra').textContent=t('umbra')+': '+available;
 const grid=$('teshinWeeks');grid.replaceChildren();
 for(let step=0;step<8;step++){
  const i=(w.number+step)%8,reward=REWARDS[i],start=w.start+step*WEEK;
  const card=el('article','teshin-week'+(step===0?' current':step===1?' next':''));
  const head=el('div','teshin-week-header');head.append(el('span','',t('week').replace('{n}',String(i+1))));
  if(step<=1)head.append(el('b','',t(step===0?'now':'upNext')));
  const button=el('button','teshin-star');button.dataset.localized='';star(button,reward);head.append(button);
  card.append(head,el('div','teshin-week-name',rivenUi(reward.name)));
  const price=el('div','teshin-week-price');price.append(el('strong','',String(reward.price)),document.createTextNode(t('essence')));card.append(price);
  card.append(el('div','teshin-week-date',date(start,dateOpts)));grid.append(card);
 }
 tick();
}
function tick(){const now=Date.now();if(!Number.isFinite(currentWeek)||stateAt(now).start!==currentWeek){render();return}
 $('teshinCountdown').textContent=formatDuration(stateAt(now).end-now);
}
$('teshinPurchased').addEventListener('change',event=>{
 const w=stateAt(Date.now());if(w.start!==currentWeek){render();return}
 savePurchase(w.start,!!event.target.checked);$('teshinPurchasedLabel').textContent=t(event.target.checked?'marked':'mark');
});
document.addEventListener('codex-language-changed',render);
document.addEventListener('codex-timezone-change',render);
document.addEventListener('calculator-view-change',watch);
let timer;
function watch(){
 clearInterval(timer);
 if(document.hidden||document.documentElement.dataset.calculatorView!=='teshin'){observeWeek();return}
 render();timer=setInterval(tick,1000);
}
document.addEventListener('visibilitychange',watch);
window.codexPreferences.watch(PURCHASE_KEY,watch);
})();
