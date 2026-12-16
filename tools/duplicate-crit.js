
(function(){
 'use strict';
 const tr=k=>window.duplicateWords[k][window.codexResolvedLanguage?.()||'en'];
 const el=id=>document.getElementById(id);
 const base=el('dupeBase'),riven=el('dupeRiven'),combo=el('dupeCombo'),critMulti=el('duplicateCritMultiplier');
 const result=el('dupeRankResults'),current=el('dupeCurrent');
 if(!base||!riven||!combo||!result)return;
 for(let n=1;n<=12;n++){const option=document.createElement('option');option.value=n;option.textContent='×'+n;combo.append(option)}
 combo.value='12';
 const names={dupeBloodRush:'Blood Rush',dupeGalvSteel:'Galvanized Steel',dupeTrueSteel:'True Steel',dupeSacSteel:'Sacrificial Steel',dupeAvenger:'Arcane Avenger',dupeHotShot:'Arcane Hot Shot'};
 const steels=['dupeGalvSteel','dupeTrueSteel','dupeSacSteel'];
 const selected=id=>Boolean(el(id)?.checked);
 const fmt=value=>Number.isFinite(value)?value.toFixed(1)+'%':'—';
 const targetCrit=()=>{
  const mult=window.CodexDuplicateMath.finalMultiplier(critMulti.value,selected('dupeTenaciousBond'));
  if(!Number.isFinite(mult))return NaN;
  return window.CodexDuplicateMath.optimalChance(mult).bestChance*100;
 };
 const ranks={dupeBloodRush:10,dupeGalvSteel:10,dupeTrueSteel:5,dupeSacSteel:10};
 const mods=['dupeBloodRush',...steels],arcs=['dupeAvenger','dupeHotShot'];
 function bonus(id,rank){
  if(rank<0)return 0;
  if(id==='dupeBloodRush')return (rank+1)*40/11*(Number(combo.value)-1);
  if(id==='dupeGalvSteel')return (rank+1)*10;
  if(id==='dupeTrueSteel')return (rank+1)*20;
  if(id==='dupeSacSteel')return (rank+1)*(selected('dupeSacSet')?25:20);
  return 0;
 }
 function chance(choices,heavy){
  const rawBase=Number(base.value),rawRiven=Number(riven.value);
  let add=rawRiven*(heavy?2:1)+(selected('dupeHotShot')?300:0);
  for(const [id,rank] of choices){let value=bonus(id,rank);if(heavy&&id!=='dupeBloodRush')value*=2;add+=value}
  return Math.max(0,rawBase*(1+add/100)+(selected('dupeAvenger')?45:0));
 }
 function makeOptions(){
  const activeMods=mods.filter(selected),lists=activeMods.map(id=>Array.from({length:ranks[id]+2},(_,n)=>[id,n-1]));
  let combinations=[[]];for(const variants of lists){combinations=combinations.flatMap(existing=>variants.map(item=>[...existing,item]))}
  const optimum=targetCrit(),out=[];
  for(const pick of combinations){
   const normal=chance(pick,false),heavy=chance(pick,true);
   if(!Number.isFinite(normal)||!Number.isFinite(heavy))continue;
   const deltaNormal=Math.abs(normal-optimum),deltaHeavy=Math.abs(heavy-optimum);
   out.push({pick,normal,heavy,deltaNormal,deltaHeavy,score:Math.min(deltaNormal,deltaHeavy)});
  }
  const rankScore = item => item.pick.reduce((sum,[id,rank])=>sum+(rank>=0?1:0),0);
  const pickBest = key => out.slice().sort((a,b)=>a[key]-b[key] || rankScore(a)-rankScore(b) || a.score-b.score)[0];
  return {bestNormal:pickBest('deltaNormal'),bestHeavy:pickBest('deltaHeavy'),optimum,activeMods};
 }
 function draw(){
  const b=Number(base.value),r=Number(riven.value),opt=targetCrit();
  const noValue=base.value.trim()===''||riven.value.trim()===''||!Number.isFinite(b)||b<0||!Number.isFinite(r)||!Number.isFinite(opt);
  result.replaceChildren();current.replaceChildren();
  for(const [ids,countId] of [[mods,'dupeModsCount'],[arcs,'dupeArcsCount']]){
   const active=ids.filter(selected);el(countId).textContent=active.length?active.map(id=>names[id]).join(', '):tr('none');
  }
  el('dupeSacSet').disabled=!selected('dupeSacSteel');
  if(noValue){current.textContent=tr('invalidCrit');el('dupeCombinationCount').textContent='';return}
  const data=makeOptions();
  const full=data.activeMods.map(id=>[id,ranks[id]]);
  const normal=chance(full,false),heavy=chance(full,true);
  const stat=document.createElement('div');stat.className='dupe-live-values';
  for(const [name,value] of [[tr('optimal'),opt],[tr('normal'),normal],[tr('heavy'),heavy]]){
   const cell=document.createElement('div');const title=document.createElement('span');title.textContent=name;const figure=document.createElement('strong');figure.textContent=fmt(value);cell.append(title,figure);stat.append(cell)
  }
  current.append(stat);
  el('dupeCombinationCount').textContent='';
  for(const [label,item,key] of [[tr('normalAttacks'),data.bestNormal,'deltaNormal'],[tr('heavyAttacks'),data.bestHeavy,'deltaHeavy']]){
   if(!item)continue;
   const card=document.createElement('div');card.className='dupe-opt-result';
   const heading=document.createElement('strong');heading.textContent=label;card.append(heading);
   const name=document.createElement('div');name.textContent=item.pick.filter(([id,rank])=>rank>=0).map(([id,rank])=>names[id]+' R'+rank).join(' + ')||tr('noCrit');card.append(name);
   const row=document.createElement('div');row.className='dupe-rank-row';
   const n=document.createElement('span');n.textContent=tr('normal')+' '+fmt(item.normal)+' · '+tr('heavy')+' '+fmt(item.heavy);
   const d=document.createElement('span');d.textContent='Δ '+fmt(item[key])+' '+tr('delta');
   row.append(n,d);card.append(row);result.append(card);
  }
 }
 for(const id of mods.concat(arcs,['dupeSacSet'])){
  el(id).addEventListener('change',()=>{
   if(steels.includes(id)&&selected(id))for(const other of steels)if(other!==id)el(other).checked=false;
   draw();
  });
 }
 el('dupeTenaciousBond').addEventListener('change',draw);
 document.addEventListener('codex-language-changed',draw);
 for(const control of [base,riven,combo,critMulti])control.addEventListener('input',draw);
 el('duplicateCalculatorForm')?.addEventListener('submit',()=>queueMicrotask(draw));
 draw();
})();
