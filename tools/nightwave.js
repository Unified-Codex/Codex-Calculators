
(()=>{'use strict';
const fields={title:'nightwaveTitle',sub:'nwSubtitle',progressTitle:'nwProgressTitle',rank:'nwCurrentRankLabel',rankHint:'nwCurrentRankHint',progress:'nwProgressLabel',progressHint:'nwProgressHint',target:'nwTargetRankLabel',weekTitle:'nwWeekTitle',weekly:'nwWeekliesLabel',weeklyHint:'nwWeekliesHint',elite:'nwElitesLabel',calculate:'nwCalculate',card:'nightwaveCardDescription'};
const { EN, changes } = window.codex_nightwave_strings;

const locales={en:EN};for(const [key,val] of Object.entries(changes))locales[key]={...EN,...val};
const root=document.getElementById('nightwaveApp');if(!root)return;
const result=document.getElementById('nwResult');let lastCalculated=false;
function lang(){const code=(window.codexResolvedLanguage?.()||document.documentElement.lang||'en').toLowerCase().split('-')[0];return locales[code]?code:'en';}
function l(k){return locales[lang()][k];}
function translate(){for(const [key,id] of Object.entries(fields)){const node=document.getElementById(id);if(node)node.textContent=l(key);}if(lastCalculated)calculate();}
function num(id,min,max){const v=document.getElementById(id).value.trim();if(!/^\d+$/.test(v))throw Error('invalid');const n=Number(v);if(!Number.isSafeInteger(n)||n<min||n>max)throw Error('invalid');return n;}
const MS_DAY=86400000;
function nextDaily(){const now=Date.now();return new Date(Math.floor(now/MS_DAY)*MS_DAY+MS_DAY)}
const standing={rank:10000,daily:1000,weekly:4500,elite:7000,weeklies:5,elites:2};
function nextUtcDay(dt){return new Date(dt.getTime()+MS_DAY)}
function isWeeklyResetUTC(dt){return dt.getUTCDay()===1;}
function fmt(n){return n.toLocaleString(lang()==='en'?'en-US':lang());}
function output(title,big,description,details){result.hidden=false;result.replaceChildren();const h=document.createElement('h2');h.textContent=title;result.append(h);if(big){const b=document.createElement('div');b.className='nw-big';b.textContent=big;result.append(b);}const p=document.createElement('p');p.textContent=description;result.append(p);if(details){const d=document.createElement('div');d.className='nw-details';for(const [label,value] of details){const row=document.createElement('div');row.textContent=label+': '+value;d.append(row);}result.append(d);}}
function calculate(){lastCalculated=true;let rank,progress,target,weekly,elite;try{rank=num('nwCurrentRank',0,30);progress=num('nwProgress',0,9999);target=num('nwTargetRank',0,30);weekly=num('nwWeeklies',0,10);elite=num('nwElites',0,5);}catch{output(l('invalid'),'','');return;}
const initial=rank*standing.rank+progress,needed=target*standing.rank;let rep=initial;if(rep>=needed){output(l('already'),' ',l('alreadyDesc'),[[l('start'),fmt(initial)],[l('needed'),fmt(needed)]]);return;}
rep+=weekly*standing.weekly+elite*standing.elite;if(rep>=needed){output(l('today'),window.codexTime.format(Date.now(),{year:'numeric',month:'long',day:'numeric'},lang()),l('todayDesc'),[[l('after'),fmt(rep)],[l('needed'),fmt(needed)]]);return;}
let reset=nextDaily(),days=0,weeks=0;for(let i=0;i<3650;i++){days++;rep+=standing.daily;if(isWeeklyResetUTC(reset)){rep+=standing.weeklies*standing.weekly+standing.elites*standing.elite;weeks++;}if(rep>=needed)break;reset=nextUtcDay(reset);}
if(rep<needed){output(l('out'),' ',l('outDesc'));return;}const date=window.codexTime.format(reset,{weekday:'long',year:'numeric',month:'long',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'},lang());output(l('estimated'),date,`${l('days')}: ${days} · ${l('weeks')}: ${weeks}`,[[l('start'),fmt(initial)],[l('finish'),fmt(rep)],[l('needed'),fmt(needed)]]);
}
root.addEventListener('input',()=>{
  lastCalculated=false;
  result.hidden=true;
  result.replaceChildren();
});
document.getElementById('nwCalculate').addEventListener('click',calculate);
document.addEventListener('codex-language-changed',translate);document.addEventListener('codex-timezone-change',()=>{if(lastCalculated)calculate()});
document.addEventListener('calculator-view-change',e=>{if(e.detail.view==='nightwave')translate();});
translate();
})();
