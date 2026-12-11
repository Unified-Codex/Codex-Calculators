const bs={w:0,m:0};
function renderBase(){
  btns($('bm'),['Positive Ranges','Negative Ranges'].map(rivenUi),bs.m,i=>{bs.m=i;renderBase()});
  btns($('bf'),W.map(rivenLabel),bs.w,i=>{bs.w=i;renderBase()});
  const w=bs.w,neg=bs.m===1,f=(x,u)=>fmt(x,u);
  const L=C.filter(c=>neg?c.n:true),lab=c=>`${c.p}p${c.n?'1n':''}`;
  let t=`<tr><th>${rivenUi('Stat')}</th><th>${rivenUi('Base')}</th>`+L.map(c=>`<th>${lab(c)}</th>`).join('')+'</tr>';
  (neg?ORDN:ORD).forEach(i=>{
    const s=S[i];if(s[w+1]===null||neg&&NONEG.has(s[0]))return;
    const b=s[w+1]*rivenRankScale(),u=s[6],fl=s[0]==='Weapon Recoil'?-1:1;
    t+=`<tr><td class="n">${ic(s[0])}${rivenLabel(s[0])}</td><td class="s">${f(b,u)}</td>`+L.map(c=>{const e=b*(neg?c.m:c.b)*fl;return `<td class="s" dir="ltr">${f(e*.9,u)} ${rivenLabel('to')} ${f(e*1.1,u)}</td>`}).join('')+'</tr>';
  });
  $('bt').innerHTML=t;
  $('bt').style.minWidth='0';
  const baseNote = neg?"Negative ranges use the layout's negative multiplier (base \u00d7 multiplier \u00d7 0.9 to 1.1) and are listed from the weakest roll to the strongest.":'Positive ranges are base \u00d7 layout multiplier \u00d7 0.9 to 1.1.';
  const translatePart = text => window.rivenLongTranslate ? window.rivenLongTranslate(text) : text;
  $('bn').textContent=[translatePart(baseNote), ...(w===0?[translatePart('Bows have their fire rate base doubled.')]:[]), translatePart('Weapon Recoil is shown the way the game displays it.')].join(' ');
}
const SR=[
['Gas Damage','Toxin Damage','Heat Damage'],
['Corrosive Damage','Toxin Damage','Electricity Damage'],
['Viral Damage','Toxin Damage','Cold Damage'],
['Radiation Damage','Heat Damage','Electricity Damage'],
['Blast Damage','Heat Damage','Cold Damage'],
['Magnetic Damage','Electricity Damage','Cold Damage'],
['Damage vs Orokin','Damage vs Corpus','Damage vs Grineer'],
['Damage vs Techrot','Damage vs Corpus','Damage vs Infested'],
['Damage vs Scaldra','Damage vs Infested','Damage vs Grineer'],
['Status Damage','Damage / Melee Damage','Status Chance'],
['Weakpoint Damage','Damage / Melee Damage','Zoom'],
['Weakpoint Damage','Damage / Melee Damage','Multishot'],
['Weakpoint Critical Chance','Critical Chance','Zoom'],
['Weakpoint Critical Chance','Critical Chance','Multishot'],
['Ammo Efficiency','Magazine Capacity','Reload Speed'],
['Ammo Efficiency','Weapon Recoil','Ammo Maximum'],
['Reload While Holstered','Ammo Maximum','Reload Speed'],
['Reload While Holstered','Ammo Maximum','Magazine Capacity'],
['Slam Attack Damage','Damage / Melee Damage','Fire Rate / Attack Speed'],
['Parry Angle','Fire Rate / Attack Speed','Range'],
['Heavy Attack Wind Up Speed','Heavy Attack Efficiency','Combo Duration'],
['Melee Damage On Heavy Attack','Heavy Attack Efficiency','Additional Combo Count Chance']];
const sp={w:-1};
function renderSplice(){
  btns($('spf'),['All weapons',...W].map(x=>rivenUi(x)),sp.w+1,i=>{sp.w=i-1;renderSplice()});
  const idx=n=>S.findIndex(s=>s[0]===n);
  const okw=(r,w)=>r.every(n=>avail(idx(n),w));
  const have=new Set(st.sel.filter(v=>v>=0));
  const ws=sp.w<0?[0,1,2,3,4]:[sp.w];
  const names=[...new Set(SR.map(r=>r[0]))];
  let h='';
  names.forEach(n=>{
    const rs=SR.filter(r=>r[0]===n&&ws.some(w=>okw(r,w)));
    if(!rs.length)return;
    const cw=[0,1,2,3,4].filter(w=>SR.some(r=>r[0]===n&&okw(r,w)));
    const cats=cw.length===5?rivenUi('All weapons'):cw.length===4&&!cw.includes(4)?rivenUi('Ranged weapons'):cw.length===1&&cw[0]===4?rivenLabel('Melee / Zaw')+' '+rivenUi('only'):cw.map(w=>rivenLabel(W[w])).join(', ');
    h+=`<div class="spc"><div class="top"><span class="name">${ic(n)}${rivenLabel(n)}</span><span class="meta">${cats}</span></div>`+
      (n==='Ammo Efficiency'?'<div class="meta ammo-cap">'+rivenUi('Total Ammo Efficiency is capped at 75% across all sources.')+'</div>':'')+
      rs.map((r,j)=>{
        const a=idx(r[1]),b=idx(r[2]),rdy=okw(r,st.w)&&have.has(a)&&have.has(b);
        return (j?`<div class="or">${rivenUi('or')}</div>`:'')+`<div class="rcp">${ic(r[1])}${rivenLabel(r[1])}<b>+</b>${ic(r[2])}${rivenLabel(r[2])}${rdy?`<span class="bowtag">${rivenUi('On your riven')}</span>`:''}</div>`;
      }).join('')+'</div>';
  });
  $('spg').innerHTML=h;
  $('spn').textContent=RIVEN_SPLICE_NOTE[rivenLang()]||'Listed per weapon type using the stats that type can actually roll. "On your riven" appears when both ingredient stats are currently selected above.';
}
$('spb').onclick=()=>{const p=$('spp'),o=p.hidden;p.hidden=!o;$('spb').setAttribute('aria-expanded',o);if(o)renderSplice()};
$('bb').onclick=()=>{const p=$('bp'),o=p.hidden;p.hidden=!o;$('bb').setAttribute('aria-expanded',o);if(o){bs.w=st.w;renderBase()}};
$('xb').onclick=()=>{const p=$('xp'),o=p.hidden;p.hidden=!o;$('xb').setAttribute('aria-expanded',o)};
render();

$('ca').onclick=()=>{st.sel=st.sel.map(()=>-1);st.cleared=true;render()};
