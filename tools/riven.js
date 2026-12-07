
function codexEquipmentName(name,lang=rivenLang()){
  const labels=CODEX_EQUIPMENT_NAMES[lang];
  return labels&&Object.hasOwn(labels,name)?labels[name]:name;
}
const weaponNameKey=name=>String(name||'').trim().normalize('NFC').toLowerCase();
const weaponSearchKey=name=>weaponNameKey(name).normalize('NFD').replace(/\p{M}/gu,'');
const WM=new Map(WP.map(weapon=>[weaponNameKey(weapon[0]),weapon]));
const LEGACY_WEAPON_CATEGORIES=new Map([['Coda Bubonico',0]]);
const weaponSlotLabels={"pt":["Primária","Secundária"],"ru":["Основное","Вторичное"]};
function weaponDisplayName(name,lang=rivenLang()){
  const parts=name.match(/^(.*) \((primary|secondary|Zaw strike)\)$/);
  if(!parts)return codexEquipmentName(name,lang);
  const [,base,kind]=parts;
  const slot=kind==='Zaw strike'?kind:(weaponSlotLabels[lang]?.[kind==='primary'?0:1]
    ||rivenUi(kind==='primary'?'Primary':'Secondary'));
  return codexEquipmentName(base,lang)+' ('+slot+')';
}
function weaponInputName(name){
  return Object.hasOwn(weaponSlotLabels,rivenLang())?weaponDisplayName(name):name;
}
const weaponAliases=new Map();
for(const weapon of WP){
  for(const lang of Object.keys(weaponSlotLabels)){
    const key=weaponNameKey(weaponDisplayName(weapon[0],lang));
    if(!weaponAliases.has(key))weaponAliases.set(key,weapon);
    else if(weaponAliases.get(key)!==weapon)weaponAliases.set(key,null);
  }
}

