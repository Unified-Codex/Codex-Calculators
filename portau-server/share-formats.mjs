// Restrict inbox transfers to tool data. The recipient's tool still checks its
// current catalog and presents a preview before applying any change.
const exact=(entry,keys)=>entry&&typeof entry==='object'&&!Array.isArray(entry)&&
  Object.keys(entry).length===keys.length&&keys.every(k=>Object.hasOwn(entry,k));
const unique=(items,max,valid)=>Array.isArray(items)&&items.length<=max&&
  new Set(items).size===items.length&&items.every(valid);
const text=value=>typeof value==='string'&&!/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(value);
const equipment=id=>text(id)&&/^(warframe|primary|secondary|melee|companion|archgun)\|[^|<>]{1,95}$/.test(id)&&
  !!id.split('|')[1].trim();
const modifiers=new Set(['empty-frame','no-rivens','no-exilus','no-shards','no-combined','no-arcanes',
  'no-companion','no-prime-mods','no-galvanized','no-augments','no-aura','no-multishot','no-incarnon',
  'no-corrupted','no-ability']);
function loadout(data){
  return exact(data,['version','excluded','genesis','modifiers','only','companion','archgun'])&&
    data.version===2&&typeof data.companion==='boolean'&&typeof data.archgun==='boolean'&&
    ['none','primary','secondary','melee'].includes(data.only)&&
    unique(data.modifiers,modifiers.size,id=>modifiers.has(id))&&
    unique(data.excluded,5000,equipment)&&unique(data.genesis,5000,equipment);
}
function decode(s){
  const binary=atob(s.replace(/-/g,'+').replace(/_/g,'/'));
  if(btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')!==s)throw Error();
  return Uint8Array.from(binary,c=>c.charCodeAt(0));
}
const utf8=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes);
function filter(code){
  if(!/^UA1-[0-9a-f]{8}-[A-Za-z0-9_-]+$/.test(code))return false;
  const bytes=decode(code.slice(13));
  let hash=2166136261;
  for(const byte of bytes)hash=Math.imul(hash^byte,16777619);
  if((hash>>>0).toString(16).padStart(8,'0')!==code.slice(4,12))return false;
  const json=utf8(bytes),data=JSON.parse(json);
  if(!exact(data,['matrix','ranks','days','quiet','from','until','q','view'])||JSON.stringify(data)!==json)return false;
  const {matrix,ranks,days,quiet,from,until,q,view}=data;
  if(!['1','3','7','30','60','90'].includes(days)||!['all','fav','plan'].includes(view)||typeof quiet!=='boolean'||
    ![from,until].every(t=>t===''||text(t)&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t))||
    !text(q)||q.length>100||/<(?!\s|\d|$)/.test(q)||!Array.isArray(matrix)||matrix.length>50||!text(ranks))return false;
  const ids=new Set(),types=new Set();
  for(const pair of matrix){
    if(!Array.isArray(pair)||pair.length!==2||!text(pair[0])||!/^[A-Za-z -]{1,60}$/.test(pair[0])||
      types.has(pair[0])||!text(pair[1])||!/^[SABCDF?]{1,7}$/.test(pair[1])||
      new Set(pair[1]).size!==pair[1].length)return false;
    types.add(pair[0]);
  }
  for(const entry of ranks.split('.')){
    const id=entry.slice(0,-3);
    if(!/^[sct]\d{1,5}[SABCDF?][SABCDF?-][01]$/.test(entry)||ids.has(id))return false;
    ids.add(id);
  }
  return true;
}
function riven(code){
  if(!/^RV[123]-[A-Za-z0-9_-]{7,1000}$/.test(code))return false;
  const bytes=decode(code.slice(4)),version=Number(code[2]),header=bytes[0],end=bytes.length-2;
  if((header>>6)!==version-1||(header&7)>4||version===3&&(bytes[1]<1||bytes[1]>7))return false;
  const count=[2,3,3,4][(header>>3)&3],nameStart=(version===3?2:1)+Math.ceil(count*6/8);
  if(end<nameStart||!!(header&32)!==(end>nameStart))return false;
  const name=utf8(bytes.subarray(nameStart,end));
  if(!text(name)||/[<>]/.test(name))return false;
  let crc=0xffff;
  for(const value of bytes.subarray(0,end)){
    crc^=value<<8;
    for(let i=0;i<8;i++)crc=((crc<<1)^((crc&0x8000)?0x1021:0))&0xffff;
  }
  return crc===((bytes[end]<<8)|bytes[end+1]);
}
export const validShareId=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
// The tracker identities also determine uniqueness. A board-only rule is a pin.
function validFavoriteItems(kind,items){
  if(!Array.isArray(items)||!items.length||items.length>200)return false;
  const fissures=kind==='fissures';
  if(!fissures&&kind!=='bounties')return false;
  const fields=fissures?['mode','node','missionType']:['board','path','tier','mission','task','search'];
  const seen=new Set();
  return items.every(row=>{
    if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).length!==fields.length||
      !fields.every(key=>Object.hasOwn(row,key)))return false;
    for(const key of fields){
      if(key==='mode')continue;
      const value=row[key];
      if(typeof value!=='string'||value!==value.trim()||value.length>(fissures?150:160)||
        /[\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/.test(value)||
        (key==='search'?/<(?!\s|\d|$)/:/[<>]/).test(value))return false;
    }
    let id;
    if(fissures){
      if(![0,1,2].includes(row.mode)||!row.node)return false;
      id=row.mode+'|'+row.node.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
    }else{
      const {board,path,tier,mission,task,search}=row;
      if(!fields.some(k=>row[k])||!/^[zchevdnt]?$/.test(board)||!['','base','steel','both'].includes(path)||
        !/^(?:[1-7]|[VA][1-3]|N|hunt|field|heist)?$/.test(tier)||mission.startsWith('tau:')||
        board==='t'&&(path||tier||mission||task||search)||mission.startsWith('@')&&!board||
        [mission,task].some(v=>Object.hasOwn(Object.prototype,v)))return false;
      id=fields.map(k=>row[k]).join('\0');
    }
    if(seen.has(id))return false;
    seen.add(id);return true;
  });
}
export function validShare(kind,payload){
  if(typeof payload!=='string'||!payload||payload.length>48000)return false;
  try{
    if(kind==='arbitrations')return payload.length<=4096&&filter(payload);
    if(kind==='riven')return payload.length<=1004&&riven(payload);
    if(kind==='plan'){
      if(payload.length>512)return false;
      const plan=JSON.parse(payload);
      return JSON.stringify(plan)===payload&&unique(plan,10,slot=>text(slot)&&
        /^\d{10}-(SolNode|SettlementNode|ClanNode)\d{1,5}$/.test(slot)&&Number(slot.slice(0,10))%3600===0)&&plan.length>0;
    }
    if(['loadout','fissures','bounties'].includes(kind)&&new TextEncoder().encode(payload).length<=48000){
      const data=JSON.parse(payload);
      return (kind==='loadout'?loadout(data):validFavoriteItems(kind,data))&&JSON.stringify(data)===payload;
    }
  }catch{}
  return false;
}
