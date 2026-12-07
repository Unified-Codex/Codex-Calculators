
(function(){
'use strict';
const $=id=>document.getElementById(id), el=$('relicApp');
const PROBS={rare:{intact:.02,exceptional:.04,flawless:.06,radiant:.10},uncommon:{intact:.11,exceptional:.13,flawless:.17,radiant:.20},common:{intact:.76/3,exceptional:.70/3,flawless:.60/3,radiant:.50/3}};
const RATES={intact:0,exceptional:25,flawless:50,radiant:100};
const FMT=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:4});
// Never display 100% for a probabilistic event. IEEE-754 arithmetic can
// round 1-(failureProbability) to 1 even while a failure remains possible.
const pct=(v,precision=2,guaranteed=false)=>{
 const step=Math.pow(10,-precision);
 const percent=Math.max(0,Math.min(100,Number.isFinite(v)?100*v:0));
 return (guaranteed?percent:Math.min(percent,100-step)).toFixed(precision)+'%';
};
const safeInt=(v,fallback,min,max)=>{let x=Number(v);return Number.isFinite(x)?Math.max(min,Math.min(max,Math.trunc(x))):fallback};
const KEY='codex-calcs-relic-settings-v1';
const controls={rarity:$('relicRarity'),refine:$('relicRefinement'),squad:$('relicSquad'),runs:$('relicRuns')};
try{const state=JSON.parse(localStorage.getItem(KEY)||'null');if(state){if(PROBS[state.rarity])controls.rarity.value=state.rarity;if(RATES[state.refine]!==undefined)controls.refine.value=state.refine;controls.squad.value=String(safeInt(state.squad,4,1,4));controls.runs.value=String(safeInt(state.runs,1,1,999));}}catch(e){}
const { BASE } = window.codex_relic_strings;
/* Relic labels use their own dictionary and the shared site language. */
const { I18N } = window.codex_relic_strings;
function lang(){return window.codexResolvedLanguage?.()||'en'}
function tr(k){return I18N[lang()]?.[k]||BASE[k]||k}
function tpl(key,params){return tr(key).replace(/\{(\w+)\}/g,(_,k)=>String(params[k]??''))}
function updateLanguage(){el.querySelectorAll('[data-relic-i18n]:not([data-relic-i18n="staggerDesc"])').forEach(n=>{n.textContent=tr(n.dataset.relicI18n)});el.querySelectorAll('[data-relic-option]').forEach(n=>{n.textContent=tr(n.dataset.relicOption)});}
function update(){
 let rarity=controls.rarity.value,refine=controls.refine.value;
 let squad=safeInt(controls.squad.value,4,1,4),runs=safeInt(controls.runs.value,1,1,999);
 const p=PROBS[rarity]?.[refine]??.1;
 const squadChance=1-Math.pow(1-p,squad);
 const anyChance=-Math.expm1(squad*runs*Math.log1p(-p)); // Numerically stable near 100%; the display still honors non-guaranteed outcomes.
 const avgRuns=runs*squadChance;
 // One matching relic per squad member: same chance of a first copy, different expected counts and mission totals.
 const staggerAvg=squad*p,shareAvg=squadChance;
 const extraChance=1-Math.pow(1-p,squad)-squad*p*Math.pow(1-p,squad-1);
 const fill=squad*(squad-1);
 $('relicIndividual').textContent=pct(p,2,p===1);
 $('relicSingle').textContent=pct(squadChance,2,p===1);
 $('relicTotal').textContent=pct(anyChance,2,p===1);
 $('relicExpected').textContent=avgRuns.toFixed(4);
 $('relicTogetherAvg').textContent=shareAvg.toFixed(4);
 $('relicStaggerAvg').textContent=staggerAvg.toFixed(4);
 $('relicTogetherMax').textContent='1';
 $('relicStaggerMax').textContent=String(squad);
 $('relicStaggerRuns').textContent=String(squad);
 $('relicOverlap').textContent=pct(extraChance);
 $('relicBothChance').textContent=pct(squadChance,2,p===1);
 $('relicFillers').textContent=String(fill);
 el.querySelector('[data-relic-i18n="staggerDesc"]').textContent=tpl('staggerDesc',{s:squad});
 const max=Math.max(staggerAvg,shareAvg,0.001);
 $('relicTogetherBar').style.width=(100*shareAvg/max).toFixed(2)+'%';
 $('relicStaggerBar').style.width=(100*staggerAvg/max).toFixed(2)+'%';
 $('relicSummary').textContent=tpl('summary',{runs: FMT(runs),p:pct(anyChance,2,p===1),copies:avgRuns.toFixed(4)});
 $('relicTakeaway').textContent=squad===1?tr('single'):tpl('takeaway',{s:squad,together:shareAvg.toFixed(4),stagger:staggerAvg.toFixed(4),gain:((staggerAvg/shareAvg-1)*100).toFixed(1),p:pct(squadChance)});
 try{localStorage.setItem(KEY,JSON.stringify({rarity,refine,squad,runs}))}catch(e){}
}
function refresh(){updateLanguage();update()}
Object.values(controls).forEach(n=>n.addEventListener(n.tagName==='INPUT'?'input':'change',update));
document.addEventListener('codex-language-changed',refresh);

document.addEventListener('calculator-view-change',evt=>{if(evt.detail.view==='relic')refresh()});
refresh();
window.CodexRelicMath={perRelic:(rarity,refine)=>PROBS[rarity]?.[refine],squadChance:(p,s)=>1-(1-p)**s,atLeastOne:(p,s,r)=>1-(1-p)**(s*r),expectedCopies:(p,s,r)=>r*(1-(1-p)**s),staggerExpected:(p,s)=>s*p,overlapChance:(p,s)=>1-(1-p)**s-s*p*(1-p)**(s-1)};
})();