// Personal convenience tools: saved configurations stay in this browser; share URLs
// contain only the selected calculator setup and can be opened by anyone with the link.
const SAVED_KEY='riven-calculator-saved-setups-v1';
function setupSnapshot(){return {w:st.w,weaponCategory:W[st.w],c:st.c,d:1,sel:[...st.sel],bow:!!st.bow,weaponName:getMatchedWeapon($('wn').value)?.[0]||$('wn').value||''};}
function validateSnapshot(x){
  if(!x||typeof x!=='object'||!Number.isInteger(x.w)||x.w<0||x.w>=W.length||!Number.isInteger(x.c)||x.c<0||x.c>=C.length)return null;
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
  return {w:category,weaponCategory:W[category],c:x.c,d:1,sel,bow:actualBow,weaponName:found?found[0]:''};
}
function applySnapshot(x){
  const snap=validateSnapshot(x);if(!snap)return false;
  st.w=snap.w;st.c=snap.c;st.sel=snap.sel;st.cleared=false;
  $('wn').value=weaponInputName(snap.weaponName);
  const found=setWeaponLookupSummary(snap.weaponName);
  st.bow=found?!!found[3]:false;
  render();return true;
}
function getSaved(){
  try{
    const x=JSON.parse(localStorage.getItem(SAVED_KEY)||'[]');
    return Array.isArray(x)?x.filter(item=>item&&typeof item==='object'&&typeof item.name==='string'&&item.name.trim()):[];
  }catch(e){return []}
}
function setStatus(msg){$('toolStatus').textContent=msg;}
function copyText(text){const legacyCopy=()=>{const ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.opacity='0';ta.style.pointerEvents='none';document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch(e){}ta.remove();return ok?Promise.resolve():Promise.reject(new Error('Clipboard unavailable'));};if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(text).catch(()=>legacyCopy());return legacyCopy();}
function xmlSafe(v){return String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\"/g,'&quot;').replace(/'/g,'&apos;')}
// The exported card reads the same live CSS palette as the current theme.
// Keep SVG self-contained so image copying also works in the offline PWA.
function getRivenCardPalette(){
  const styles=getComputedStyle(document.documentElement);
  const read=(key,fallback)=>{
    const value=styles.getPropertyValue(key).trim();
    // Allow standard CSS color values, not injected SVG or markup.
    return /^(?:#[\da-f]{3,8}|rgba?\([\d.,%\s]+\))$/i.test(value)?value:fallback;
  };
  return {
    bg:read('--bg','#12111c'),panel:read('--panel','#1b1a29'),panel2:read('--panel2','#242238'),
    line:read('--line','#34314d'),text:read('--text','#ece9f7'),mute:read('--mute','#9a96b8'),
    accent:read('--acc','#b39cff'),positive:read('--pos','#5fe0c0'),
    negative:read('--neg','#ff7a8a'),gold:read('--gold','#f2c75c')
  };
}
function buildRivenCardSvg(weapon,layout,entries){
  const width=900,top=176,bottom=118;
  const p=getRivenCardPalette();
  // Doubled-value rows are taller so the special range and explanation remain legible.
  let rowOffset=0;
  const rows=entries.length?entries.map(it=>{
    const special=!!it.doubleRange, y=top+rowOffset, rowHeight=special?110:76;
    rowOffset+=rowHeight+16;
    const accent=it.neg?p.negative:p.positive,label=rivenUi(it.neg?'NEGATIVE':'POSITIVE');
    const doubled=special?`<text x="60" y="${y+88}" text-anchor="start" font-size="18" font-weight="700"><tspan fill="${p.negative}">${xmlSafe(it.doubleRange)}</tspan><tspan fill="${p.negative}" font-size="14" font-weight="500"> (${xmlSafe(rivenLabel(it.doubledLabel))})</tspan></text>`:'';
    return `<g><rect x="34" y="${y}" width="832" height="${rowHeight}" rx="13" fill="${p.panel2}" stroke="${accent}" stroke-opacity=".8" stroke-width="2"/><rect x="34" y="${y}" width="6" height="${rowHeight}" rx="3" fill="${accent}"/><text x="60" y="${y+27}" fill="${accent}" font-size="15" font-weight="700" letter-spacing="2">${label}</text><text x="60" y="${y+55}" fill="${p.text}" font-size="23" font-weight="600">${xmlSafe(it.name)}</text><text x="838" y="${y+47}" fill="${accent}" font-size="21" font-weight="700" text-anchor="end">${xmlSafe(it.range)}</text>${doubled}</g>`;
  }).join(''):(rowOffset=92,`<text x="450" y="${top+38}" text-anchor="middle" fill="${p.mute}" font-size="22">${xmlSafe(rivenUi('Select stats to populate this Riven card'))}</text>`);
  const height=top+rowOffset+bottom;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${p.bg}"/><stop offset="1" stop-color="${p.panel}"/></linearGradient><linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${p.gold}"/><stop offset=".5" stop-color="${p.accent}"/><stop offset="1" stop-color="${p.gold}"/></linearGradient></defs><rect width="900" height="${height}" rx="25" fill="url(#bg)"/><rect x="10" y="10" width="880" height="${height-20}" rx="19" fill="none" stroke="url(#edge)" stroke-width="3"/><path d="M35 42 L52 25 L69 42 L52 59 Z" fill="${p.accent}"/><path d="M52 32 L62 42 L52 52 L42 42 Z" fill="${p.bg}"/><text x="88" y="45" fill="${p.accent}" font-size="16" font-weight="700" letter-spacing="4">${xmlSafe(rivenUi('RIVEN MOD'))}</text><text x="38" y="103" fill="${p.text}" font-size="34" font-weight="700">${xmlSafe(weapon)}</text><text x="40" y="137" fill="${p.mute}" font-size="17">${xmlSafe(layout)} · ${xmlSafe(rivenUi('ROLL RANGE'))}</text><line x1="35" y1="153" x2="865" y2="153" stroke="${p.line}" stroke-width="2"/>${rows}<text x="38" y="${height-52}" fill="${p.mute}" font-size="12.5" letter-spacing=".8">${xmlSafe(rivenUi('RIVEN STAT RANGE CALCULATOR - BROUGHT TO YOU BY'))} <tspan fill="${p.gold}">UNIFIED_CODEX</tspan></text><text x="38" y="${height-28}" fill="${p.mute}" font-size="11.5">${xmlSafe(rivenUi('Try it yourself at'))} ${xmlSafe(CALCULATOR_SITE_URL)}</text><text x="862" y="${height-52}" fill="${p.mute}" font-size="14" text-anchor="end">v.${xmlSafe(document.querySelector('meta[name="riven-version"]')?.content||'5.0')}</text></svg>`;
}
function svgToPngBlob(svg){return new Promise((resolve,reject)=>{const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'})),img=new Image();img.onload=()=>{try{const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;const ctx=canvas.getContext('2d');ctx.fillStyle='#171326';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0);canvas.toBlob(blob=>{URL.revokeObjectURL(url);blob?resolve(blob):reject(new Error('PNG conversion failed'))},'image/png')}catch(e){URL.revokeObjectURL(url);reject(e)}};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('SVG rendering failed'))};img.src=url})}
$('copyStatsBtn').addEventListener('click',async()=>{
  fix();const cfg=C[st.c],weapon=$('wn').value.trim()||rivenLabel(W[st.w]),layout=`${cfg.p} ${rivenLabel('Positive')}, ${cfg.n} ${rivenLabel('Negative')} · R${st.rank}`,lines=[rivenUi('Riven Stat Range Calculator'),weapon+' — '+rivenLabel(W[st.w]),`${rivenUi('Layout:')} ${layout}`],entries=[];
  st.sel.forEach((v,k)=>{const entry=buildResultEntry(v,k,cfg);if(!entry)return;lines.push(`${rivenLabel(entry.neg?'Negative':'Positive')}: ${rivenLabel(entry.name)} — ${entry.copyRangeText}`);entries.push({neg:entry.neg,name:rivenLabel(entry.name),range:entry.rangeText,doubleRange:entry.doubleRange,doubledLabel:entry.doubledLabel})});
  lines.push(`${rivenUi('Try the calculator yourself here:')} ${CALCULATOR_SITE_URL}`);
  try{if(navigator.clipboard&&window.isSecureContext&&window.ClipboardItem){const svg=buildRivenCardSvg(weapon,layout,entries),blob=await svgToPngBlob(svg);await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);setStatus(rivenUi('Riven-style stat card copied as an image.'))}else{await copyText(lines.join('\n'));setStatus(rivenUi('Image copying is not supported here; readable stat text copied instead.'))}}catch(e){try{await copyText(lines.join('\n'));setStatus(rivenUi('Could not copy the card image here; readable stat text copied instead.'))}catch(err){setStatus(rivenUi('Could not access the clipboard. You can select and copy the results manually.'))}}
});
const setupOverlay=$('setupOverlay'),setupTitle=$('setupDialogTitle'),setupMessage=$('setupDialogMessage'),setupContent=$('setupDialogContent'),setupActions=$('setupDialogActions');
let setupDialogReturnFocus=null;
function closeSetupDialog(){setupOverlay.hidden=true;setupContent.replaceChildren();setupActions.replaceChildren();if(setupDialogReturnFocus&&setupDialogReturnFocus.focus)setupDialogReturnFocus.focus();}
function showSetupDialog(title,message){setupDialogReturnFocus=document.activeElement;setupTitle.textContent=rivenUi(title);setupMessage.textContent=message?rivenUi(message):'';setupContent.replaceChildren();setupActions.replaceChildren();setupOverlay.hidden=false;}
function dialogButton(label,fn,primary=false){const b=document.createElement('button');b.type='button';b.textContent=rivenUi(label);if(primary)b.className='primary';b.addEventListener('click',fn);return b;}
function saveNamedSetup(name,replace){const list=getSaved(),snap=setupSnapshot();if(!validateSnapshot(snap)){setupMessage.textContent=rivenUi('This setup cannot be saved. Choose a listed weapon name or clear the weapon name field, and check the selected stats.');return;}snap.name=name.trim();snap.savedAt=Date.now();const idx=list.findIndex(x=>typeof x.name==='string'&&x.name.toLowerCase()===snap.name.toLowerCase());if(idx>=0){if(!replace){showSetupDialog('Replace saved setup?',`${rivenUi('A setup named')} “${snap.name}” ${rivenUi('already exists. Replace it?')}`);setupActions.append(dialogButton('Cancel',()=>openSaveDialog(snap.name)),dialogButton('Replace',()=>saveNamedSetup(snap.name,true),true));return;}list.splice(idx,1)}list.unshift(snap);try{localStorage.setItem(SAVED_KEY,JSON.stringify(list));closeSetupDialog();setStatus(rivenUi('Saved configuration:')+' '+snap.name)}catch(e){setupMessage.textContent=rivenUi('Could not save. Browser storage may be full or unavailable.');setupActions.append(dialogButton('Close',closeSetupDialog));}}
function openSaveDialog(prefill=''){showSetupDialog('Save Riven Configuration','Give this setup a name so you can find it again on this device.');const label=document.createElement('label');label.htmlFor='setupNameInput';label.textContent=rivenUi('Configuration name');const input=document.createElement('input');input.id='setupNameInput';input.type='text';input.maxLength=80;input.autocomplete='off';input.placeholder=`Torid · ${rivenLabel('Critical Chance')} / ${rivenLabel('Multishot')}`;input.value=prefill;setupContent.append(label,input);setupActions.append(dialogButton('Cancel',closeSetupDialog),dialogButton('Save Setup',()=>{const name=input.value.trim();if(!name){setupMessage.textContent=rivenUi('Enter a name for this configuration.');input.focus();return;}saveNamedSetup(name,false)},true));input.addEventListener('keydown',e=>{if(e.key==='Enter')setupActions.querySelector('.primary')?.click()});requestAnimationFrame(()=>input.focus());}
$('saveSetupBtn').addEventListener('click',()=>openSaveDialog());
$('loadSetupBtn').addEventListener('click',()=>{
  const list=getSaved();showSetupDialog('Load Saved Configuration',list.length?'Choose a saved setup to restore.':'No saved configurations in this browser yet.');
  if(list.length){const wrap=document.createElement('div');wrap.className='saved-list';list.forEach((item,index)=>{const row=document.createElement('div');row.className='saved-item';const load=dialogButton('',()=>{if(applySnapshot(item)){closeSetupDialog();setStatus(rivenUi('Loaded configuration:')+' '+item.name)}else{setupMessage.textContent=rivenUi('That saved configuration could not be loaded.')}},false);load.className='saved-load';const name=document.createElement('span');name.textContent=item.name||`${rivenUi('Saved setup')} ${index+1}`;const meta=document.createElement('small');meta.textContent=item.weaponName||rivenLabel(W[item.w]||'Riven setup');name.appendChild(meta);load.appendChild(name);const del=dialogButton('Delete',()=>{showSetupDialog('Delete saved configuration?',`${rivenUi('Delete')} “${item.name||rivenUi('this setup')}” ${rivenUi('from this browser?')}`);setupActions.append(dialogButton('Cancel',()=>{$('loadSetupBtn').click()}),dialogButton('Delete',()=>{const current=getSaved();const target=current.findIndex(x=>x.savedAt===item.savedAt&&x.name===item.name);if(target<0){setupMessage.textContent=rivenUi('That saved configuration could not be found. Refresh the list and try again.');$('loadSetupBtn').click();return;}current.splice(target,1);try{localStorage.setItem(SAVED_KEY,JSON.stringify(current));$('loadSetupBtn').click();setStatus(rivenUi('Saved configuration deleted.'))}catch(e){setupMessage.textContent=rivenUi('Could not delete the configuration because browser storage is unavailable.');setupActions.replaceChildren(dialogButton('Close',closeSetupDialog));}},true));},false);del.className='saved-delete';row.append(load,del);wrap.appendChild(row)});setupContent.appendChild(wrap)}
  setupActions.append(dialogButton('Close',closeSetupDialog));
});
setupOverlay.addEventListener('click',e=>{if(e.target===setupOverlay)closeSetupDialog()});
document.addEventListener('keydown',e=>{if(setupOverlay.hidden)return;if(e.key==='Escape'){e.preventDefault();closeSetupDialog();return;}if(e.key==='Tab'){const focusable=[...setupOverlay.querySelectorAll('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(el=>!el.hidden&&el.getClientRects().length);if(!focusable.length){e.preventDefault();return;}const first=focusable[0],last=focusable[focusable.length-1];if(e.shiftKey&&(document.activeElement===first||!setupOverlay.contains(document.activeElement))){e.preventDefault();last.focus();}else if(!e.shiftKey&&(document.activeElement===last||!setupOverlay.contains(document.activeElement))){e.preventDefault();first.focus();}}});
// RV1 is a versioned, portable binary format. The names and category/layout ids
// below are a FROZEN v1 dictionary: do not reorder them in later app releases.
// Store the actual weapon name as UTF-8, rather than an index into WP, so
// adding/reordering weapons never changes what an existing Riven Code means.
const RIVEN_CODE_STATS_V1 = 'Additional Combo Count Chance|Chance to Gain Combo Count|Ammo Maximum|Damage vs Corpus|Damage vs Grineer|Damage vs Infested|Cold Damage|Combo Duration|Critical Chance|Critical Chance for Slide Attack|Critical Damage|Damage / Melee Damage|Electricity Damage|Heat Damage|Finisher Damage|Fire Rate / Attack Speed|Projectile Speed|Initial Combo|Impact Damage|Magazine Capacity|Heavy Attack Efficiency|Multishot|Toxin Damage|Punch Through|Puncture Damage|Reload Speed|Range|Slash Damage|Status Chance|Status Duration|Weapon Recoil|Zoom|Ammo Efficiency|Blast Damage|Corrosive Damage|Damage vs Orokin|Damage vs Scaldra|Damage vs Techrot|Gas Damage|Heavy Attack Wind Up Speed|Magnetic Damage|Melee Damage On Heavy Attack|Parry Angle|Radiation Damage|Reload While Holstered|Slam Attack Damage|Status Damage|Viral Damage|Weakpoint Damage|Weakpoint Critical Chance'.split('|');
const RIVEN_CODE_CATEGORIES_V1=['Rifle','Shotgun','Pistol','Archgun','Melee / Zaw'];
const RIVEN_CODE_LAYOUTS_V1=['2/0','2/1','3/0','3/1'];
function rivenCrc16(bytes){
  let crc=0xffff;
  for(const value of bytes){
    crc^=value<<8;
    for(let i=0;i<8;i++)crc=(crc&0x8000)?((crc<<1)^0x1021)&0xffff:(crc<<1)&0xffff;
  }
  return crc;
}
function encodeRivenCode(snapshot){
  const snap=validateSnapshot(snapshot);
  if(!snap)throw new Error('Cannot create code: this setup contains invalid selections.');
  const w=RIVEN_CODE_CATEGORIES_V1.indexOf(W[snap.w]);
  const c=RIVEN_CODE_LAYOUTS_V1.indexOf(C[snap.c].id);
  if(w<0||c<0)throw new Error('This weapon category or Riven layout is not supported by RV1.');
  const nameBytes=new TextEncoder().encode(snap.weaponName);
  const bytes=[w|(c<<3)|(nameBytes.length?32:0)];
  let bits=0,buffer=0;
  for(const statIndex of snap.sel){
    const v=statIndex===-1?63:RIVEN_CODE_STATS_V1.indexOf(S[statIndex]?.[0]);
    if(v<0||(statIndex!==-1&&v>=63))throw new Error('This stat needs a newer Riven Code format.');
    buffer=(buffer<<6)|v;
    bits+=6;
    if(bits>=8){bits-=8;bytes.push((buffer>>bits)&255);buffer&=(1<<bits)-1;}
  }
  if(bits)bytes.push((buffer<<(8-bits))&255);
  bytes.push(...nameBytes);
  const crc=rivenCrc16(bytes);
  bytes.push(crc>>8,crc&255);
  return 'RV1-'+btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function decodeRivenCode(raw){
  const code=String(raw||'').trim();
  if(!/^RV1-/i.test(code))throw new Error('This Riven Code uses an unsupported format. Update your calculator to import it.');
  const payload=code.slice(4);
  if(payload.length>1000||!/^[A-Za-z0-9_-]+$/.test(payload))throw new Error('This Riven Code contains invalid characters.');
  let bytes;
  try{
    const binary=atob(payload.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(payload.length/4)*4,'='));
    bytes=Uint8Array.from(binary,ch=>ch.charCodeAt(0));
  }catch(e){throw new Error('This Riven Code could not be decoded.');}
  if(bytes.length<5)throw new Error('This Riven Code is too short.');
  const got=(bytes[bytes.length-2]<<8)|bytes[bytes.length-1];
  if(rivenCrc16(bytes.subarray(0,-2))!==got)throw new Error('This Riven Code appears incomplete or mistyped (checksum mismatch).');
  const header=bytes[0];
  if(header&0xc0)throw new Error('This Riven Code requires a newer calculator version.');
  const cat=RIVEN_CODE_CATEGORIES_V1[header&7];
  const cfgId=RIVEN_CODE_LAYOUTS_V1[(header>>3)&3];
  const hasName=!!(header&32);
  const w=W.indexOf(cat),c=C.findIndex(entry=>entry.id===cfgId);
  if(w<0||c<0)throw new Error('This Riven Code uses an unsupported weapon type or layout.');
  const need=C[c].p+C[c].n,statBytes=Math.ceil(need*6/8);
  const nameStart=1+statBytes,end=bytes.length-2;
  if(end<nameStart||(!hasName&&end!==nameStart)||(hasName&&end===nameStart))throw new Error('This Riven Code has an invalid data length.');
  const spareBits=(statBytes*8)-(need*6);
  if(spareBits&&(bytes[nameStart-1]&((1<<spareBits)-1)))throw new Error('This Riven Code contains invalid stat padding.');
  const sel=[];
  for(let k=0;k<need;k++){
    const bit=k*6,offset=1+(bit>>3),shift=bit&7;
    const slot=(((bytes[offset]<<8)|(bytes[offset+1]||0))>>(10-shift))&63;
    if(slot===63){sel.push(-1);continue;}
    const statName=RIVEN_CODE_STATS_V1[slot];
    const statIndex=statName===undefined?-1:S.findIndex(row=>row[0]===statName);
    if(statIndex<0)throw new Error('This Riven Code uses a stat missing from this calculator version.');
    sel.push(statIndex);
  }
  let weaponName='';
  if(hasName){
    try{weaponName=new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(nameStart,end));}
    catch(e){throw new Error('This Riven Code contains an invalid weapon name.');}
  }
  const snap={w,weaponCategory:cat,c,d:1,sel,weaponName};
  if(!validateSnapshot(snap))throw new Error('This Riven Code describes an invalid or incompatible setup.');
  return snap;
}
// Legacy links from v3.2+ still import, even though new sharing uses only Riven Codes.
function decodeSetupPayload(encoded){
  let payload=decodeURIComponent(encoded).replace(/-/g,'+').replace(/_/g,'/');
  payload=payload.padEnd(Math.ceil(payload.length/4)*4,'=');
  const binary=atob(payload),bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
function extractSetupPayload(raw){
  const value=String(raw||'').trim();
  if(!value)throw new Error('Paste a shared build URL first.');
  if(value.length>12000)throw new Error('That shared setup URL is too long to be valid.');
  let candidate=value;
  try{
    if(/^https?:\/\//i.test(value))candidate=new URL(value).hash;
    else if(value.includes('#'))candidate=value.slice(value.indexOf('#'));
  }catch(e){throw new Error('That does not look like a valid URL.');}
  const match=candidate.match(/(?:^|[#&?])setup=([^&#]+)/i)||candidate.match(/^setup=([^&#]+)/i);
  if(!match)throw new Error('No shared Riven setup was found in that URL.');
  return match[1];
}
function decodeSharedSetupUrl(raw){
  let snapshot;
  try{snapshot=decodeSetupPayload(extractSetupPayload(raw));}
  catch(e){if(e instanceof Error&&/Paste a shared|does not look|No shared|too long/.test(e.message))throw e;throw new Error('This shared setup link is invalid or corrupted.');}
  if(!validateSnapshot(snapshot))throw new Error('This shared setup contains invalid or incompatible selections.');
  return snapshot;
}
function decodeSharedRivenInput(raw){
  const value=String(raw||'').trim();
  if(!value)throw new Error('Paste a Riven Code or older Share Setup URL first.');
  if(/^RV\d+-/i.test(value))return decodeRivenCode(value);
  return decodeSharedSetupUrl(value);
}
$('importRivenUrlBtn').addEventListener('click',()=>{
  showSetupDialog('Import Riven Code','Paste a compact Riven Code, like RV1-…, to load every stat and weapon choice. This works completely offline. Older Share Setup URLs also work. Importing replaces your current selections.');
  const field=document.createElement('textarea');field.rows=3;field.placeholder='RV1-…';field.setAttribute('aria-label',rivenUi('Riven Code or older shared URL'));
  Object.assign(field.style,{width:'100%',minHeight:'85px',resize:'vertical',background:'var(--panel2)',color:'var(--text)',border:'1px solid var(--line)',borderRadius:'9px',padding:'10px 12px',font:'inherit',overflowWrap:'anywhere'});
  setupContent.appendChild(field);
  setupActions.append(dialogButton('Cancel',closeSetupDialog),dialogButton('Import Riven',()=>{
    let snapshot;try{snapshot=decodeSharedRivenInput(field.value);}catch(err){setupMessage.textContent=window.rivenLocalizeCodeError?.(err.message)||err.message;field.focus();return;}
    if(!applySnapshot(snapshot)){setupMessage.textContent=rivenUi('This setup is not compatible with the current calculator.');return;}
    closeSetupDialog();setStatus(rivenUi('Riven configuration imported successfully.'));
  },true));
  requestAnimationFrame(()=>field.focus());
});
$('shareSetupBtn').addEventListener('click',()=>{
  let code;
  try{code=encodeRivenCode(setupSnapshot());}
  catch(e){setStatus(window.rivenLocalizeCodeError?.(e.message)||e.message);return;}
  copyText(code).then(()=>setStatus(rivenUi('Riven Code copied! Share it with anyone to restore this setup, even offline.'))).catch(()=>{
    showSetupDialog('Copy Riven Code','Copy this compact, self-contained code. It works in both online and offline calculators without any server.');
    const field=document.createElement('input');field.type='text';field.readOnly=true;field.value=code;field.setAttribute('aria-label',rivenUi('Copy Riven Code'));
    setupContent.appendChild(field);
    setupActions.append(dialogButton('Close',closeSetupDialog),dialogButton('Select Code',()=>{field.focus();field.select()},true));
    field.addEventListener('click',()=>field.select());field.focus();field.select();setStatus(rivenUi('Riven Code ready to copy.'));
  });
});
// Restore shared setup URLs both on initial page load and when the URL hash changes.
// This handles recipients who paste a build URL into an already-open calculator tab,
// where the browser may change the fragment without performing a full page reload.
function restoreSharedSetupFromURL(){
  try{
    if(!/(?:^|[#&])setup=/.test(location.hash))return false;
    const shared=decodeSharedSetupUrl(location.hash);
    const restored=applySnapshot(shared);
    if(restored)setStatus(rivenUi('Shared Riven configuration loaded from URL.'));
    return restored;
  }catch(e){setStatus(window.rivenLocalizeCodeError?.(e instanceof Error?e.message:'The shared setup could not be loaded.')||rivenUi('The shared setup could not be loaded.'));return false;}
}
restoreSharedSetupFromURL();
window.addEventListener('hashchange',restoreSharedSetupFromURL);
function updateWeapon(){
  const found=getMatchedWeapon($('wn').value);
  if(found)st.w=found[1];
  st.bow=!!found?.[3];
  render();
}
function initWeaponPicker(){
  const input=$('wn'),picker=$('rivenWeaponPicker'),toggle=$('rivenWeaponToggle'),list=$('rivenWeaponOptions');
  const weapons=[...WP].sort((a,b)=>a[0].localeCompare(b[0],'en'));
  let matches=[],active=-1;
  function sizeMenu(){
    if(list.hidden)return;
    const viewport=window.visualViewport;
    const screenBottom=viewport?viewport.offsetTop+viewport.height:window.innerHeight;
    const space=screenBottom-list.getBoundingClientRect().top-8;
    list.style.setProperty('--weapon-menu-height',Math.max(80,Math.floor(space))+'px');
  }
  function close(){
    list.hidden=true;
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
    toggle.setAttribute('aria-expanded','false');
    active=-1;
  }
  function mark(index){
    if(!matches.length)return;
    if(active>=0)list.children[active].classList.remove('act');
    active=(index+matches.length)%matches.length;
    const item=list.children[active];
    item.classList.add('act');
    input.setAttribute('aria-activedescendant',item.id);
    const top=item.offsetTop,bottom=top+item.offsetHeight;
    if(top<list.scrollTop)list.scrollTop=top;
    else if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=bottom-list.clientHeight;
  }
  function show(query=''){
    const terms=weaponSearchKey(query).split(/\s+/).filter(Boolean);
    const selected=getMatchedWeapon(input.value);
    matches=weapons.filter(([name])=>{
      const text=weaponSearchKey(name+' '+weaponDisplayName(name));
      return terms.every(term=>text.includes(term));
    });
    list.replaceChildren();
    for(const [index,weapon] of matches.entries()){
      const option=document.createElement('li');
      option.id='rivenWeaponOption'+index;
      option.dataset.index=index;
      option.setAttribute('role','option');
      option.setAttribute('aria-selected',String(weapon===selected));
      if(weapon===selected)option.classList.add('cur');
      const name=document.createElement('span'),category=document.createElement('span');
      name.textContent=weaponDisplayName(weapon[0]);
      category.className='weapon-category';
      category.textContent=rivenLabel(W[weapon[1]]);
      option.append(name,category);
      list.append(option);
    }
    if(!matches.length){
      const empty=document.createElement('li');
      empty.className='weapon-empty';
      empty.textContent=rivenUi('No matching weapons');
      list.append(empty);
    }
    active=-1;
    input.removeAttribute('aria-activedescendant');
    list.hidden=false;
    list.scrollTop=0;
    input.setAttribute('aria-expanded','true');
    toggle.setAttribute('aria-expanded','true');
    sizeMenu();
    if(selected&&matches.includes(selected))mark(matches.indexOf(selected));
  }
  function pick(index){
    if(!matches[index])return;
    input.value=weaponInputName(matches[index][0]);
    close();
    updateWeapon();
  }
  function keydown(event){
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){
      event.preventDefault();
      if(list.hidden)show();
      const step=event.key==='ArrowDown'?1:-1;
      mark(active<0&&step<0?matches.length-1:active+step);
    }else if(event.key==='Enter'&&!list.hidden&&(event.target===input||active>=0)){
      event.preventDefault();
      pick(active<0?0:active);
    }else if(event.key==='Escape'&&!list.hidden){
      event.preventDefault();
      close();
    }else if(event.key==='Tab')close();
  }
  input.addEventListener('focus',()=>{show();input.select()});
  input.addEventListener('click',()=>{if(list.hidden)show()});
  input.addEventListener('input',()=>{updateWeapon();show(input.value)});
  input.addEventListener('keydown',keydown);
  toggle.addEventListener('keydown',keydown);
  toggle.addEventListener('click',()=>{if(list.hidden)show();else close()});
  list.addEventListener('mousedown',event=>event.preventDefault());
  list.addEventListener('click',event=>{
    const option=event.target.closest('[data-index]');
    if(option)pick(Number(option.dataset.index));
  });
  picker.addEventListener('focusout',event=>{
    if(!picker.contains(event.relatedTarget))close();
  });
  document.addEventListener('pointerdown',event=>{
    if(!picker.contains(event.target))close();
  });
  document.addEventListener('calculator-view-change',close);
  document.addEventListener('codex-language-changed',()=>{
    const weapon=getMatchedWeapon(input.value);
    if(weapon)input.value=weaponInputName(weapon[0]);
    close();
  });
  window.addEventListener('resize',sizeMenu);
  window.visualViewport?.addEventListener('resize',sizeMenu);
}
initWeaponPicker();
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
      rs.map((r,j)=>{
        const a=idx(r[1]),b=idx(r[2]),rdy=have.has(a)&&have.has(b);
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

/* Offline mobile app support (the calculator itself remains fully client-side). */
(function initOfflineApp(){
  const button=$('installOfflineBtn');
  const installContainer=$('mobileOfflineInstall');
  const guide=$('offlineInstallOverlay');
  const guideClose=$('offlineInstallClose');
  const guideSteps=$('offlineInstallSteps');
  const updateNotice=$('pwaUpdateNotice');
  let deferredInstallPrompt=null;
  let installedInThisSession=false;
  let serviceWorkerRegistration=null;
  let refreshingForUpdate=false;
  let requestedUpdate=false;
  let lastUpdateCheck=0;
  const modeQuery=window.matchMedia('(display-mode: standalone)');
  const isRunningInstalled=()=>modeQuery.matches||
    window.matchMedia('(display-mode: fullscreen)').matches||
    window.navigator.standalone===true;
  function refreshInstallButton(){
    const onMobile=window.matchMedia('(max-width:620px)').matches;
    installContainer.hidden=!onMobile||isRunningInstalled()||installedInThisSession;
  }
  refreshInstallButton();
  if(modeQuery.addEventListener)modeQuery.addEventListener('change',refreshInstallButton);
  window.addEventListener('resize',refreshInstallButton);
  window.addEventListener('beforeinstallprompt',event=>{
    if(isRunningInstalled())return;
    event.preventDefault();
    deferredInstallPrompt=event;
    refreshInstallButton();
  });
  window.addEventListener('appinstalled',()=>{
    installedInThisSession=true;
    deferredInstallPrompt=null;
    guide.hidden=true;
    refreshInstallButton();
  });
  function openGuide(){
    const ua=navigator.userAgent||'';
    const isiOS=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    const isAndroid=/Android/.test(ua);
    const steps=isiOS
      ? ['Open Codex Calcs in a browser that supports Add to Home Screen (Safari is a reliable choice).',
         'Tap Share, then choose Add to Home Screen.',
         'Enable Open as Web App if the option appears, then tap Add.',
         'Launch Codex Calcs from your Home Screen.']
      : isAndroid
      ? ['Open Codex Calcs in Chrome or another browser that supports installing web apps.',
         'Open the browser menu (⋮) and select Install app or Add to Home screen.',
         'Confirm installation, then launch the calculator from your Home Screen.']
      : ['Open this page in a browser that supports installing websites as apps.',
         'Use the browser menu to choose Install app or Add to Home Screen.'];
    guideSteps.replaceChildren(...steps.map(step=>{const li=document.createElement('li');li.textContent=window.rivenLongTranslate?.(step)||step;return li;}));
    guide.hidden=false;
    guideClose.focus();
  }
  function closeGuide(){guide.hidden=true;button.focus();}
  guideClose.addEventListener('click',closeGuide);
  guide.addEventListener('click',e=>{if(e.target===guide)closeGuide();});
  guide.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();closeGuide();}
    if(e.key==='Tab'){
      // Only one interactive control in the guide: keep focus within the dialog.
      e.preventDefault();guideClose.focus();
    }
  });
  button.addEventListener('click',async()=>{
    if(isRunningInstalled()){refreshInstallButton();return;}
    const prompt=deferredInstallPrompt;
    if(!prompt){openGuide();return;}
    deferredInstallPrompt=null;
    try{
      await prompt.prompt();
      const result=await prompt.userChoice;
      if(result&&result.outcome==='accepted'){
        installedInThisSession=true;
        refreshInstallButton();
      }
    }catch(e){openGuide();}
  });

  // Only notify when the waiting worker belongs to a genuinely newer release.
  // The old implementation prompted on ANY waiting worker, including stale ones.
  const currentVersion=document.querySelector('meta[name="riven-version"]')?.content||'0';
  const versionNumbers=value=>String(value||'').replace(/^v\.?/i,'').split('.').map(part=>Number(part)||0);
  function compareVersions(a,b){
    const aa=versionNumbers(a),bb=versionNumbers(b);
    for(let i=0;i<Math.max(aa.length,bb.length);i++){
      if((aa[i]||0)!==(bb[i]||0))return (aa[i]||0)>(bb[i]||0)?1:-1;
    }
    return 0;
  }
  let updateCheckGeneration=0;
  let newestPublishedVersion=null;
  function hideUpdateNotice(){updateNotice.hidden=true;}
  async function getPublishedVersion(){
    // Cache-busting avoids both the service worker's shell-asset cache and HTTP cache.
    const url=new URL('./version.js',location.href);
    url.searchParams.set('_release_check',String(Date.now()));
    const response=await fetch(url.href,{cache:'no-store',redirect:'follow'});
    if(!response.ok)throw Error('Release check unavailable');
    const html=await response.text();
    return /CODEX_VERSION\s*=\s*"([0-9.]+)"/.exec(html)?.[1]||null;
  }
  function workerVersion(worker){
    return new Promise(resolve=>{
      if(!worker){resolve(null);return;}
      const channel=new MessageChannel();
      const timeout=setTimeout(()=>{channel.port1.close();resolve(null);},1200);
      channel.port1.onmessage=e=>{
        clearTimeout(timeout);channel.port1.close();
        resolve(e.data?.type==='RIVEN_SW_VERSION'?e.data.version:null);
      };
      try{worker.postMessage({type:'GET_VERSION'},[channel.port2]);}
      catch(_){clearTimeout(timeout);resolve(null);}
    });
  }
  async function showUpdateReady(){
    const generation=++updateCheckGeneration;
    const waiting=serviceWorkerRegistration?.waiting;
    if(!waiting||!navigator.serviceWorker.controller){hideUpdateNotice();return;}
    const workerRelease=await workerVersion(waiting);
    if(generation!==updateCheckGeneration||waiting!==serviceWorkerRegistration?.waiting)return;
    // Never show a prompt unless we can verify a version newer than the page.
    // On older workers without GET_VERSION, use a fresh published-page check.
    let candidate=workerRelease;
    if(!candidate){
      try{candidate=await getPublishedVersion();}catch(_){hideUpdateNotice();return;}
    }
    if(generation!==updateCheckGeneration||waiting!==serviceWorkerRegistration?.waiting)return;
    updateNotice.hidden=!(candidate&&compareVersions(candidate,currentVersion)>0);
  }
  function watchNewWorker(worker){
    if(!worker)return;
    worker.addEventListener('statechange',()=>{
      if(worker.state==='installed'||worker.state==='activated')void showUpdateReady();
    });
  }
  function watchRegistration(reg){
    serviceWorkerRegistration=reg;
    void showUpdateReady();
    watchNewWorker(reg.installing);
    reg.addEventListener('updatefound',()=>watchNewWorker(reg.installing));
  }
  async function checkForUpdates(force=false){
    if(!serviceWorkerRegistration||!navigator.onLine)return;
    const now=Date.now();
    if(!force&&now-lastUpdateCheck<60000)return;
    lastUpdateCheck=now;
    // Check the current published HTML, not simply whether the browser happens
    // to have a waiting worker. A version match dismisses stale prompts.
    try{
      newestPublishedVersion=await getPublishedVersion();
      if(newestPublishedVersion&&compareVersions(newestPublishedVersion,currentVersion)<=0){
        hideUpdateNotice();
      }
    }catch(_){/* Offline or blocked: do not manufacture an update alert. */}
    try{await serviceWorkerRegistration.update();await showUpdateReady();}
    catch(_){/* Try again on reconnect/focus. */}
  }
  updateNotice.querySelector('#pwaUpdateNow').addEventListener('click',async()=>{
    const waiting=serviceWorkerRegistration?.waiting;
    if(!waiting){hideUpdateNotice();return;}
    const workerRelease=await workerVersion(waiting);
    if(workerRelease&&compareVersions(workerRelease,currentVersion)<=0){hideUpdateNotice();return;}
    requestedUpdate=true;
    hideUpdateNotice();
    waiting.postMessage({type:'SKIP_WAITING'});
  });
  updateNotice.querySelector('#pwaUpdateLater').addEventListener('click',hideUpdateNotice);
  if('serviceWorker' in navigator&&window.isSecureContext){
    navigator.serviceWorker.addEventListener('controllerchange',()=>{
      hideUpdateNotice();
      if(requestedUpdate&&!refreshingForUpdate){
        refreshingForUpdate=true;
        window.location.reload();
      }else{void showUpdateReady();}
    });
    navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
      .then(reg=>{watchRegistration(reg);void checkForUpdates(true);})
      .catch(()=>{/* Browser settings may block offline use; online calculator still works. */});
    window.addEventListener('online',()=>void checkForUpdates(true));
    window.addEventListener('focus',()=>void checkForUpdates());
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)void checkForUpdates();});
    setInterval(()=>{if(!document.hidden)void checkForUpdates();},30*60*1000);
  }
})();
