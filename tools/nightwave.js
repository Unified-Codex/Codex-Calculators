
(()=>{'use strict';
const fields={title:'nightwaveTitle',sub:'nwSubtitle',progressTitle:'nwProgressTitle',rank:'nwCurrentRankLabel',rankHint:'nwCurrentRankHint',progress:'nwProgressLabel',progressHint:'nwProgressHint',target:'nwTargetRankLabel',weekTitle:'nwWeekTitle',daily:'nwDailiesLabel',weekly:'nwWeekliesLabel',weeklyHint:'nwWeekliesHint',elite:'nwElitesLabel',calculate:'nwCalculate'};
const { EN, changes, reset:resetNotice, forecast } = window.codex_nightwave_strings;

const root=document.getElementById('nightwaveApp');if(!root)return;
const result=document.getElementById('nwResult');let lastCalculated=false;
function lang(){return window.codexResolvedLanguage?.()||'en';}
const projection=()=>forecast[lang()]||forecast.en;
// Both views use the same public names and dates. Keep the longer objective
// fallback dictionary in the on-demand challenge view.
function challenge(act,seasonEnd=Infinity){
 const start=act?.activation==null?0:Date.parse(act.activation);
 const end=Math.min(seasonEnd,Date.parse(act?.expiry));
 const clean=value=>typeof value==='string'?value.replace(/\[PH\]\s*/gi,'').trim():'';
 const raw=clean(act?.title),title=raw.replace(/^Season (?:Daily|Weekly(?: Hard)?|Elite Weekly) /i,'').trim();
 if(!title||!(end>start))return null;
 const tier=act.isDaily===true?'actDaily':act.isElite===true?'actElite':'actWeekly';
 const value=act.reputation;
 if(value!=null&&(!Number.isSafeInteger(value)||value<=0))return null;
 const source=clean(act.desc)?act.desc:act.description,text=clean(source);
 const stub=text===raw||text===title||/\[ph\]/i.test(source)&&/\bdesc(?:ription)?[.!]?$/i.test(text);
 return {start,end,title,desc:stub?'':text,tier,value};
}
function l(k){return changes[lang()]?.[k]??EN[k];}
function translate(){
 for(const [key,id] of Object.entries(fields))document.getElementById(id).textContent=l(key);
 const words=window.codex_nightwave_strings.acts[lang()]||window.codex_nightwave_strings.acts.en;
 document.getElementById('nwCalculatorTitle').textContent=words.calculator;
 document.getElementById('nwChallengesTitle').textContent=words.challenges;
 document.getElementById('nwJumpLabel').textContent=words.challenges;
 document.querySelector('#nwRefresh span').textContent=(window.dashboardWords[lang()]||window.dashboardWords.en).refresh;
 refreshResult();
}
function num(id,min,max){const v=document.getElementById(id).value.trim();if(!/^\d+$/.test(v))throw Error('invalid');const n=Number(v);if(!Number.isSafeInteger(n)||n<min||n>max)throw Error('invalid');return n;}
const MS_DAY=86400000;
function nextDaily(){const now=Date.now();return new Date(Math.floor(now/MS_DAY)*MS_DAY+MS_DAY)}
const standing={rank:10000,daily:1000,weekly:4500,elite:7000,weeklies:5,elites:2};
function nextUtcDay(dt){return new Date(dt.getTime()+MS_DAY)}
function isWeeklyResetUTC(dt){return dt.getUTCDay()===1;}
function fmt(n){return n.toLocaleString(lang()==='en'?'en-US':lang());}
function output(title,big,description,details){result.hidden=false;result.replaceChildren();const h=document.createElement('h2');h.textContent=title;result.append(h);if(big){const b=document.createElement('div');b.className='nw-big';b.textContent=big;result.append(b);}const p=document.createElement('p');p.textContent=description;result.append(p);if(details){const d=document.createElement('div');d.className='nw-details';for(const [label,value] of details){const row=document.createElement('div');row.textContent=label+': '+value;d.append(row);}result.append(d);}}
let resetAt=0,resetTimer,seasonEnd=Infinity,notice;
window.codexNightwave={challenge,setDeadline(end){
 if(end===seasonEnd)return;
 checkReset();
 seasonEnd=end;
 if(lastCalculated)calculate();
}};
function checkReset(){
 clearTimeout(resetTimer);
 if(!resetAt)return;
 const boundary=Math.min(resetAt,seasonEnd);
 if(Date.now()>=boundary){
   lastCalculated=false;
   notice=seasonEnd<resetAt?()=>projection().ended:()=>resetNotice[lang()]||resetNotice.en;
   resetAt=0;
   result.hidden=false;
   result.textContent=notice();
 }else if(!document.hidden&&document.documentElement.dataset.calculatorView==='nightwave'){
   resetTimer=setTimeout(checkReset,Math.min(MS_DAY,boundary-Date.now()+10));
 }
}
function refreshResult(){
 checkReset();
 if(lastCalculated)calculate();
 else if(notice)result.textContent=notice();
}
function calculate(){
 lastCalculated=true;notice=null;
 if(seasonEnd<=Date.now())seasonEnd=Infinity;
 clearTimeout(resetTimer);resetAt=0;
let rank,progress,target,daily,weekly,elite;try{rank=num('nwCurrentRank',0,30);progress=num('nwProgress',0,9999);target=num('nwTargetRank',0,30);daily=num('nwDailies',0,3);weekly=num('nwWeeklies',0,10);elite=num('nwElites',0,5);}catch{output(l('invalid'),'','');return;}
const initial=rank*standing.rank+progress,needed=target*standing.rank;let rep=initial;if(rep>=needed){output(l('already'),' ',l('alreadyDesc'),[[l('start'),fmt(initial)],[l('needed'),fmt(needed)]]);return;}
resetAt=nextDaily().getTime();checkReset();
rep+=daily*standing.daily+weekly*standing.weekly+elite*standing.elite;if(rep>=needed){output(l('today'),window.codexTime.format(Date.now(),{year:'numeric',month:'long',day:'numeric'},lang()),l('todayDesc'),[[l('after'),fmt(rep)],[l('needed'),fmt(needed)]]);return;}
 const date=when=>window.codexTime.format(when,{weekday:'long',year:'numeric',month:'long',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'},lang());
 let reset=new Date(resetAt),days=0,weeks=0;
 for(let i=0;i<3650;i++){
   // The season end is exclusive. A reset at that instant belongs to the next season.
   if(reset.getTime()>=seasonEnd){
     const words=window.dashboardWords[lang()]||window.dashboardWords.en;
     output(words.end+' '+date(seasonEnd),'',projection().limited,[[l('start'),fmt(initial)],[l('needed'),fmt(needed)]]);
     return;
   }
   days++;rep+=standing.daily;
   if(isWeeklyResetUTC(reset)){rep+=standing.weeklies*standing.weekly+standing.elites*standing.elite;weeks++}
   if(rep>=needed)break;
   reset=nextUtcDay(reset);
 }
 if(rep<needed){output(l('out'),' ',l('outDesc'));return}
 const counts=l('days')+': '+days+' · '+l('weeks')+': '+weeks;
 output(l('estimated'),date(reset),Number.isFinite(seasonEnd)?counts:counts+' · '+projection().unknown,
   [[l('start'),fmt(initial)],[l('finish'),fmt(rep)],[l('needed'),fmt(needed)]]);
}
root.addEventListener('input',()=>{
  lastCalculated=false;notice=null;
  resetAt=0;clearTimeout(resetTimer);
  result.hidden=true;
  result.replaceChildren();
});
document.getElementById('nwCalculate').addEventListener('click',calculate);
document.getElementById('nwJump').addEventListener('click',()=>{
  document.getElementById('nwChallengesTitle').focus({preventScroll:true});
  document.getElementById('nwChallenges').scrollIntoView();
});
document.addEventListener('codex-language-changed',translate);document.addEventListener('codex-timezone-change',refreshResult);
document.addEventListener('visibilitychange',checkReset);
document.addEventListener('calculator-view-change',e=>{if(e.detail.view==='nightwave')translate();else clearTimeout(resetTimer);});
translate();
})();
