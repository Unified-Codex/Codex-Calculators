const NONEG=new Set(['Heat Damage','Cold Damage','Electricity Damage','Toxin Damage','Blast Damage','Corrosive Damage','Gas Damage','Magnetic Damage','Radiation Damage','Viral Damage','Damage vs Orokin','Damage vs Scaldra','Damage vs Techrot','Status Damage','Weakpoint Damage','Weakpoint Critical Chance','Ammo Efficiency','Reload While Holstered','Slam Attack Damage','Parry Angle','Heavy Attack Wind Up Speed','Melee Damage On Heavy Attack','Punch Through']);
const SPLD=new Set([...NONEG].filter(n=>n!=='Punch Through'&&!/^(Heat|Cold|Electricity|Toxin) Damage$/.test(n)));
const POSO=['Critical Chance','Critical Damage','Multishot','Damage / Melee Damage','Fire Rate / Attack Speed','Status Chance','Status Duration','Status Damage','Critical Chance for Slide Attack','Finisher Damage','Heavy Attack Efficiency','Additional Combo Count Chance','Chance to Gain Combo Count','Combo Duration','Initial Combo','Range','Heat Damage','Cold Damage','Electricity Damage','Toxin Damage','Blast Damage','Corrosive Damage','Gas Damage','Magnetic Damage','Radiation Damage','Viral Damage','Weakpoint Critical Chance','Weakpoint Damage','Slam Attack Damage','Heavy Attack Wind Up Speed','Melee Damage On Heavy Attack','Parry Angle','Ammo Efficiency','Reload While Holstered','Reload Speed','Projectile Speed','Impact Damage','Puncture Damage','Slash Damage','Magazine Capacity','Ammo Maximum','Punch Through','Damage vs Corpus','Damage vs Grineer','Damage vs Infested','Damage vs Orokin','Damage vs Scaldra','Damage vs Techrot','Zoom','Weapon Recoil'],NEGO=['Weapon Recoil','Zoom','Ammo Maximum','Magazine Capacity','Impact Damage','Puncture Damage','Slash Damage','Reload Speed','Projectile Speed','Status Duration','Damage vs Corpus','Damage vs Grineer','Damage vs Infested'];
const mk=list=>{const m={};list.forEach((n,i)=>{if(!(n in m))m[n]=i});return S.map((s,i)=>i).sort((a,b)=>((m[S[a][0]]??999)-(m[S[b][0]]??999))||S[a][0].localeCompare(S[b][0]))};
const ORD=mk(POSO),ORDN=mk(NEGO.concat(POSO)),ORDA=S.map((s,i)=>i).sort((a,b)=>S[a][0].localeCompare(S[b][0]));
const tipEl=document.createElement('div');tipEl.id='tip';tipEl.setAttribute('role','tooltip');tipEl.hidden=true;document.body.appendChild(tipEl);
function cb(d,k,v){
  const inp=d.querySelector('input'),ul=d.querySelector('ul');let act=-1;
  const en=()=>[...ul.querySelectorAll('li:not(.dis)')];
  const close=()=>{tipEl.hidden=true;ul.hidden=true;inp.setAttribute('aria-expanded','false');act=-1;inp.removeAttribute('aria-activedescendant')};
  const cfg=C[st.c],isNeg=k>=cfg.p;
  const sameSignSelections=()=>st.sel.filter((_,j)=>j!==k&&(j>=cfg.p)===isNeg);
  const isSpliced=stat=>stat>=0&&SPLD.has(S[stat][0]);
  const pick=i=>{
    const replacesSplice=isSpliced(i);
    const used=sameSignSelections().filter(stat=>!replacesSplice||stat===i||!isSpliced(stat));
    if(!isSelectableStat(i,st.w,k,cfg,used))return;
    const opposite=st.sel.findIndex((stat,j)=>stat===i&&(j>=cfg.p)!==isNeg);
    if(opposite>=0)st.sel[opposite]=-1;
    if(replacesSplice){
      st.sel.forEach((stat,j)=>{if(j!==k&&isSpliced(stat))st.sel[j]=-1});
    }
    st.sel[k]=i;
    tipEl.hidden=true;
    tipEl._p=false;
    const restoreFocus=document.activeElement===inp;
    render();
    if(restoreFocus){
      const field=$('s'+k);
      field.dataset.restoreFocus='';
      field.focus({preventScroll:true});
      delete field.dataset.restoreFocus;
    }
  };
  const mark=n=>{const a=en();a.forEach(x=>x.classList.remove('act'));if(a.length){act=(n+a.length)%a.length;a[act].classList.add('act');inp.setAttribute('aria-activedescendant',a[act].id);a[act].scrollIntoView({block:'nearest'})}};
  const show=q=>{
    const qt=q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const others=sameSignSelections();let L=(isNeg?ORDN:ORD).filter(i=>avail(i,st.w)&&!restrictedIPS(i)&&(!isNeg||!NONEG.has(S[i][0])));
    if(qt.length){
      const w=L.filter(i=>{const t=(S[i][0]+" "+rivenLabel(S[i][0])).toLowerCase().split(/[\s\/]+/);return qt.every(x=>t.some(y=>y.startsWith(x)))});
      L=w.length?w:L.filter(i=>(S[i][0]+" "+rivenLabel(S[i][0])).toLowerCase().includes(qt.join(' ')));
    }
    const hasSplice=st.sel.some(isSpliced);
    const isReplacement=i=>hasSplice&&i!==v&&isSpliced(i);
    const regular=L.filter(i=>!isReplacement(i));
    const unique=regular.filter(i=>!others.includes(i)), duplicates=regular.filter(i=>others.includes(i));
    L=[...unique,...duplicates,...L.filter(isReplacement)];
    ul.innerHTML=L.length?L.map(i=>{
      const duplicate=others.includes(i);
      const style=isReplacement(i)?'splice-replacement':isSpliced(i)?'spl':'';
      const classes=[duplicate?'dis':'',style,i===v?'cur':''].filter(Boolean).join(' ');
      const tip=duplicate?rivenUi('Stat already selected elsewhere'):'';
      return `<li id="riven-stat-${k}-${i}" role="option" aria-selected="${i===v}" aria-disabled="${duplicate}" data-i="${i}" class="${classes}"${tip?` data-tip="${tip}"`:''}>${rivenLabel(S[i][0])}</li>`;
    }).join(''):`<li role="option" aria-disabled="true" class="dis">${rivenUi('No matching stats')}</li>`;
    act=-1;inp.removeAttribute('aria-activedescendant');ul.hidden=false;inp.setAttribute('aria-expanded','true');
    const c=ul.querySelector('.cur');if(c&&!qt.length)c.scrollIntoView({block:'nearest'});
  };
  ul.onmousemove=e=>{const li=e.target.closest('li[data-tip]');if(!li){if(!tipEl._p)tipEl.hidden=true;return}tipEl.textContent=li.dataset.tip;tipEl.hidden=false;tipEl.style.left=Math.max(8,Math.min(e.clientX+14,innerWidth-tipEl.offsetWidth-8))+'px';tipEl.style.top=(e.clientY+16)+'px'};
  ul.onmouseleave=()=>{if(!tipEl._p)tipEl.hidden=true};
  ul.onmousedown=e=>e.preventDefault();
  ul.onclick=e=>{tipEl.hidden=true;tipEl._p=false;const li=e.target.closest('li');if(!li)return;if(li.classList.contains('dis')){if(li.dataset.tip){const r=li.getBoundingClientRect();tipEl.textContent=li.dataset.tip;tipEl.hidden=false;tipEl.style.left=Math.max(8,Math.min(r.left,innerWidth-tipEl.offsetWidth-8))+'px';tipEl.style.top=(r.bottom+6)+'px';tipEl._p=true;clearTimeout(tipEl._t);tipEl._t=setTimeout(()=>{tipEl._p=false;tipEl.hidden=true},2400)}return}pick(+li.dataset.i)};
  inp.onfocus=()=>{if('restoreFocus' in inp.dataset)return;inp.select();show('');if(matchMedia('(max-width:620px)').matches)setTimeout(()=>inp.scrollIntoView({block:'start',behavior:'smooth'}),200)};
  inp.onclick=()=>{if(ul.hidden)show('')};
  inp.oninput=()=>show(inp.value);
  inp.onblur=()=>{close();inp.value=v<0?'':rivenLabel(S[v][0])};
  inp.onkeydown=e=>{
    if(e.key==='ArrowDown'){e.preventDefault();if(ul.hidden)show(inp.value);mark(act+1)}
    else if(e.key==='ArrowUp'){e.preventDefault();if(ul.hidden)show('');mark(act<0?-1:act-1)}
    else if(e.key==='Enter'){e.preventDefault();const a=en();const t=a[act>=0?act:0];if(!ul.hidden&&t)pick(+t.dataset.i)}
    else if(e.key==='Escape'){inp.blur()}
  };
}
