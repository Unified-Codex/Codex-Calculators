let renderedWeapon;
function btns(el,items,cur,fn){
  // These groups have fixed positions. Keep focused buttons mounted on selection.
  items.forEach((text,i)=>{
    const b=el.children[i]||el.appendChild(document.createElement('button'));
    b.type='button';
    if(b.textContent!==text)b.textContent=text;
    b.setAttribute('aria-pressed',i===cur);
    b.onclick=()=>fn(i);
  });
}
function render(){
  fix();
  $('rivenRank').value=String(st.rank);
  renderedWeapon=setWeaponLookupSummary($('wn').value);
  updateIPSNotice();
  const cfg=C[st.c];
  btns($('wt'),W.map(rivenLabel),st.w,i=>{st.w=i;st.bow=false;$('wn').value='';$('wc').textContent='';render()});
  btns($('cfg'),C.map(({p,n})=>rivenLang()==='en'?p+' Positive, '+n+' Negative':rivenUi(p+' pos, '+n+' neg')),st.c,i=>{
    const next=C[i],positive=st.sel.slice(0,Math.min(cfg.p,next.p));
    // A negative must never move into a newly opened positive slot, or vice versa.
    if(next.n&&cfg.n){
      while(positive.length<next.p)positive.push(-1);
      positive.push(st.sel[cfg.p]);
    }
    st.sel=positive;st.c=i;render();
  });
  const slots=$('slots');slots.innerHTML='';
  st.sel.forEach((v,k)=>{
    const isN=k>=cfg.p;
    const d=document.createElement('div');d.className='slot '+(isN?'n':'p');
    const lab=(isN?rivenLabel('Negative'):rivenLabel('Positive'))+' '+(isN?k-cfg.p+1:k+1);
    const heavyCritNote=v>=0&&isHeavyCritSelection(k,S[v][0]);
    const bowFireRateNote=v>=0&&isBowFireRateStat(S[v][0]);
    d.innerHTML=`<label class="lbl tag" id="riven-label-${k}" for="s${k}">${lab}</label><div class="cb${v>=0&&ICON[S[v][0]]?' has':''}${v>=0&&SPLD.has(S[v][0])?' splv':''}">${v>=0?ic(S[v][0]):''}<input id="s${k}" type="text" role="combobox" aria-autocomplete="list" aria-controls="riven-stat-${k}" aria-expanded="false" autocomplete="off" value="${v<0?'':rivenLabel(S[v][0])}" placeholder="${rivenLabel('Select a stat')}"><ul id="riven-stat-${k}" class="cl" role="listbox" aria-labelledby="riven-label-${k}" hidden></ul></div>${v>=0&&SPLD.has(S[v][0])?'<div class="sps">'+rivenUi('Spliced Stat')+' - <a href="https://wiki.warframe.com/w/Riven_Splicer" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">'+rivenUi('Riven Splicer Required')+'</a></div>':''}${v>=0&&S[v][0]==='Weakpoint Damage'?'<div class="weakpoint-bug-note">'+rivenUi('Headshots on weakpoints apply 1.5× the listed bonus. Other weakpoint hits apply 1.0×.')+'</div>':''}${heavyCritNote?'<div class="heavycrit-note">'+rivenUi('Critical Chance is doubled for heavy attacks')+'</div>':''}${bowFireRateNote?'<div class="heavycrit-note">'+rivenUi('Fire Rate is doubled for bows')+'</div>':''}`;
    cb(d,k,v);
    slots.appendChild(d);
  });
  const res=$('res');res.innerHTML=st.sel.every(v=>v<0)?`<div class="card" style="border-left-color:var(--line)"><span class="meta">${rivenUi('Pick some stats above to see their roll ranges.')}</span></div>`:'';
  st.sel.forEach((v,k)=>{
    const entry=buildResultEntry(v,k,cfg);
    if(!entry)return;
    const c=document.createElement('div');c.className='card'+(entry.neg?' n':'')+(SPLD.has(entry.name)?' spliced':'');
    c.innerHTML=`<div class="top"><span class="name">${ic(entry.name)}${rivenLabel(entry.name)}</span><span class="meta">${rivenLabel(entry.neg?'Negative':'Positive')} \u00b7 ${rivenLabel('base')} ${fmt(entry.base,entry.u)}</span></div>
    <div class="range" dir="ltr"><bdi>${fmt(entry.lo,entry.u)}</bdi><span>${rivenLabel("to")}</span><bdi>${fmt(entry.hi,entry.u)}</bdi>${entry.doubleRange?` <span class="heavycrit-range">${entry.doubleRange} <span class="doubled-label">(${rivenLabel(entry.doubledLabel)})</span></span>`:''}${entry.name==='Weakpoint Damage'?` <span class="weakpoint-bug-range">(<bdi>${fmt(entry.lo*1.5,entry.u)}</bdi> ${rivenLabel('to')} <bdi>${fmt(entry.hi*1.5,entry.u)}</bdi>) <span class="weakpoint-bug-detail" dir="auto">${rivenUi('Headshot weakpoints (1.5× bonus)')}</span></span>`:''}</div>${entry.name==='Weakpoint Damage'?'<button type="button" class="weakpoint-learn weakpoint-result-link" data-weakpoint-info>'+rivenUi('How Does Weakpoint Damage Work?')+'</button>':''}<div class="bar"><i></i></div>
    <div class="mid" dir="ltr"> ${rivenLabel("Center")} ${fmt(entry.e,entry.u)} \u00b7 ${+entry.base.toFixed(4)} \u00d7 ${entry.neg?cfg.m:cfg.b}${entry.fl===-1?' \u00d7 (-1)':''} \u00d7 (0.9 ${rivenLabel('to')} 1.1)</div>
    <button type="button" class="grade-toggle" data-grade-slot="${k}" aria-expanded="${gradeExpandedSlots.has(k)}" aria-controls="grade-panel-${k}">${rivenUi(gradeExpandedSlots.has(k)?'Hide Grade Ranges':'Show Grade Ranges')} <span class="grade-chevron" aria-hidden="true">\u25be</span></button>
    <div id="grade-panel-${k}" class="grade-panel" ${gradeExpandedSlots.has(k)?'':'hidden'}>${gradeExpandedSlots.has(k)?gradeTable(entry):''}</div>`;
    if(entry.name==='Ammo Efficiency'){
      const note=document.createElement('div');
      note.className='meta ammo-cap';
      note.textContent=rivenUi('Total Ammo Efficiency is capped at 75% across all sources.');
      c.querySelector('.mid').after(note);
    }
    res.appendChild(c);
  });
  if(!$('spp').hidden)renderSplice();
}
$('rivenRank').addEventListener('change',event=>{
  st.rank=Number(event.currentTarget.value);
  render();
  if(!$('bp').hidden)renderBase();
});
// Delegate grade controls because render() replaces the result cards.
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
