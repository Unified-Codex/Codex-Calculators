
const W=['Rifle','Shotgun','Pistol','Archgun','Melee / Zaw'];
// name, rifle, shotgun, pistol, archgun, melee, unit
const S=[
['Additional Combo Count Chance',null,null,null,null,58.77,'%'],
['Chance to Gain Combo Count',null,null,null,null,104.85,'%'],
['Ammo Maximum',49.95,90,90,99.9,null,'%'],
['Damage vs Corpus',.45,.45,.45,.45,.45,'x'],
['Damage vs Grineer',.45,.45,.45,.45,.45,'x'],
['Damage vs Infested',.45,.45,.45,.45,.45,'x'],
['Cold Damage',90,90,90,119.7,90,'%'],
['Combo Duration',null,null,null,null,8.1,'s'],
['Critical Chance',149.99,90,149.99,99.9,180,'%'],
['Critical Chance for Slide Attack',null,null,null,null,120,'%'],
['Critical Damage',119.997,90,90,80.1,90,'%'],
['Damage / Melee Damage',165,164.7,219.6,99.9,164.7,'%'],
['Electricity Damage',90,90,90,119.7,90,'%'],
['Heat Damage',90,90,90,119.7,90,'%'],
['Finisher Damage',null,null,null,null,119.7,'%'],
['Fire Rate / Attack Speed',60.03,90,74.7,60.03,54.9,'%'],
['Projectile Speed',90,90,90,null,null,'%'],
['Initial Combo',null,null,null,null,24.5,''],
['Impact Damage',119.97,119.97,119.97,90,119.7,'%'],
['Magazine Capacity',49.995,49.995,49.995,60.3,null,'%'],
['Heavy Attack Efficiency',null,null,null,null,73.44,'%'],
['Multishot',90,119.7,119.7,60.3,null,'%'],
['Toxin Damage',90,90,90,119.7,90,'%'],
['Punch Through',2.7,2.7,2.7,2.7,null,'m'],
['Puncture Damage',119.997,119.997,119.997,90,119.997,'%'],
['Reload Speed',49.995,49.995,49.995,99.9,null,'%'],
['Range',null,null,null,null,1.94,'m'],
['Slash Damage',119.97,119.97,119.97,90,119.7,'%'],
['Status Chance',90,90,90,60.3,90,'%'],
['Status Duration',99.99,99.99,99.99,99.99,99.99,'%'],
['Weapon Recoil',90,90,90,90,null,'%'],
['Zoom',59.99,41.994,80.1,59.99,null,'%'],
['Ammo Efficiency',45,45,45,45,null,'%'],
['Blast Damage',90,90,90,90,90,'%'],
['Corrosive Damage',90,90,90,90,90,'%'],
['Damage vs Orokin',.45,.45,.45,.45,.45,'x'],
['Damage vs Scaldra',.45,.45,.45,.45,.45,'x'],
['Damage vs Techrot',.45,.45,.45,.45,.45,'x'],
['Gas Damage',90,90,90,90,90,'%'],
['Heavy Attack Wind Up Speed',null,null,null,null,119.7,'%'],
['Magnetic Damage',90,90,90,90,90,'%'],
['Melee Damage On Heavy Attack',null,null,null,null,119.7,'%'],
['Parry Angle',null,null,null,null,81,'%'],
['Radiation Damage',90,90,90,90,90,'%'],
['Reload While Holstered',90,90,90,null,null,'%'],
['Slam Attack Damage',null,null,null,null,119.7,'%'],
['Status Damage',90,90,90,90,90,'%'],
['Viral Damage',90,90,90,90,90,'%'],
['Weakpoint Damage',225,225,225,225,null,'%'],
['Weakpoint Critical Chance',247.5,247.5,247.5,247.5,null,'%']];
const C=[{id:'2/0',p:2,n:0,b:.99,m:0},{id:'2/1',p:2,n:1,b:1.2375,m:-.495},{id:'3/0',p:3,n:0,b:.75,m:0},{id:'3/1',p:3,n:1,b:.9375,m:-.75}];
S.forEach(r=>{for(let j=1;j<=5;j++)if(r[j]!==null)r[j]=+(r[j]*1.2).toFixed(4)});
const st={w:0,c:3,rank:8,sel:[],bow:false};
// The underlying Riven modifier scales with (rank + 1), before display rounding.
const rivenRankScale=()=> (st.rank+1)/9;
const $=id=>document.getElementById(id);
const versionPopup=$('versionPopup');
const STAT_INDEX=new Map(S.map((stat,i)=>[stat[0],i]));
const avail=(i,w)=>Number.isInteger(i)&&i>=0&&i<S.length&&Number.isInteger(w)&&w>=0&&w<W.length&&S[i][w+1]!==null;
function fix(){
  const cfg=C[st.c]||C[3],need=cfg.p+cfg.n,out=[];
  for(let k=0;k<need;k++){
    let v=st.sel[k];
    if(v===-1||(v===undefined&&st.cleared)){out.push(-1);continue}
    if(!isSelectableStat(v,st.w,k,cfg,out)){
      v=null;
      const pref=k<cfg.p?['Damage / Melee Damage','Critical Chance','Critical Damage','Multishot','Status Chance','Fire Rate / Attack Speed']:['Weapon Recoil','Zoom','Status Duration','Ammo Maximum','Reload Speed'];
      for(const n of pref){const i=STAT_INDEX.get(n);if(isSelectableStat(i,st.w,k,cfg,out)){v=i;break}}
      if(v===null)for(let i=0;i<S.length;i++)if(isSelectableStat(i,st.w,k,cfg,out)){v=i;break}
    }
    out.push(v===null?-1:v);
  }
  st.sel=out;
}
function fmt(x,u,neg){
  if(u==='x')return '\u00d7'+(1+x).toFixed(2);
  if(u==='%')return x.toFixed(1)+'%';
  if(u==='s'||u==='m')return x.toFixed(2)+u;
  return x.toFixed(1);
}
const CALCULATOR_SITE_URL='https://unified-codex.github.io/Codex-Calculators/';
const isBowFireRateStat=statName=>st.bow&&statName.startsWith('Fire Rate');
const isHeavyCritSelection=(slotIndex,statName)=>st.w===4&&slotIndex>=0&&slotIndex<C[st.c].p&&statName==='Critical Chance';
function getMatchedWeapon(name){
  const key=weaponNameKey(name);
  return WM.get(key)||weaponAliases.get(key)||null;
}
function setWeaponLookupSummary(name){
  const found=getMatchedWeapon(name);
  $('wc').textContent=found?weaponDisplayName(found[0])+' · '+rivenLabel(W[found[1]])+(found[3]?' · '+rivenLabel('Doubled for Bows'):''):'';
  return found;
}
// Conservative, individually verified IPS restrictions. Never infer a blanket
// exclusion from a weapon variant's damage values: Rivens may inherit the base
// weapon's eligibility, and the 25% guideline has documented exceptions.
const VERIFIED_IPS_EXCLUSIONS={
  'verglas':['Impact Damage','Puncture Damage','Slash Damage'],
  'verglas prime':['Impact Damage','Puncture Damage','Slash Damage']
};
const IPS_RESTRICTION_NOTE={
  en:'Verified restriction: Verglas cannot roll Impact, Puncture, or Slash. Other weapons may have exceptions to the usual 25% physical-damage rule; this calculator does not automatically exclude unverified stats.',
  es:'Restricción verificada: Verglas no puede obtener Impacto, Perforación ni Corte. Otras armas pueden tener excepciones a la regla habitual del 25 % de daño físico; no se excluyen estadísticas sin verificar.',
  pt:'Restrição verificada: Verglas não pode obter Impacto, Perfuração nem Corte. Outras armas podem ter exceções à regra usual de 25% de dano físico; atributos não verificados não são excluídos.',
  fr:'Restriction vérifiée : le Verglas ne peut pas obtenir Impact, Perforation ou Tranchant. D’autres armes peuvent faire exception à la règle habituelle des 25 % de dégâts physiques ; les statistiques non vérifiées ne sont pas exclues.',
  de:'Bestätigte Einschränkung: Verglas kann weder Einschlag, Durchschlag noch Schnitt würfeln. Bei anderen Waffen gibt es Ausnahmen von der üblichen 25-%-Regel für physischen Schaden; unbestätigte Werte werden nicht ausgeschlossen.',
  it:'Limitazione verificata: Verglas non può ottenere Impatto, Perforazione o Taglio. Altre armi possono fare eccezione alla consueta regola del 25% dei danni fisici; le statistiche non verificate non vengono escluse.',
  pl:'Potwierdzone ograniczenie: Verglas nie może wylosować Obrażeń Obuchowych, Przebijających ani Tnących. Inne bronie mogą stanowić wyjątek od reguły 25% obrażeń fizycznych; niezweryfikowane statystyki nie są wykluczane.',
  ru:'Подтверждено: на Verglas не выпадают Удар, Пронзание и Разрез. Для другого оружия возможны исключения из обычного правила 25% физического урона; неподтверждённые характеристики не исключаются.',
  zh:'已确认：Verglas 无法洗出冲击、穿刺或切割属性。其他武器可能不遵循通常的 25% 物理伤害规则；未核实的属性不会被自动排除。',
  ja:'確認済み：Verglasでは衝撃・貫通・切断のRiven属性は出現しません。他の武器には通常の物理ダメージ25％ルールの例外があるため、未確認の属性は除外しません。',
  ar:'قيد مؤكد: لا يمكن لـ Verglas الحصول على ضرر الصدم أو الثقب أو القطع. قد توجد استثناءات لقاعدة الضرر الجسدي المعتادة البالغة 25٪ في أسلحة أخرى، لذا لا تُستبعد الإحصاءات غير المؤكدة.'
};
function restrictedIPS(i,weapon=getMatchedWeapon($('wn').value)){
  return !!weapon&&(VERIFIED_IPS_EXCLUSIONS[weapon[0].toLowerCase()]||[]).includes(S[i]?.[0]);
}
function updateIPSNotice(){
  let note=$('verifiedIpsNotice');
  if(!note){note=document.createElement('p');note.id='verifiedIpsNotice';note.style.cssText='font-size:.8rem;line-height:1.45;color:var(--muted);margin:6px 0 10px;';$('wc').insertAdjacentElement('afterend',note);}
  const weapon=getMatchedWeapon($('wn').value);
  note.hidden=!(weapon&&VERIFIED_IPS_EXCLUSIONS[weapon[0].toLowerCase()]);
  if(!note.hidden){const lang=(document.documentElement.lang||'en').toLowerCase().split('-')[0];note.textContent=IPS_RESTRICTION_NOTE[lang]||IPS_RESTRICTION_NOTE.en;}
}
function countSelectedSpliced(sel,ignoreIndex=-1){return sel.reduce((count,v,i)=>count+((i!==ignoreIndex)&&v>=0&&SPLD.has(S[v][0])?1:0),0)}
// One source of truth for dropdown picks, URL imports and automatic state repairs.
function isSelectableStat(v,w,k,cfg,used,weapon){
  if(!avail(v,w)||used.includes(v)||restrictedIPS(v,weapon))return false;
  const name=S[v][0];
  if(k>=cfg.p&&NONEG.has(name))return false;
  if(SPLD.has(name)&&countSelectedSpliced(used)>0)return false;
  return true;
}
function buildResultEntry(v,k,cfg){
  if(v<0)return null;
  const neg=k>=cfg.p,s=S[v],base=s[st.w+1]*rivenRankScale(),u=s[6],fl=s[0]==='Weapon Recoil'?-1:1;
  const e=base*(neg?cfg.m:cfg.b)*fl,lo=e*.9,hi=e*1.1;
  const heavyCrit=isHeavyCritSelection(k,s[0]),bowRate=isBowFireRateStat(s[0]);
  const doubledLabel=heavyCrit?'Doubled for Heavy Attacks':bowRate?'Doubled for Bows':'';
  const doubleRange=doubledLabel?`${fmt(lo*2,u)} ${rivenLabel('to')} ${fmt(hi*2,u)}`:null;
  const rangeText=`${fmt(lo,u)} ${rivenLabel('to')} ${fmt(hi,u)}`;
  return {
    neg,name:s[0],base,u,e,lo,hi,heavyCrit,bowRate,doubledLabel,doubleRange,
    rangeText,
    copyRangeText:doubleRange?`${rangeText} | ${doubleRange} (${rivenLabel(doubledLabel)})`:rangeText
  };
}

