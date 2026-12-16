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
  // Keep RV1 (R8) and RV2 (R0) byte-for-byte. RV3 adds a rank byte before the packed stats.
  const version=snap.rank===8?1:snap.rank===0?2:3;
  const bytes=[w|(c<<3)|(nameBytes.length?32:0)|((version-1)<<6)];
  if(version===3)bytes.push(snap.rank);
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
  return 'RV'+version+'-'+btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function decodeRivenCode(raw){
  const code=String(raw||'').trim();
  if(!/^RV[123]-/i.test(code))throw new Error('This Riven Code uses an unsupported format. Update your calculator to import it.');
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
  const header=bytes[0],version=Number(code[2]);
  if((header>>6)!==version-1)throw new Error('This Riven Code requires a newer calculator version.');
  const rank=version===3?bytes[1]:version===2?0:8;
  if(version===3&&(rank<1||rank>7))throw new Error('This Riven Code describes an invalid or incompatible setup.');
  const cat=RIVEN_CODE_CATEGORIES_V1[header&7];
  const cfgId=RIVEN_CODE_LAYOUTS_V1[(header>>3)&3];
  const hasName=!!(header&32);
  const w=W.indexOf(cat),c=C.findIndex(entry=>entry.id===cfgId);
  if(w<0||c<0)throw new Error('This Riven Code uses an unsupported weapon type or layout.');
  const need=C[c].p+C[c].n,statBytes=Math.ceil(need*6/8);
  const statStart=version===3?2:1,nameStart=statStart+statBytes,end=bytes.length-2;
  if(end<nameStart||(!hasName&&end!==nameStart)||(hasName&&end===nameStart))throw new Error('This Riven Code has an invalid data length.');
  const spareBits=(statBytes*8)-(need*6);
  if(spareBits&&(bytes[nameStart-1]&((1<<spareBits)-1)))throw new Error('This Riven Code contains invalid stat padding.');
  const sel=[];
  for(let k=0;k<need;k++){
    const bit=k*6,offset=statStart+(bit>>3),shift=bit&7;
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
  const snap={rank,w,weaponCategory:cat,c,d:1,sel,weaponName};
  if(!validateSnapshot(snap))throw new Error('This Riven Code describes an invalid or incompatible setup.');
  return snap;
}
// Keep imports from before the friend inbox, including v3.2+ setup links.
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
  const encoded=extractSetupPayload(raw);
  if(/^RV\d+-/i.test(encoded))return decodeRivenCode(encoded);
  try{snapshot=decodeSetupPayload(encoded);}
  catch{throw new Error('This shared setup link is invalid or corrupted.');}
  if(!validateSnapshot(snapshot))throw new Error('This shared setup contains invalid or incompatible selections.');
  return snapshot;
}
function decodeSharedRivenInput(raw){
  const value=String(raw||'').trim();
  if(!value)throw new Error('Paste a Riven Code or older Share Setup URL first.');
  if(/^RV\d+-/i.test(value))return decodeRivenCode(value);
  return decodeSharedSetupUrl(value);
}
// The sender and message ID come from the inbox, never from the Riven payload.
function receivedRiven(payload,from,id,title){
  if(typeof payload!=='string'||!/^RV[123]-[A-Za-z0-9_-]{7,1000}$/.test(payload)||
     typeof from!=='string'||!/^[A-Za-z0-9_]{3,20}$/.test(from)||
     typeof id!=='string'||!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id))throw Error('Invalid Riven message');
  if(title!==undefined&&(typeof title!=='string'||!title||title!==title.trim()||title.length>80||
    /[\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]|<(?!\s|\d|$)/.test(title)))throw Error('Invalid Riven title');
  const snap=validateSnapshot(decodeRivenCode(payload));
  if(!snap)throw Error('Invalid Riven message');
  return {...snap,shareId:id,sharedBy:from,...(title?{name:title,namedShare:true}:{})};
}
function receivedRivenName(snap,list){
  const base=snap.name||(snap.sharedBy+' · '+(snap.weaponName||rivenLabel(W[snap.w]))+' · R'+snap.rank).slice(0,68);
  const used=new Set(list.map(item=>String(item?.name||'').trim().toLowerCase()));
  let name=base;
  for(let i=2;used.has(name.toLowerCase());i++){
    const suffix=' ('+i+')';
    name=base.slice(0,80-suffix.length).replace(/[\ud800-\udbff]$/,'').trimEnd()+suffix;
  }
  return name;
}
$('importRivenUrlBtn').addEventListener('click',()=>{
  showSetupDialog('Import Riven Code','Paste a compact Riven Code, like RV1-…, to load every stat and weapon choice. This works completely offline. Older Share Setup URLs also work. Importing replaces your current selections.');
  const field=document.createElement('textarea');field.rows=3;field.placeholder='RV1-… / RV2-… / RV3-…';field.setAttribute('aria-label',rivenUi('Riven Code or older shared URL'));
  Object.assign(field.style,{width:'100%',minHeight:'85px',resize:'vertical',background:'var(--panel2)',color:'var(--text)',border:'1px solid var(--line)',borderRadius:'9px',padding:'10px 12px',font:'inherit',overflowWrap:'anywhere'});
  setupContent.appendChild(field);
  setupActions.append(dialogButton('Cancel',closeSetupDialog),dialogButton('Import Riven',()=>{
    let snapshot;try{snapshot=decodeSharedRivenInput(field.value);}catch(err){setupMessage.textContent=window.rivenLocalizeCodeError?.(err.message)||err.message;field.focus();return;}
    if(!applySnapshot(snapshot)){setupMessage.textContent=rivenUi('This setup is not compatible with the current calculator.');return;}
    closeSetupDialog();setStatus(rivenUi('Riven configuration imported successfully.'));
  },true));
});
function refreshRivenSend(){
  const button=$('shareSetupBtn');
  button.hidden=typeof window.codexSendShare!=='function';
  if(!button.hidden)button.textContent=window.codexShareText('send');
}
refreshRivenSend();
document.addEventListener('codex-language-changed',refreshRivenSend);
function sendRivenSetup(row){
  if(typeof window.codexSendShare!=='function')return;
  const warn=message=>{if(row)setupMessage.textContent=message;else setStatus(message)};
  if(row&&!rivenSaveExists(row)){
    openLoadDialog();
    warn(rivenUi('That saved configuration could not be found. Refresh the list and try again.'));
    return;
  }
  let code,source=row;
  try{
    code=encodeRivenCode(row||setupSnapshot());
    if(!row&&selectedRivenSave&&rivenSaveExists(selectedRivenSave)&&encodeRivenCode(selectedRivenSave)===code)source=selectedRivenSave;
  }catch(e){warn(window.rivenLocalizeCodeError?.(e.message)||e.message);return}
  // The generated label for an untitled delivery contains the previous sender.
  // Never forward it as a custom title to a different friend.
  const title=source&&(!source.shareId||source.namedShare)?source.name.trim():undefined;
  if(window.codexSendShare('riven',code,title)===false){
    warn(rivenUi('This setup is not compatible with the current calculator.'));
    return;
  }
  if(row)closeSetupDialog();
}
$('shareSetupBtn').addEventListener('click',()=>sendRivenSetup());
window.codexShareTypes.riven=async(payload,from,id,title)=>{
  const snap=receivedRiven(payload,from,id,title),cfg=C[snap.c];
  const sender=rivenUi('Riven from {name}').replace('{name}',from);
  showSetupDialog(sender,'Accept to save a new setup. Your current selections will stay the same.');
  const preview=document.createElement('section'),heading=document.createElement('b');
  preview.id='rivenSharePreview';
  if(title){
    setupTitle.dataset.localized='';
    setupTitle.dir='auto';setupTitle.textContent=title;setupTitle.title=sender;
    const byline=document.createElement('small');
    byline.className='riven-sender';byline.textContent=sender;
    preview.append(byline);
  }
  heading.textContent=[snap.weaponName&&weaponDisplayName(snap.weaponName),rivenLabel(W[snap.w]),'R'+snap.rank].filter(Boolean).join(' · ');
  preview.append(heading);
  snap.sel.forEach((stat,k)=>{
    const result=buildResultEntry(stat,k,cfg,snap);
    const row=document.createElement('div'),label=document.createElement('strong');
    row.classList.toggle('negative',k>=cfg.p);
    label.textContent=rivenLabel(k>=cfg.p?'Negative':'Positive')+' · '+(result?rivenLabel(result.name):'—');
    row.append(label);
    if(result){
      const range=document.createElement('bdi');
      range.dir='ltr';range.textContent=result.copyRangeText;
      row.append(range);
    }
    preview.append(row);
  });
  setupContent.append(preview);
  function acknowledge(name){
    closeSetupDialog();
    setStatus(rivenUi('Saved configuration:')+' '+name);
    void window.codexShareAccepted(id);
  }
  const accept=dialogButton(window.codexShareText('accept'),()=>{
    let savedName;
    editSavedSetups(list=>{
      // A retry after a failed acknowledgement must never append a second copy.
      const previous=list.find(item=>item?.shareId===id);
      if(previous){acknowledge(previous.name);return false}
      savedName=receivedRivenName(snap,list);
      list.push({...snap,name:savedName,savedAt:Date.now()});
      return true;
    },()=>acknowledge(savedName),'Could not save. Browser storage may be full or unavailable.');
  },true);
  accept.id='acceptRiven';
  setupActions.append(dialogButton(window.codexShareText('close'),closeSetupDialog),accept);
};
