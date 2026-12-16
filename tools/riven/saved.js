// An explicit save or load identifies the chosen row, even when several have
// identical stats. A pasted code or legacy link starts a separate setup.
const SAVED_KEY='riven-calculator-saved-setups-v1';
let selectedRivenSave=null;
function rivenSaveExists(item){
  const source=JSON.stringify(item);
  return !!getSaved()?.some(saved=>JSON.stringify(saved)===source);
}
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
  selectedRivenSave=null;
  st.rank=snap.rank;st.w=snap.w;st.c=snap.c;st.sel=snap.sel;st.cleared=false;
  $('wn').value=weaponInputName(snap.weaponName);
  const found=setWeaponLookupSummary(snap.weaponName);
  st.bow=found?!!found[3]:false;
  render();if(!$('bp').hidden)renderBase();return true;
}
// Only a missing key is an empty list. Never overwrite an unreadable save.
function readSavedSetups(){
  const items=JSON.parse(localStorage.getItem(SAVED_KEY)??'[]');
  if(!Array.isArray(items))throw Error('Unreadable Riven list');
  return items;
}
function getSaved(){
  try{return readSavedSetups().filter(item=>typeof item?.name==='string'&&item.name.trim())}
  catch{return null}
}
function setStatus(msg){$('toolStatus').textContent=msg;}
function copyText(text){return window.codexCopyText(text)}
