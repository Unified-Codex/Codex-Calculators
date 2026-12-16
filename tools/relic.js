
(function(){
'use strict';
const $=id=>document.getElementById(id), el=$('relicApp');
const math=window.CodexRelicMath;
// Keep the existing rounding before applying local separators and percent signs.
const formats=new Map();
function amount(n,digits=0,style='decimal'){
 const locale=lang(),key=locale+style+digits;
 if(!formats.has(key))formats.set(key,new Intl.NumberFormat(locale,{style,minimumFractionDigits:digits,maximumFractionDigits:digits}));
 return formats.get(key).format(Number(n.toFixed(digits))/(style==='percent'?100:1));
}
// Never display 100% for a probabilistic event. IEEE-754 arithmetic can
// round 1-(failureProbability) to 1 even while a failure remains possible.
const pct=(v,precision=2,guaranteed=false)=>{
 const step=Math.pow(10,-precision);
 const percent=Math.max(0,Math.min(100,Number.isFinite(v)?100*v:0));
 return amount(guaranteed?percent:Math.min(percent,100-step),precision,'percent');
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
 if(valid)$('relicExpected').textContent=amount(avgRuns,4);
 $('relicTogetherAvg').textContent=amount(shareAvg,4);
 $('relicStaggerAvg').textContent=amount(staggerAvg,4);
 $('relicTogetherMax').textContent=amount(1);
 $('relicStaggerMax').textContent=amount(squad);
 $('relicStaggerRuns').textContent=amount(squad);
 $('relicOverlap').textContent=pct(extraChance);
 $('relicBothChance').textContent=pct(squadChance,2,p===1);
 $('relicFillers').textContent=amount(fill);
 el.querySelector('[data-relic-i18n="staggerDesc"]').textContent=squad===1?tr('soloDesc'):tpl('staggerDesc',{s:amount(squad)});
 const max=Math.max(staggerAvg,shareAvg,0.001);
 $('relicTogetherBar').style.width=(100*shareAvg/max).toFixed(2)+'%';
 $('relicStaggerBar').style.width=(100*staggerAvg/max).toFixed(2)+'%';
 if(valid)$('relicSummary').textContent=tpl('summary',{runs:amount(runs),p:pct(anyChance,2,p===1),copies:amount(avgRuns,4)});
 $('relicTakeaway').textContent=squad===1?tr('single'):tpl('takeaway',{s:amount(squad),together:amount(shareAvg,4),stagger:amount(staggerAvg,4),gain:amount((staggerAvg/shareAvg-1)*100,1,'percent'),p:pct(squadChance)});
 if(valid&&persist)window.codexPreferences.writeJSON(KEY,{rarity,refine,squad,runs});
}
function refresh(){updateLanguage();update()}
Object.values(controls).forEach(n=>n.addEventListener(n.tagName==='INPUT'?'input':'change',()=>update(true)));
window.codexPreferences.watch(KEY,()=>{restore();update()});
document.addEventListener('codex-language-changed',refresh);

document.addEventListener('calculator-view-change',evt=>{if(evt.detail.view==='relic')refresh()});
refresh();

})();
