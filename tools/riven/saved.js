// Personal convenience tools: saved configurations stay in this browser; share URLs
// contain only the selected calculator setup and can be opened by anyone with the link.
const SAVED_KEY='riven-calculator-saved-setups-v1';
function setupSnapshot(){return {rank:st.rank,w:st.w,weaponCategory:W[st.w],c:st.c,d:1,sel:[...st.sel],bow:!!st.bow,weaponName:getMatchedWeapon($('wn').value)?.[0]||$('wn').value||''};}
function validateSnapshot(x){
  if(!x||typeof x!=='object'||!Number.isInteger(x.w)||x.w<0||x.w>=W.length||!Number.isInteger(x.c)||x.c<0||x.c>=C.length)return null;
  if(x.rank!==undefined&&(!Number.isInteger(x.rank)||x.rank<0||x.rank>8))return null;
  const cfg=C[x.c],need=cfg.p+cfg.n;
  // Explicitly include category names in new share codes; accept older numeric-only codes.
  if(x.weaponCategory!==undefined&&x.weaponCategory!==W[x.w])return null;
  if(x.sel!==undefined&&(!Array.isArray(x.sel)||x.sel.length>need))return null;
  if(x.d!==undefined){const d=Number(x.d);if(!Number.isFinite(d)||d!==1)return null;}
  if(x.bow!==undefined&&typeof x.bow!=='boolean')return null;
  if(x.weaponName!==undefined&&(typeof x.weaponName!=='string'||x.weaponName.length>120))return null;
  const weaponName=typeof x.weaponName==='string'?x.weaponName.trim():'';
  const found=weaponName?getMatchedWeapon(weaponName):null;
  // An empty weapon name means the user selected the weapon category manually.
  // Accept the previous category for a specifically corrected named weapon.
  if(weaponName&&(!found||(found[1]!==x.w&&LEGACY_WEAPON_CATEGORIES.get(found[0])!==x.w)))return null;
  const category=found?found[1]:x.w;
  const actualBow=found?!!found[3]:false;
  if(x.bow!==undefined&&x.bow!==actualBow)return null;
  const raw=Array.isArray(x.sel)?x.sel:[],sel=[];
  for(let k=0;k<need;k++){
    const v=raw[k]===undefined?-1:raw[k];
    if(v===-1){sel.push(-1);continue;}
    if(!isSelectableStat(v,category,k,cfg,sel,found))return null;
    sel.push(v);
  }
  return {rank:x.rank??8,w:category,weaponCategory:W[category],c:x.c,d:1,sel,bow:actualBow,weaponName:found?found[0]:''};
}
function applySnapshot(x){
  const snap=validateSnapshot(x);if(!snap)return false;
  st.rank=snap.rank;st.w=snap.w;st.c=snap.c;st.sel=snap.sel;st.cleared=false;
  $('wn').value=weaponInputName(snap.weaponName);
  const found=setWeaponLookupSummary(snap.weaponName);
  st.bow=found?!!found[3]:false;
  render();if(!$('bp').hidden)renderBase();return true;
}
function getSaved(){
  try{
    const x=JSON.parse(localStorage.getItem(SAVED_KEY)||'[]');
    return Array.isArray(x)?x.filter(item=>item&&typeof item==='object'&&typeof item.name==='string'&&item.name.trim()):[];
  }catch(e){return []}
}
function setStatus(msg){$('toolStatus').textContent=msg;}
function copyText(text){const legacyCopy=()=>{const ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.opacity='0';ta.style.pointerEvents='none';document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch(e){}ta.remove();return ok?Promise.resolve():Promise.reject(new Error('Clipboard unavailable'));};if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(text).catch(()=>legacyCopy());return legacyCopy();}
