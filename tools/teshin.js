
(()=>{'use strict';
const app=document.getElementById('teshinApp');if(!app)return;
const $=id=>document.getElementById(id);
const WEEK=7*24*60*60*1000;
// Verified against Warframe's weekly World State on Nov 2, 2026 (Shotgun Riven Mod).
// Monday at 00:00 UTC is the authoritative rotation boundary; never use local Mondays.
const REFERENCE=Date.UTC(2026,10,2,0,0,0);
const REWARDS=[
 {name:'Umbra Forma Blueprint',price:150},
 {name:'50,000 Kuva',price:55},
 {name:'Kitgun Riven Mod',price:75},
 {name:'3× Forma',price:75},
 {name:'Zaw Riven Mod',price:75},
 {name:'30,000 Endo',price:150},
 {name:'Rifle Riven Mod',price:75},
 {name:'Shotgun Riven Mod',price:75}
];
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
const stateAt=now=>{
 const delta=Math.floor((now-REFERENCE)/WEEK);
 return {number:((7+delta)%8+8)%8,start:REFERENCE+delta*WEEK, end:REFERENCE+(delta+1)*WEEK};
};
let currentWeek=Number.NaN;
const PURCHASE_KEY='codex-teshin-weekly-purchase-v1';
function purchased(week){try{const data=JSON.parse(localStorage.getItem(PURCHASE_KEY)||'{}');return data.start===week&&data.bought===true;}catch{return false}}
window.codexHonorsNow=()=>{
  const week=stateAt(Date.now());
  return {...REWARDS[week.number],end:week.end,bought:purchased(week.start)};
};
function savePurchase(start,bought){window.codexPreferences.write(PURCHASE_KEY,JSON.stringify({start,bought}))}
function el(tag,cls,txt){const node=document.createElement(tag);if(cls)node.className=cls;if(txt!==undefined)node.textContent=txt;return node}
function formatDuration(ms){let left=Math.max(0,Math.ceil(ms/1000));const days=Math.floor(left/86400);left%=86400;const hours=Math.floor(left/3600);left%=3600;const minutes=Math.floor(left/60),secs=left%60;
 return `${days}d ${String(hours).padStart(2,'0')}h ${String(minutes).padStart(2,'0')}m ${String(secs).padStart(2,'0')}s`;
}
function render(){
 const now=Date.now(),w=stateAt(now),n=REWARDS[w.number],next=REWARDS[(w.number+1)%8];currentWeek=w.start;
 $('teshinTitle').textContent=t('title');$('teshinSubtitle').textContent=t('subtitle');$('teshinCycleTag').textContent=t('cycle');
 $('teshinCurrentHeading').textContent=t('current');$('teshinNextHeading').textContent=t('next');
 $('teshinCurrentName').textContent=rivenUi(n.name);$('teshinNextName').textContent=rivenUi(next.name);
 $('teshinCurrentCost').textContent=String(n.price);$('teshinNextCost').textContent=String(next.price);
 $('teshinEssenceLabel').textContent=t('essence');$('teshinNextEssenceLabel').textContent=t('essence');
 $('teshinWeekNumber').textContent=t('week').replace('{n}',String(w.number+1));
 $('teshinResetLabel').textContent=t('reset');$('teshinScheduleTitle').textContent=t('schedule');$('teshinScheduleDesc').textContent=t('scheduleDesc');
 $('teshinResetDate').textContent=date(w.end,dateOpts);$('teshinCurrentDates').textContent=date(w.start,shortOpts)+' – '+date(w.end,shortOpts);
 $('teshinNote').textContent=t('note');$('teshinSourceLink').textContent=t('source');
 $('teshinTimezone').textContent=t('zone')+': '+(window.codexTime?.zone?.()||Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC').replaceAll('_',' ');
 const purchasedBox=$('teshinPurchased');purchasedBox.checked=purchased(w.start);$('teshinPurchasedLabel').textContent=t(purchasedBox.checked?'marked':'mark');
 const umbra=(8-w.number)%8;
 $('teshinNextUmbra').textContent=t('umbra')+': '+(umbra===0?t('thisWeek'):t('inWeeks').replace('{n}',String(umbra)));
 const grid=$('teshinWeeks');grid.replaceChildren();
 for(let step=0;step<8;step++){
  const i=(w.number+step)%8,reward=REWARDS[i],start=w.start+step*WEEK;
  const card=el('article','teshin-week'+(step===0?' current':step===1?' next':''));
  const head=el('div','teshin-week-header');head.append(el('span','',t('week').replace('{n}',String(i+1))));
  if(step<=1)head.append(el('b','',t(step===0?'now':'upNext')));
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
 if(document.hidden||document.documentElement.dataset.calculatorView!=='teshin')return;
 render();timer=setInterval(tick,1000);
}
document.addEventListener('visibilitychange',watch);
window.codexPreferences.watch(PURCHASE_KEY,watch);
})();