// v4.7 – community-style grade buckets, inferred from the supplied ammo-efficiency example.
// The existing Riven roll calculation (buildResultEntry) is the only source of
// numerical values. Grading has NO effect on actual ranges, copies, or imports.
const RIVEN_GRADE_BANDS=[
  ['F',-10,-9.5],['C-',-9.5,-7.5],['C',-7.5,-5.5],
  ['C+',-5.5,-3.5],['B-',-3.5,-1.5],['B',-1.5,1.5],
  ['B+',1.5,3.5],['A-',3.5,5.5],['A',5.5,7.5],
  ['A+',7.5,9.5],['S',9.5,10]
];
const gradeExpandedSlots=new Set();
function gradePrecision(entry){
  // Display finer precision than the normal Riven cards: the F and S bands
  // are only 0.5% of the center, sometimes smaller than a displayed decimal.
  const bandWidth=Math.abs(entry.e)*.005;
  let digits=2;
  while(digits<5&&10**(-digits)>bandWidth/3)digits++;
  return digits;
}
function fmtGrade(x,u,digits){
  if(Math.abs(x)<10**(-digits)/2)x=0; // Don't expose negative zero.
  if(u==='x')return '×'+(1+x).toFixed(digits);
  if(u==='%')return x.toFixed(digits)+'%';
  if(u==='s'||u==='m')return x.toFixed(digits)+u;
  return x.toFixed(digits);
}
function gradeTable(entry){
  const digits=gradePrecision(entry), doubled=!!entry.doubleRange;
  const body=RIVEN_GRADE_BANDS.slice().reverse().map(([grade,lower,upper])=>{
    // Use the exact center, rather than a midpoint reconstructed from
    // the displayed/rounded 90%-110% endpoints. For negative stats this
    // deliberately runs from low to high magnitude (-72.9 => -89.1).
    const low=entry.e*(1+lower/100),high=entry.e*(1+upper/100);
    const group=grade[0].toLowerCase();
    // The outer caps must exactly match the main card's DISPLAYED min/max,
    // rather than showing extra decimals that appear outside that range.
    // Internal grade boundaries keep their finer precision for accuracy.
    const lowText=grade==='F'?fmt(entry.lo,entry.u):fmtGrade(low,entry.u,digits);
    const highText=grade==='S'?fmt(entry.hi,entry.u):fmtGrade(high,entry.u,digits);
    const raw=`${lowText} – ${highText}`;
    const doubleRaw=doubled?`${grade==='F'?fmt(entry.lo*2,entry.u):fmtGrade(low*2,entry.u,digits)} – ${grade==='S'?fmt(entry.hi*2,entry.u):fmtGrade(high*2,entry.u,digits)}`:'';
    return `<tr><td><span class="grade-pill grade-${group}">${grade}</span></td><td class="grade-number" dir="ltr">${raw}</td>${doubled?`<td class="grade-number" dir="ltr">${doubleRaw}</td>`:''}</tr>`;
  }).join('');
  return `<div class="grade-table-scroll"><table class="grade-table"><thead><tr><th>${rivenUi('Grade')}</th><th>${rivenUi('Roll Range')}</th>${doubled?`<th>${rivenLabel(entry.doubledLabel)}</th>`:''}</tr></thead><tbody>${body}</tbody></table></div>
    <p class="grade-details">${rivenUi('Higher grades mean greater roll magnitude, including for negatives. This does not measure stat usefulness.')}</p>
    <p class="grade-details">${rivenUi('Community-derived cutoffs; displayed grade boundaries are rounded, and grading is not official.')}</p>`;
}
function btns(el,items,cur,fn){
  el.innerHTML='';
  items.forEach((t,i)=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.setAttribute('aria-pressed',i===cur);b.onclick=()=>fn(i);el.appendChild(b)});
}
function render(){
  fix();
  setWeaponLookupSummary($('wn').value);
  updateIPSNotice();
  const cfg=C[st.c];
  btns($('wt'),W.map(rivenLabel),st.w,i=>{st.w=i;st.bow=false;$('wn').value='';$('wc').textContent='';render()});
  btns($('cfg'),C.map(c=>`${c.p} ${rivenLabel('Positive')}, ${c.n} ${rivenLabel('Negative')}`),st.c,i=>{st.c=i;render()});
  const slots=$('slots');slots.innerHTML='';
  st.sel.forEach((v,k)=>{
    const isN=k>=cfg.p;
    const d=document.createElement('div');d.className='slot '+(isN?'n':'p');
    const lab=(isN?rivenLabel('Negative'):rivenLabel('Positive'))+' '+(isN?k-cfg.p+1:k+1);
    const heavyCritNote=v>=0&&isHeavyCritSelection(k,S[v][0]);
    const bowFireRateNote=v>=0&&isBowFireRateStat(S[v][0]);
    d.innerHTML=`<label class="lbl tag" for="s${k}">${lab}</label><div class="cb${v>=0&&ICON[S[v][0]]?' has':''}${v>=0&&SPLD.has(S[v][0])?' splv':''}">${v>=0?ic(S[v][0]):''}<input id="s${k}" type="text" role="combobox" aria-expanded="false" autocomplete="off" value="${v<0?'':rivenLabel(S[v][0])}" placeholder="${rivenLabel('Select a stat')}"><ul class="cl" role="listbox" hidden></ul></div>${v>=0&&SPLD.has(S[v][0])?'<div class="sps">'+rivenUi('Spliced Stat')+' - <a href="https://wiki.warframe.com/w/Riven_Splicer" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Riven Splicer</a> '+rivenUi('Required')+'</div>':''}${v>=0&&S[v][0]==='Weakpoint Damage'?'<div class="weakpoint-bug-note">(Weakpoint values bugged to be 1.5x listed values)</div>':''}${heavyCritNote?'<div class="heavycrit-note">'+rivenUi('Critical Chance is doubled for heavy attacks')+'</div>':''}${bowFireRateNote?'<div class="heavycrit-note">'+rivenUi('Fire Rate is doubled for bows')+'</div>':''}`;
    cb(d,k,v);
    slots.appendChild(d);
  });
  const res=$('res');res.innerHTML=st.sel.every(v=>v<0)?`<div class="card" style="border-left-color:var(--line)"><span class="meta">${rivenUi('Pick some stats above to see their roll ranges.')}</span></div>`:'';
  st.sel.forEach((v,k)=>{
    const entry=buildResultEntry(v,k,cfg);
    if(!entry)return;
    const c=document.createElement('div');c.className='card'+(entry.neg?' n':'');
    c.innerHTML=`<div class="top"><span class="name">${ic(entry.name)}${rivenLabel(entry.name)}</span><span class="meta">${rivenLabel(entry.neg?'Negative':'Positive')} \u00b7 ${rivenLabel('base')} ${fmt(entry.base,entry.u)}</span></div>
    <div class="range" dir="ltr"><bdi>${fmt(entry.lo,entry.u)}</bdi><span>${rivenLabel("to")}</span><bdi>${fmt(entry.hi,entry.u)}</bdi>${entry.doubleRange?` <span class="heavycrit-range">${entry.doubleRange} <span class="doubled-label">(${rivenLabel(entry.doubledLabel)})</span></span>`:''}${entry.name==='Weakpoint Damage'?` <span class="weakpoint-bug-range">(<bdi>${fmt(entry.lo*1.5,entry.u)}</bdi> ${rivenLabel('to')} <bdi>${fmt(entry.hi*1.5,entry.u)}</bdi>) <span class="weakpoint-bug-detail">(Multiplied by 1.5x due to weakpoint values being bugged)</span></span>`:''}</div>${entry.name==='Weakpoint Damage'?'<button type="button" class="weakpoint-learn weakpoint-result-link" data-weakpoint-info>How Does Weakpoint Damage Work?</button>':''}<div class="bar"><i></i></div>
    <div class="mid" dir="ltr"> ${rivenLabel("Center")} ${fmt(entry.e,entry.u)} \u00b7 ${+entry.base.toFixed(4)} \u00d7 ${entry.neg?cfg.m:cfg.b} \u00d7 (0.9 ${rivenLabel('to')} 1.1)</div>
    <button type="button" class="grade-toggle" data-grade-slot="${k}" aria-expanded="${gradeExpandedSlots.has(k)}" aria-controls="grade-panel-${k}">${rivenUi(gradeExpandedSlots.has(k)?'Hide Grade Ranges':'Show Grade Ranges')} <span class="grade-chevron" aria-hidden="true">\u25be</span></button>
    <div id="grade-panel-${k}" class="grade-panel" ${gradeExpandedSlots.has(k)?'':'hidden'}>${gradeExpandedSlots.has(k)?gradeTable(entry):''}</div>`;
    res.appendChild(c);
  });
  if(!$('spp').hidden)renderSplice();
}
// Delegation: keep expand/collapse functionality after stat / language / layout changes.
$('rivenRankButtons').addEventListener('click',event=>{
  const button=event.target.closest('button[data-riven-rank]');
  if(!button||st.rank===Number(button.dataset.rivenRank))return;
  st.rank=Number(button.dataset.rivenRank);
  for(const choice of $('rivenRankButtons').children){
    choice.setAttribute('aria-pressed',String(choice===button));
  }
  render();
  if(!$('bp').hidden)renderBase();
});
$('res').addEventListener('click',event=>{
  const toggle=event.target.closest('button[data-grade-slot]');
  if(!toggle||!$('res').contains(toggle))return;
  const slot=Number(toggle.dataset.gradeSlot);
  if(!Number.isInteger(slot)||slot<0||slot>=st.sel.length)return;
  if(gradeExpandedSlots.has(slot))gradeExpandedSlots.delete(slot);
  else gradeExpandedSlots.add(slot);
  render();
  $('res').querySelector(`[data-grade-slot="${slot}"]`)?.focus({preventScroll:true});
});
const ICON={'Cold Damage' :'cold','Heat Damage':'heat','Electricity Damage':'electricity','Toxin Damage':'toxin','Impact Damage':'impact','Puncture Damage':'puncture','Slash Damage':'slash','Blast Damage':'blast','Corrosive Damage':'corrosive','Gas Damage':'gas','Magnetic Damage':'magnetic','Radiation Damage':'radiation','Viral Damage':'viral','Damage vs Corpus':'corpus','Damage vs Grineer':'grineer','Damage vs Infested':'infested','Damage vs Orokin':'orokin','Critical Damage':'critdmg','Additional Combo Count Chance':'addcombo','Chance to Gain Combo Count':'gaincombo','Ammo Maximum':'ammomax','Combo Duration':'duration','Critical Chance':'critchance','Critical Chance for Slide Attack':'critslide','Damage / Melee Damage':'dmgo','Finisher Damage':'finisher','Fire Rate / Attack Speed':'firerate','Projectile Speed':'projspeed','Initial Combo':'initcombo','Magazine Capacity':'mag','Heavy Attack Efficiency':'heavyeff','Multishot':'multishot','Punch Through':'punch','Reload Speed':'reload','Range':'range','Status Chance':'statuschance','Status Duration':'statusdur','Weapon Recoil':'recoil','Zoom':'zoom','Ammo Efficiency':'ammoeff','Damage vs Scaldra':'scaldra','Damage vs Techrot':'techrot','Heavy Attack Wind Up Speed':'windup','Melee Damage On Heavy Attack':'meleeheavy','Parry Angle':'parry','Reload While Holstered':'holster','Slam Attack Damage':'slam','Status Damage':'statusdmg','Weakpoint Damage':'weakdmg','Weakpoint Critical Chance':'weakcrit'};
const COLS=new Set(["critchance", "critslide", "weakcrit", "weakdmg", "dmg", "meleedmg", "meleeheavy", "finisher", "slam", "heavyeff", "windup", "firerate", "projspeed", "reload", "holster", "mag", "ammomax", "ammoeff", "multishot", "punch", "range", "zoom", "recoil", "parry", "addcombo", "gaincombo", "initcombo", "duration", "statuschance", "statusdur", "statusdmg", "scaldra", "techrot", "critdmg", "dmgo"]);const ic=n=>ICON[n]?`<span class="ic${COLS.has(ICON[n])?' col':''} i-${ICON[n]}"></span>`:'';
const PAL=[['','Tenno Void','#b39cff'],['gold','Orokin Gold','#e6b94a'],['red','Stalker Red','#e0364a'],['corpus','Corpus Blue','#3fb4ff'],['grineer','Grineer Rust','#d4812e'],['infested','Infested','#8fd14f'],['sentient','Sentient','#7fd6ff'],['lotus','Lotus Light','#6b4fd8'],['wally','Wallys Domain','#888e98']];
// Only the explicitly selected theme can trigger the brief environmental effect.
let wallyChanceTimer=null,wallyEffectTimer=null;
function triggerWallyOmen(){
  if(document.documentElement.dataset.pal!=='wally'||document.hidden||
     window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const body=document.body;
  body.classList.remove('wally-omen');
  void body.offsetWidth; // Restart on deliberate re-selection of Wallys Domain.
  body.classList.add('wally-omen');
  clearTimeout(wallyEffectTimer);
  wallyEffectTimer=setTimeout(()=>body.classList.remove('wally-omen'),400);
}
function clearWallyOmenOnBackground(){
  clearTimeout(wallyEffectTimer);
  document.body.classList.remove('wally-omen');
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)clearWallyOmenOnBackground();
});
window.addEventListener('pagehide',clearWallyOmenOnBackground);
function setPal(k,fromMenu=false){
  if(!PAL.some(p=>p[0]===k))k='';
  const r=document.documentElement;k?r.setAttribute('data-pal',k):r.removeAttribute('data-pal');
  try{localStorage.setItem('rc-pal',k)}catch(e){}
  [...$('tl').children].forEach(li=>li.setAttribute('aria-checked',li.dataset.k===k));
  if(k==='wally'){
    if(!wallyChanceTimer){
      wallyChanceTimer=setInterval(()=>{
        if(!document.hidden&&Math.random()<.01)triggerWallyOmen();
      },30000);
    }
    if(fromMenu)triggerWallyOmen();
  }else{
    if(wallyChanceTimer!==null){clearInterval(wallyChanceTimer);wallyChanceTimer=null;}
    clearTimeout(wallyEffectTimer);
    document.body.classList.remove('wally-omen');
  }
}
const closeT=()=>{$('tl').hidden=true;$('tb').setAttribute('aria-expanded','false')};
$('tl').innerHTML=PAL.map(p=>`<li role="menuitemradio" tabindex="0" data-k="${p[0]}" aria-checked="false"><i style="background:${p[2]}"></i>${p[1]}</li>`).join('');
$('tb').onclick=()=>{
  if(!$('tl').hidden){closeT();return;}
  document.dispatchEvent(new Event('codex-theme-open'));
  $('tl').hidden=false;
  $('tb').setAttribute('aria-expanded','true');
};
$('tb').onkeydown=e=>{if(e.key==='Escape')closeT()};
document.addEventListener('codex-timezone-open',closeT);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.tm'))closeT()});
$('tl').onclick=e=>{const li=e.target.closest('li');if(li){setPal(li.dataset.k,true);closeT()}};
$('tl').onkeydown=e=>{if((e.key==='Enter'||e.key===' ')&&e.target.dataset.k!==undefined){e.preventDefault();setPal(e.target.dataset.k,true);closeT();$('tb').focus()}else if(e.key==='Escape'){closeT();$('tb').focus()}};
document.addEventListener('click',e=>{if(!e.target.closest('.tm'))closeT()});
{let s='';try{s=localStorage.getItem('rc-pal')||''}catch(e){}setPal(s)}
$('ca').onclick=()=>{st.sel=st.sel.map(()=>-1);st.cleared=true;render()};
const NONEG=new Set(['Heat Damage','Cold Damage','Electricity Damage','Toxin Damage','Blast Damage','Corrosive Damage','Gas Damage','Magnetic Damage','Radiation Damage','Viral Damage','Damage vs Orokin','Damage vs Scaldra','Damage vs Techrot','Status Damage','Weakpoint Damage','Weakpoint Critical Chance','Ammo Efficiency','Reload While Holstered','Slam Attack Damage','Parry Angle','Heavy Attack Wind Up Speed','Melee Damage On Heavy Attack','Punch Through']);
const SPLD=new Set([...NONEG].filter(n=>n!=='Punch Through'&&!/^(Heat|Cold|Electricity|Toxin) Damage$/.test(n)));
const POSO=['Critical Chance','Critical Damage','Multishot','Damage / Melee Damage','Fire Rate / Attack Speed','Status Chance','Status Duration','Status Damage','Critical Chance for Slide Attack','Finisher Damage','Heavy Attack Efficiency','Additional Combo Count Chance','Chance to Gain Combo Count','Combo Duration','Initial Combo','Range','Heat Damage','Cold Damage','Electricity Damage','Toxin Damage','Blast Damage','Corrosive Damage','Gas Damage','Magnetic Damage','Radiation Damage','Viral Damage','Weakpoint Critical Chance','Weakpoint Damage','Slam Attack Damage','Heavy Attack Wind Up Speed','Melee Damage On Heavy Attack','Parry Angle','Ammo Efficiency','Reload While Holstered','Reload Speed','Projectile Speed','Impact Damage','Puncture Damage','Slash Damage','Magazine Capacity','Ammo Maximum','Punch Through','Damage vs Corpus','Damage vs Grineer','Damage vs Infested','Damage vs Orokin','Damage vs Scaldra','Damage vs Techrot','Zoom','Weapon Recoil'],NEGO=['Weapon Recoil','Zoom','Ammo Maximum','Magazine Capacity','Impact Damage','Puncture Damage','Slash Damage','Reload Speed','Projectile Speed','Status Duration','Damage vs Corpus','Damage vs Grineer','Damage vs Infested'];
const mk=list=>{const m={};list.forEach((n,i)=>{if(!(n in m))m[n]=i});return S.map((s,i)=>i).sort((a,b)=>((m[S[a][0]]??999)-(m[S[b][0]]??999))||S[a][0].localeCompare(S[b][0]))};
const ORD=mk(POSO),ORDN=mk(NEGO.concat(POSO)),ORDA=S.map((s,i)=>i).sort((a,b)=>S[a][0].localeCompare(S[b][0]));
const tipEl=document.createElement('div');tipEl.id='tip';tipEl.setAttribute('role','tooltip');tipEl.hidden=true;document.body.appendChild(tipEl);
function cb(d,k,v){
  const inp=d.querySelector('input'),ul=d.querySelector('ul');let act=-1;
  const en=()=>[...ul.querySelectorAll('li:not(.dis)')];
  const close=()=>{tipEl.hidden=true;ul.hidden=true;inp.setAttribute('aria-expanded','false');act=-1};
  const cfg=C[st.c],isNeg=k>=cfg.p;
  const sameSignSelections=()=>st.sel.filter((_,j)=>j!==k&&(j>=cfg.p)===isNeg);
  const pick=i=>{
    if(!isSelectableStat(i,st.w,k,cfg,sameSignSelections()))return;
    const opposite=st.sel.findIndex((stat,j)=>stat===i&&(j>=cfg.p)!==isNeg);
    if(opposite>=0)st.sel[opposite]=-1;
    st.sel[k]=i;
    tipEl.hidden=true;
    tipEl._p=false;
    render();
  };
  const mark=n=>{const a=en();a.forEach(x=>x.classList.remove('act'));if(a.length){act=(n+a.length)%a.length;a[act].classList.add('act');a[act].scrollIntoView({block:'nearest'})}};
  const show=q=>{
    const qt=q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const others=sameSignSelections(),hasS=countSelectedSpliced(others)>0;let L=(isNeg?ORDN:ORD).filter(i=>avail(i,st.w)&&!restrictedIPS(i)&&(!isNeg||!NONEG.has(S[i][0])));
    if(qt.length){
      const w=L.filter(i=>{const t=(S[i][0]+" "+rivenLabel(S[i][0])).toLowerCase().split(/[\s\/]+/);return qt.every(x=>t.some(y=>y.startsWith(x)))});
      L=w.length?w:L.filter(i=>(S[i][0]+" "+rivenLabel(S[i][0])).toLowerCase().includes(qt.join(' ')));
    }
    const unique=L.filter(i=>!others.includes(i)), duplicates=L.filter(i=>others.includes(i));
    L=[...unique,...duplicates];
    ul.innerHTML=L.length?L.map(i=>{const sp=SPLD.has(S[i][0]),bad=sp&&i!==v&&hasS,dup=others.includes(i);const tip=dup?rivenUi('Stat already selected elsewhere'):bad?rivenUi('Only one Spliced stat allowed per riven'):'';return `<li data-i="${i}" class="${dup||bad?'dis':''}${bad?' bad':''}${sp&&!bad?' spl':''}${i===v?' cur':''}"${tip?` data-tip="${tip}"`:''}>${rivenLabel(S[i][0])}</li>`}).join(''):`<li class="dis">${rivenUi('No matching stats')}</li>`;
    act=-1;ul.hidden=false;inp.setAttribute('aria-expanded','true');
    const c=ul.querySelector('.cur');if(c&&!qt.length)c.scrollIntoView({block:'nearest'});
  };
  ul.onmousemove=e=>{const li=e.target.closest('li[data-tip]');if(!li){if(!tipEl._p)tipEl.hidden=true;return}tipEl.textContent=li.dataset.tip;tipEl.hidden=false;tipEl.style.left=Math.max(8,Math.min(e.clientX+14,innerWidth-tipEl.offsetWidth-8))+'px';tipEl.style.top=(e.clientY+16)+'px'};
  ul.onmouseleave=()=>{if(!tipEl._p)tipEl.hidden=true};
  ul.onmousedown=e=>e.preventDefault();
  ul.onclick=e=>{tipEl.hidden=true;tipEl._p=false;const li=e.target.closest('li');if(!li)return;if(li.classList.contains('dis')){if(li.dataset.tip){const r=li.getBoundingClientRect();tipEl.textContent=li.dataset.tip;tipEl.hidden=false;tipEl.style.left=Math.max(8,Math.min(r.left,innerWidth-tipEl.offsetWidth-8))+'px';tipEl.style.top=(r.bottom+6)+'px';tipEl._p=true;clearTimeout(tipEl._t);tipEl._t=setTimeout(()=>{tipEl._p=false;tipEl.hidden=true},2400)}return}pick(+li.dataset.i)};
  inp.onfocus=()=>{inp.select();show('');if(matchMedia('(max-width:620px)').matches)setTimeout(()=>inp.scrollIntoView({block:'start',behavior:'smooth'}),200)};
  inp.oninput=()=>show(inp.value);
  inp.onblur=()=>{close();inp.value=v<0?'':rivenLabel(S[v][0])};
  inp.onkeydown=e=>{
    if(e.key==='ArrowDown'){e.preventDefault();if(ul.hidden)show(inp.value);mark(act+1)}
    else if(e.key==='ArrowUp'){e.preventDefault();mark(act<0?-1:act-1)}
    else if(e.key==='Enter'){e.preventDefault();const a=en();const t=a[act>=0?act:0];if(t)pick(+t.dataset.i)}
    else if(e.key==='Escape'){inp.blur()}
  };
}
const WP=[
  // Kitgun chambers have a separate Primary and Secondary entry.
  ["Catchmoon (primary)",1,1.2],["Catchmoon (secondary)",2,1.2],
  ["Gaze (primary)",0,1.2],["Gaze (secondary)",2,1.2],
  ["Rattleguts (primary)",0,1.2],["Rattleguts (secondary)",2,1.2],
  ["Sporelacer (primary)",1,1.2],["Sporelacer (secondary)",2,1.2],
  ["Tombfinger (primary)",0,1.2],["Tombfinger (secondary)",2,1.2],
  ["Vermisplicer (primary)",0,1.2],["Vermisplicer (secondary)",2,1.2],
  ["Acceltra",0,1.2],["Acceltra Prime",0,1.2],["Ack & Brunt",4,1.2],["Acrid",2,1.2],["Aegrit",2,1.2],["Aeolak",0,1.2],["Afentis",0,1.2],["Afentis Prime",0,1.2],["Afuris",2,1.2],["Afuris Prime",2,1.2],["Akarius",2,1.2],["Akarius Prime",2,1.2],["Akaten",4,1.2],["Akbolto",2,1.2],["Akbolto Prime",2,1.2],["Akbronco",2,1.2],["Akbronco Prime",2,1.2],["Akjagara",2,1.2],["Akjagara Prime",2,1.2],["Aklato",2,1.2],["Aklex",2,1.2],["Aklex Prime",2,1.2],["Akmagnus",2,1.2],["Akmagnus Prime",2,1.2],["Aksomati",2,1.2],["Aksomati Prime",2,1.2],["Aksondol",2,1.2],["Akstiletto",2,1.2],["Akstiletto Prime",2,1.2],["Akvasto",2,1.2],["Akvasto Prime",2,1.2],["Akzani",2,1.2],["Alternox",0,1.2],["Alternox Prime",0,1.2],["Amanata",4,1.2],["Ambassador",0,1.2],["Amphis",4,1.2],["Amprex",0,1.2],["Angstrum",2,1.2],["Anku",4,1.2],["Ankyros",4,1.2],["Ankyros Prime",4,1.2],["Arbucep",3,1.2],["Arca Plasmor",1,1.2],["Arca Scisco",2,1.2],["Arca Titron",4,1.2],["Argo & Vel",4,1.2],["Argonak",0,1.2],["Artax",0,1.2],["Arum Spinosa",4,1.2],["Astilla",1,1.2],["Astilla Prime",1,1.2],["Athodai",2,1.2],["Athodai Prime",2,1.2],["Atomos",2,1.2],["Atterax",4,1.2],["Attica",0,1.2],["Ax-52",0,1.2],["Azima",2,1.2],["Azothane",4,1.2],["Ballistica",2,1.2],["Ballistica Prime",2,1.2],["Basmu",0,1.2],["Batoten",4,1.2],["Battacor",0,1.2],["Baza",0,1.2],["Baza Prime",0,1.2],["Bo",4,1.2],["Bo Prime",4,1.2],["Boar",1,1.2],["Boar Prime",1,1.2],["Boltace",4,1.2],["Bolto",2,1.2],["Boltor",0,1.2],["Boltor Prime",0,1.2],["Brakk",2,1.2],["Braton",0,1.2],["Braton Prime",0,1.2],["Braton Vandal",0,1.2],["Broken Scepter",4,1.2],["Broken War",4,1.2],["Bronco",2,1.2],["Bronco Prime",2,1.2],["Bubonico",1,1.2],["Burst Laser",2,1.2],["Burst Laser Prime",2,1.2],["Burston",0,1.2],["Burston Prime",0,1.2],["Buzlok",0,1.2],["Cadus",4,1.2],["Cantare",2,1.2],["Carmine Penta",0,1.2],["Cassowar",4,1.2],["Castanas",2,1.2],["Catabolyst",2,1.2],["Caustacyst",4,1.2],["Cedo",1,1.2],["Cedo Prime",1,1.2],["Ceramic Dagger",4,1.2],["Cerata",4,1.2],["Cernos",0,1.2,1],["Cernos Prime",0,1.2,1],["Cestra",2,1.2],["Ceti Lacera",4,1.2],["Cinta",0,1.2,1],["Cobra & Crane",4,1.2],["Cobra & Crane Prime",4,1.2],["Coda Bassocyst",1,1.2],["Coda Bubonico",1,1.2],["Coda Catabolyst",2,1.2],["Coda Caustacyst",4,1.2],["Coda Hema",0,1.2],["Coda Hirudo",4,1.2],["Coda Mire",4,1.2],["Coda Motovore",4,1.2],["Coda Pathocyst",4,1.2],["Coda Pox",2,1.2],["Coda Sporothrix",0,1.2],["Coda Synapse",0,1.2],["Coda Tysis",2,1.2],["Convectrix",1,1.2],["Corinth",1,1.2],["Corinth Prime",1,1.2],["Cortege",3,1.2],["Corufell",4,1.2],["Corufell Prime",4,1.2],["Corvas",3,1.2],["Corvas Prime",3,1.2],["Cronus",4,1.2],["Cryotra",0,1.2],["Cyanex",2,1.2],["Cyath (Zaw strike)",4,1.2],["Cycron",2,1.2],["Cyngas",3,1.2],["Daikyu",0,1.2,1],["Daikyu Prime",0,1.2,1],["Dakra Prime",4,1.2],["Dark Dagger",4,1.2],["Dark Split-Sword",4,1.2],["Dark Sword",4,1.2],["Deconstructor",4,1.2],["Deconstructor Prime",4,1.2],["Dera",0,1.2],["Dera Vandal",0,1.2],["Despair",2,1.2],["Destreza",4,1.2],["Destreza Prime",4,1.2],["Deth Machine Rifle",0,1.2],["Deth Machine Rifle Prime",0,1.2],["Detron",2,1.2],["Dex Dakra",4,1.2],["Dex Furis",2,1.2],["Dex Nikana",4,1.2],["Dex Sybaris",0,1.2],["Dorrclave",4,1.2],["Dragon Nikana",4,1.2],["Drakgoon",1,1.2],["Dread",0,1.2,1],["Dual Cestra",2,1.2],["Dual Cleavers",4,1.2],["Dual Coda Torxica",2,1.2],["Dual Decurion",3,1.2],["Dual Ether",4,1.2],["Dual Heat Swords",4,1.2],["Dual Ichor",4,1.2],["Dual Kamas",4,1.2],["Dual Kamas Prime",4,1.2],["Dual Keres",4,1.2],["Dual Keres Prime",4,1.2],["Dual Raza",4,1.2],["Dual Skana",4,1.2],["Dual Toxocyst",2,1.2],["Dual Viciss",4,1.2],["Dual Zoren",4,1.2],["Dual Zoren Prime",4,1.2],["Edun",4,1.2],["Efv-5 Jupiter",0,1.2],["Efv-8 Mars",2,1.2],["Ekhein",4,1.2],["Embolist",2,1.2],["Endura",4,1.2],["Enkaus",0,1.2],["Epitaph",2,1.2],["Epitaph Prime",2,1.2],["Ether Daggers",4,1.2],["Ether Reaper",4,1.2],["Ether Sword",4,1.2],["Euphona Prime",2,1.2],["Evensong",0,1.2,1],["Exergis",1,1.2],["Falcor",4,1.2],["Fang",4,1.2],["Fang Prime",4,1.2],["Felarx",1,1.2],["Ferrox",0,1.2],["Fluctus",3,1.2],["Flux Rifle",0,1.2],["Fragor",4,1.2],["Fragor Prime",4,1.2],["Fulmin",0,1.2],["Fulmin Prime",0,1.2],["Furax",4,1.2],["Furax Wraith",4,1.2],["Furis",2,1.2],["Fusilai",2,1.2],["Galariak Prime",4,1.2],["Galatine",4,1.2],["Galatine Prime",4,1.2],["Galvacord",4,1.2],["Gammacor",2,1.2],["Gazal Machete",4,1.2],["Ghoulsaw",4,1.2],["Glaive",4,1.2],["Glaive Prime",4,1.2],["Glaxion",0,1.2],["Glaxion Vandal",0,1.2],["Gorgon",0,1.2],["Gorgon Wraith",0,1.2],["Gotva Prime",0,1.2],["Grakata",0,1.2],["Gram",4,1.2],["Gram Prime",4,1.2],["Grattler",3,1.2],["Grimoire",2,1.2],["Grinlok",0,1.2],["Guandao",4,1.2],["Guandao Prime",4,1.2],["Gunsen",4,1.2],["Gunsen Prime",4,1.2],["Haalvu",0,1.2],["Halikar",4,1.2],["Halikar Wraith",4,1.2],["Harmony",4,1.2],["Harpak",0,1.2],["Hate",4,1.2],["Heat Dagger",4,1.2],["Heat Sword",4,1.2],["Hek",1,1.2],["Heliocor",4,1.2],["Helstrum",0,1.2],["Hema",0,1.2],["Hespar",4,1.2],["Higasa",0,1.2],["Hikou",2,1.2],["Hikou Prime",2,1.2],["Hind",0,1.2],["Hirudo",4,1.2],["Hystrix",2,1.2],["Hystrix Prime",2,1.2],["Ignis",0,1.2],["Ignis Wraith",0,1.2],["Imperator",3,1.2],["Imperator Vandal",3,1.2],["Innodem",4,1.2],["Jat Kittag",4,1.2],["Jat Kusar",4,1.2],["Javlok",0,1.2],["Jaw Sword",4,1.2],["Kama",4,1.2],["Karak",0,1.2],["Karak Wraith",0,1.2],["Karyst",4,1.2],["Karyst Prime",4,1.2],["Keratinos",4,1.2],["Kesheg",4,1.2],["Kestrel",4,1.2],["Kestrel Prime",4,1.2],["Knell",2,1.2],["Knell Prime",2,1.2],["Kogake",4,1.2],["Kogake Prime",4,1.2],["Kohm",1,1.2],["Kohmak",2,1.2],["Komorex",0,1.2],["Kompressa",2,1.2],["Kompressa Prime",2,1.2],["Korrudo",4,1.2],["Korumm",4,1.2],["Kraken",2,1.2],["Kreska",4,1.2],["Krohkur",4,1.2],["Kronen",4,1.2],["Kronen Prime",4,1.2],["Kulstar",2,1.2],["Kunai",2,1.2],["Kuva Ayanga",3,1.2],["Kuva Brakk",2,1.2],["Kuva Bramma",0,1.2,1],["Kuva Chakkhurr",0,1.2],["Kuva Drakgoon",1,1.2],["Kuva Ghoulsaw",4,1.2],["Kuva Grattler",3,1.2],["Kuva Hek",1,1.2],["Kuva Hind",0,1.2],["Kuva Karak",0,1.2],["Kuva Kohm",1,1.2],["Kuva Kraken",2,1.2],["Kuva Nukor",2,1.2],["Kuva Ogris",0,1.2],["Kuva Quartakk",0,1.2],["Kuva Seer",2,1.2],["Kuva Shildeg",4,1.2],["Kuva Sobek",1,1.2],["Kuva Tonkor",0,1.2],["Kuva Twin Stubbas",2,1.2],["Kuva Zarr",0,1.2],["Lacera",4,1.2],["Lacerten",4,1.2],["Laetum",2,1.2],["Lanka",0,1.2],["Larkspur",3,1.2],["Larkspur Prime",3,1.2],["Laser Rifle",0,1.2],["Lato",2,1.2],["Lato Prime",2,1.2],["Lato Vandal",2,1.2],["Latron",0,1.2],["Latron Prime",0,1.2],["Latron Wraith",0,1.2],["Lecta",4,1.2],["Lenz",0,1.2,1],["Lesion",4,1.2],["Lex",2,1.2],["Lex Prime",2,1.2],["Machete",4,1.2],["Machete Wraith",4,1.2],["Magistar",4,1.2],["Magnus",2,1.2],["Magnus Prime",2,1.2],["Mandonel",3,1.2],["Mara Detron",2,1.2],["Marelok",2,1.2],["Masseter",4,1.2],["Masseter Prime",4,1.2],["Mausolon",3,1.2],["Mios",4,1.2],["Mire",4,1.2],["Miter",0,1.2],["Mk1-Bo",4,1.2],["Mk1-Braton",0,1.2],["Mk1-Furax",4,1.2],["Mk1-Furis",2,1.2],["Mk1-Kunai",2,1.2],["Mk1-Paris",0,1.2,1],["Mk1-Strun",1,1.2],["Morgha",3,1.2],["Multron",0,1.2],["Mutalist Cernos",0,1.2,1],["Mutalist Quanta",0,1.2],["Nagantaka",0,1.2],["Nagantaka Prime",0,1.2],["Nami Skyla",4,1.2],["Nami Skyla Prime",4,1.2],["Nami Solo",4,1.2],["Nataruk",0,1.2,1],["Nepheri",4,1.2],["Nikana",4,1.2],["Nikana Prime",4,1.2],["Ninkondi",4,1.2],["Ninkondi Prime",4,1.2],["Nukor",2,1.2],["Nunchasa",0,1.2,1],["Obex",4,1.2],["Ocucor",2,1.2],["Ogris",0,1.2],["Ohma",4,1.2],["Okina",4,1.2],["Okina Prime",4,1.2],["Onos",2,1.2],["Opticor",0,1.2],["Opticor Vandal",0,1.2],["Orthos",4,1.2],["Orthos Prime",4,1.2],["Orvius",4,1.2],["Pandero",2,1.2],["Pandero Prime",2,1.2],["Pangolin Prime",4,1.2],["Pangolin Sword",4,1.2],["Panthera",0,1.2],["Panthera Prime",0,1.2],["Paracesis",4,1.2],["Paracyst",0,1.2],["Paris",0,1.2,1],["Paris Prime",0,1.2,1],["Pathocyst",4,1.2],["Pennant",4,1.2],["Penta",0,1.2],["Perigale",0,1.2],["Perigale Prime",0,1.2],["Phaedra",3,1.2],["Phage",1,1.2],["Phantasma",1,1.2],["Phantasma Prime",1,1.2],["Phenmor",0,1.2],["Plague Keewar (Zaw strike)",4,1.2],["Plasma Sword",4,1.2],["Plinx",2,1.2],["Pox",2,1.2],["Praedos",4,1.2],["Pride",4,1.2],["Prime Laser Rifle",0,1.2],["Prisma Angstrum",2,1.2],["Prisma Burst Laser",2,1.2],["Prisma Dual Cleavers",4,1.2],["Prisma Dual Decurions",3,1.2],["Prisma Gorgon",0,1.2],["Prisma Grakata",0,1.2],["Prisma Grinlok",0,1.2],["Prisma Lenz",0,1.2,1],["Prisma Machete",4,1.2],["Prisma Obex",4,1.2],["Prisma Ohma",4,1.2],["Prisma Skana",4,1.2],["Prisma Tetra",0,1.2],["Prisma Twin Gremlins",2,1.2],["Proboscis Cernos",0,1.2,1],["Prova",4,1.2],["Prova Vandal",4,1.2],["Pulmonars",4,1.2],["Pupacyst",4,1.2],["Purgator 1",0,1.2],["Pyrana",2,1.2],["Pyrana Prime",2,1.2],["Quanta",0,1.2],["Quanta Vandal",0,1.2],["Quartakk",0,1.2],["Quassus",4,1.2],["Quassus Prime",4,1.2],["Quatz",2,1.2],["Quellor",0,1.2],["Rakta Ballistica",2,1.2],["Rakta Cernos",0,1.2,1],["Rakta Dark Dagger",4,1.2],["Rauta",1,1.2],["Reaper Prime",4,1.2],["Reconifex",0,1.2],["Redeemer",4,1.2],["Redeemer Prime",4,1.2],["Riot-848",2,1.2],["Ripkas",4,1.2],["Rubico",0,1.2],["Rubico Prime",0,1.2],["Rumblejack",4,1.2],["Ruvox",4,1.2],["Sagek Prime",2,1.2],["Sampotes",4,1.2],["Sancti Castanas",2,1.2],["Sancti Magistar",4,1.2],["Sancti Tigris",1,1.2],["Sarofang",4,1.2],["Sarofang Prime",4,1.2],["Sarpa",4,1.2],["Scindo",4,1.2],["Scindo Prime",4,1.2],["Scoliac",4,1.2],["Scourge",0,1.2],["Scourge Prime",0,1.2],["Scyotid",2,1.2],["Secura Dual Cestra",2,1.2],["Secura Lecta",4,1.2],["Secura Penta",0,1.2],["Seer",2,1.2],["Sepulcrum",2,1.2],["Serro",4,1.2],["Shaku",4,1.2],["Shedu",0,1.2],["Sheev",4,1.2],["Sibear",4,1.2],["Sicarus",2,1.2],["Sicarus Prime",2,1.2],["Sigma & Octantis",4,1.2],["Silva & Aegis",4,1.2],["Silva & Aegis Prime",4,1.2],["Simulor",0,1.2],["Skana",4,1.2],["Skana Prime",4,1.2],["Skiajati",4,1.2],["Slaytra",4,1.2],["Snipetron",0,1.2],["Snipetron Vandal",0,1.2],["Sobek",1,1.2],["Soma",0,1.2],["Soma Prime",0,1.2],["Sonicor",2,1.2],["Spectra",2,1.2],["Spectra Vandal",2,1.2],["Spinnerex",4,1.2],["Spira",2,1.2],["Spira Prime",2,1.2],["Sporothrix",0,1.2],["Stahlta",0,1.2],["Staticor",2,1.2],["Steflos",1,1.2],["Steflos Prime",1,1.2],["Stinger",0,1.2],["Stradavar",0,1.2],["Stradavar Prime",0,1.2],["Stropha",4,1.2],["Strun",1,1.2],["Strun Prime",1,1.2],["Strun Wraith",1,1.2],["Stubba",2,1.2],["Stug",2,1.2],["Sun & Moon",4,1.2],["Supra",0,1.2],["Supra Vandal",0,1.2],["Sweeper",1,1.2],["Sweeper Prime",1,1.2],["Syam",4,1.2],["Sybaris",0,1.2],["Sybaris Prime",0,1.2],["Sydon",4,1.2],["Synapse",0,1.2],["Synoid Gammacor",2,1.2],["Synoid Heliocor",4,1.2],["Synoid Simulor",0,1.2],["Tak & Lug",4,1.2],["Talons",2,1.2],["Tatsu",4,1.2],["Tatsu Prime",4,1.2],["Tazicor",0,1.2],["Tekko",4,1.2],["Tekko Prime",4,1.2],["Telos Akbolto",2,1.2],["Telos Boltace",4,1.2],["Telos Boltor",0,1.2],["Tenet Agendus",4,1.2],["Tenet Arca Plasmor",1,1.2],["Tenet Cycron",2,1.2],["Tenet Detron",2,1.2],["Tenet Diplos",2,1.2],["Tenet Envoy",0,1.2],["Tenet Exec",4,1.2],["Tenet Ferrox",0,1.2],["Tenet Flux Rifle",0,1.2],["Tenet Glaxion",0,1.2],["Tenet Grigori",4,1.2],["Tenet Livia",4,1.2],["Tenet Plinx",2,1.2],["Tenet Quanta",0,1.2],["Tenet Spirex",2,1.2],["Tenet Tetra",0,1.2],["Tenora",0,1.2],["Tenora Prime",0,1.2],["Tetra",0,1.2],["Thalys",4,1.2],["Thornbak",0,1.2],["Tiberon",0,1.2],["Tiberon Prime",0,1.2],["Tigris",1,1.2],["Tigris Prime",1,1.2],["Tipedo",4,1.2],["Tipedo Prime",4,1.2],["Tonbo",4,1.2],["Tonkkatt",4,1.2],["Tonkor",0,1.2],["Torid",0,1.2],["Trumna",0,1.2],["Trumna Prime",0,1.2],["Twin Basolk",4,1.2],["Twin Grakatas",2,1.2],["Twin Gremlins",2,1.2],["Twin Kohmak",2,1.2],["Twin Krohkur",4,1.2],["Twin Rogga",2,1.2],["Twin Vipers",2,1.2],["Twin Vipers Wraith",2,1.2],["Tysis",2,1.2],["Vadarya Prime",0,1.2],["Vastilok",4,1.2],["Vasto",2,1.2],["Vasto Prime",2,1.2],["Vaykor Hek",1,1.2],["Vaykor Marelok",2,1.2],["Vaykor Sydon",4,1.2],["Vectis",0,1.2],["Vectis Prime",0,1.2],["Veldt",0,1.2],["Velocitus",3,1.2],["Velox",2,1.2],["Velox Prime",2,1.2],["Venato",4,1.2],["Venato Prime",4,1.2],["Venka",4,1.2],["Venka Prime",4,1.2],["Verdilac",4,1.2],["Verglas",0,1.2],["Verglas Prime",0,1.2],["Vericres",4,1.2],["Vesper 77",2,1.2],["Vinquibus",0,1.2],["Viper",2,1.2],["Viper Wraith",2,1.2],["Vitrica",4,1.2],["Volnus",4,1.2],["Volnus Prime",4,1.2],["Vulcax",0,1.2],["Vulkar",0,1.2],["Vulkar Wraith",0,1.2],["Vulklok",0,1.2],["War",4,1.2],["War Prime",4,1.2],["Wolf Sledge",4,1.2],["Wrath",4,1.2],["Xoris",4,1.2],["Zakti",2,1.2],["Zakti Prime",2,1.2],["Zarr",0,1.2],["Zenistar",4,1.2],["Zenith",0,1.2],["Zhuge",0,1.2],["Zhuge Prime",0,1.2],["Zylok",2,1.2],["Zylok Prime",2,1.2],["Zymos",2,1.2]
];
