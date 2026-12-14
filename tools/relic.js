
(function(){
'use strict';
const $=id=>document.getElementById(id), el=$('relicApp');
const math=window.CodexRelicMath;
const FMT=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:4});
// Never display 100% for a probabilistic event. IEEE-754 arithmetic can
// round 1-(failureProbability) to 1 even while a failure remains possible.
const pct=(v,precision=2,guaranteed=false)=>{
 const step=Math.pow(10,-precision);
 const percent=Math.max(0,Math.min(100,Number.isFinite(v)?100*v:0));
 return (guaranteed?percent:Math.min(percent,100-step)).toFixed(precision)+'%';
};
function safeInt(v,fallback,min,max){
 if(typeof v!=='number'&&!(typeof v==='string'&&v.trim()))return fallback;
 const x=Number(v);
 return Number.isFinite(x)?Math.max(min,Math.min(max,Math.trunc(x))):fallback;
}
const KEY='codex-calcs-relic-settings-v1';
const controls={rarity:$('relicRarity'),refine:$('relicRefinement'),squad:$('relicSquad'),runs:$('relicRuns')};
function restore(){
 const state=window.codexPreferences.readJSON(KEY,{});
 controls.rarity.value=math.perRelic(state.rarity,'intact')?state.rarity:'rare';
 controls.refine.value=math.perRelic('rare',state.refine)?state.refine:'radiant';
 controls.squad.value=String(safeInt(state.squad,4,1,4));
 controls.runs.value=String(safeInt(state.runs,1,1,999));
}
restore();
const { BASE } = window.codex_relic_strings;
/* Relic labels use their own dictionary and the shared site language. */
const { I18N } = window.codex_relic_strings;
function lang(){return window.codexResolvedLanguage?.()||'en'}
function tr(k){return I18N[lang()]?.[k]||BASE[k]||k}
function tpl(key,params){return tr(key).replace(/\{(\w+)\}/g,(_,k)=>String(params[k]??''))}
function updateLanguage(){el.querySelectorAll('[data-relic-i18n]:not([data-relic-i18n="staggerDesc"])').forEach(n=>{n.textContent=tr(n.dataset.relicI18n)});el.querySelectorAll('[data-relic-option]').forEach(n=>{n.textContent=tr(n.dataset.relicOption)});}
function update(persist=false){
 let rarity=controls.rarity.value,refine=controls.refine.value;
 let squad=safeInt(controls.squad.value,4,1,4),runs=controls.runs.valueAsNumber;
 const valid=controls.runs.validity.valid&&Number.isInteger(runs);
 controls.runs.setAttribute('aria-invalid',String(!valid));
 $('relicRunError').textContent=valid?'':controls.runs.validationMessage;
 if(!valid){$('relicTotal').textContent=$('relicExpected').textContent='—';$('relicSummary').textContent='';}
 if(!math.perRelic(rarity,'intact'))rarity=controls.rarity.value='rare';
 if(!math.perRelic('rare',refine))refine=controls.refine.value='radiant';
 const p=math.perRelic(rarity,refine);
 const squadChance=math.squadChance(p,squad);
 const anyChance=math.atLeastOne(p,squad,runs); // Numerically stable near 100%; the display still honors non-guaranteed outcomes.
 const avgRuns=runs*squadChance;
 // One matching relic per squad member: same chance of a first copy, different expected counts and mission totals.
 const staggerAvg=math.staggerExpected(p,squad),shareAvg=squadChance;
 const extraChance=math.overlapChance(p,squad);
 const fill=squad*(squad-1);
 $('relicIndividual').textContent=pct(p,2,p===1);
 $('relicSingle').textContent=pct(squadChance,2,p===1);
 if(valid)$('relicTotal').textContent=pct(anyChance,2,p===1);
 if(valid)$('relicExpected').textContent=avgRuns.toFixed(4);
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
 if(valid)$('relicSummary').textContent=tpl('summary',{runs: FMT(runs),p:pct(anyChance,2,p===1),copies:avgRuns.toFixed(4)});
 $('relicTakeaway').textContent=squad===1?tr('single'):tpl('takeaway',{s:squad,together:shareAvg.toFixed(4),stagger:staggerAvg.toFixed(4),gain:((staggerAvg/shareAvg-1)*100).toFixed(1),p:pct(squadChance)});
 if(valid&&persist)window.codexPreferences.writeJSON(KEY,{rarity,refine,squad,runs});
}
function refresh(){updateLanguage();update()}
Object.values(controls).forEach(n=>n.addEventListener(n.tagName==='INPUT'?'input':'change',()=>update(true)));
window.codexPreferences.watch(KEY,()=>{restore();update()});
document.addEventListener('codex-language-changed',refresh);

document.addEventListener('calculator-view-change',evt=>{if(evt.detail.view==='relic')refresh()});
refresh();

})();
