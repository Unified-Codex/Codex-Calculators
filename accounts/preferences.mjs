const timeKey='codex-timezone-preference-v1';
const options = {
  'rc-pal': /^(|gold|red|corpus|grineer|infested|sentient|lotus|wally)$/,
  'rc-pal-manual': /^1$/,
  'riven-language-preference': /^(auto|en|fr|es|pt|it|de|zh|zh-Hant|ru|ja|ar|pl|ko|tr|uk|th)$/,
  [timeKey]: /^[\w+/.-]{1,80}$/,
  'codex-tools-default-page-v1': /^[a-z][\w-]{0,45}$/,
  'codex-dashboard-intro-v1': /^seen$/,
  'codex-circuit-mode-v1': /^(normal|steel)$/
};
export const groupKey='codex-favorite-groups-v1',fissureKey='codex-fissure-favorites-v1';
const lists = [
  'codex-hidden-tools-v1','codex-tool-order-v2','codex-calcs-weekly-hidden-v1',
  'codex-bounties-v1-hidden','codex-bounties-v1','riven-calculator-saved-setups-v1',groupKey
];
export const purchaseKey='codex-teshin-weekly-purchase-v1',honorsKey='codex-teshin-v1';
const objects = [
  'codex-dashboard-v1','codex-calcs-weekly-tracker-v1',purchaseKey,
  'codex-circuit-wishlist-v1','codex-calcs-relic-settings-v1','codex-loadout-settings-v1',
  'codex-arbitrations-v1','codex-arbitrations-v1-configs','codex-arbitrations-v1-palette',
  honorsKey,fissureKey
];
export const audioKey='codex-bounties-v1-audio';
export const keys = [...Object.keys(options),...lists,...objects,audioKey];
export const tools=new Set('home dashboard riven weekly fissures arbitrations bounties drops teshin circuit gunco nightwave loadout relic coin duplicate ehp invigorations portau'.split(' '));
const bytes = s => new TextEncoder().encode(s).length;
function safe(item,scope,depth=0,field='') {
  if(depth>10) return false;
  if(typeof item==='string') {
    // Comparisons in plain-text names and filters are ordinary user input.
    const compact=scope==='riven-calculator-saved-setups-v1'&&field==='name'||
      scope===groupKey&&field==='name'||
      (scope===groupKey||scope==='codex-bounties-v1')&&field==='search'||
      scope==='codex-arbitrations-v1'&&field==='q'||
      scope==='codex-arbitrations-v1-configs'&&['active','0'].includes(field)&&item.startsWith('c:');
    const text=compact?item.replace(/>|<(?=\s|\d|$)/g,''):
      ['name','q','search'].includes(field)?item.replace(/[<>](?=\s|\d|$)/g,''):item;
    return item.length<=512 && !/[<>\x00-\x08]/.test(text);
  }
  if(typeof item==='number') return Number.isFinite(item);
  if(!item || typeof item!=='object') return true;
  // Only JSON.parse results reach this walk. Avoid materializing a second
  // tree of [key, value] pairs for every saved setup, on both channel ends.
  if(Array.isArray(item)){
    for(let i=0;i<item.length;i++)if(!safe(item[i],scope,depth+1,String(i)))return false;
    return true;
  }
  for(const k in item){
    if(!Object.hasOwn(item,k))continue;
    if(k.length>120||/[<>]/.test(k)||k==='__proto__'||k==='prototype'||k==='constructor'||
      /^(?:email|password|session|token|refresh_token|access_token|secret|cookie|authorization)$/i.test(k)||
      !safe(item[k],scope,depth+1,k))return false;
  }
  return true;
}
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
function validFavoriteGroups(groups){
  if(!Array.isArray(groups)||new Set(groups.map(g=>g?.id)).size!==groups.length)return false;
  return groups.every(g=>g&&typeof g==='object'&&Object.keys(g).length===5&&
    typeof g.id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(g.id)&&
    typeof g.by==='string'&&/^[A-Za-z0-9_]{3,20}$/.test(g.by)&&
    typeof g.name==='string'&&g.name.length>0&&g.name.length<=40&&g.name===g.name.trim()&&
    !/[\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/.test(g.name)&&
    validFavoriteItems(g.kind,g.items)&&bytes(JSON.stringify(g.items))<=48000);
}
export function valid(prefs) {
  try {
    if(!prefs || typeof prefs!=='object' || Array.isArray(prefs) || bytes(JSON.stringify(prefs))>200000) return false;
    return Object.entries(prefs).every(([key,value])=>{
      if(!keys.includes(key) || typeof value!=='string') return false;
      if(Object.hasOwn(options,key)) return options[key].test(value);
      const item=JSON.parse(value);
      // Only the server can pack multiple settings into a database slot.
      if(key===purchaseKey&&item&&Object.hasOwn(item,'honors'))return false;
      if(key===fissureKey&&item&&Object.hasOwn(item,'favoriteGroups'))return false;
      if(key===groupKey&&!validFavoriteGroups(item))return false;
      if(key===audioKey||key===honorsKey){
        if(!item||!['','void','sonar','orokin','surge','zarium','cache','duviri','clem','ordis','wally','arbiter'].includes(item.sound)||
          !Number.isFinite(item.volume)||item.volume<1||item.volume>100)return false;
        if(key===audioKey)return Object.keys(item).length===2;
        const ids=item.favorites;
        return Object.keys(item).length===3&&Array.isArray(ids)&&ids.length<=8&&new Set(ids).size===ids.length&&
          ids.every(id=>['umbra','kuva','kitgun','forma','zaw','endo','rifle','shotgun'].includes(id));
      }
      return item && typeof item==='object' && Array.isArray(item)===lists.includes(key) && safe(item,key);
    });
  } catch { return false; }
}
// A null revision represents a confirmed missing row only. A bootstrap
// or recovery read also needs the per-tab owner proof to protect drafts.
export function validSnapshot(data,request){
  const proof=value=>typeof value==='string'&&/^[\w-]{43}$/.test(value);
  if(!proof(data?.binding)||!valid(data.prefs)||request.challenge&&!proof(data.owner))return false;
  if(data.revision===null)return !request.prefs&&Object.keys(data.prefs).length===0;
  if(typeof data.revision!=='string'||!data.revision)return false;
  return !request.prefs||keys.every(k=>data.prefs[k]===request.prefs[k]);
}
// The account stores two controls in one setting. Older unprefixed zones
// use the automatic clock, and a missing setting defaults to both automatic.
function mergeTime(base,local,cloud){
  if(local===base||local===undefined||cloud===undefined)return;
  const split=value=>/^(h12|h23)\/(.+)$/.exec(value)?.slice(1)??['auto',value];
  const before=split(base??'auto'),mine=split(local),theirs=split(cloud);
  for(let i=0;i<2;i++){
    if(mine[i]===before[i])mine[i]=theirs[i];
    else if(theirs[i]!==before[i]&&mine[i]!==theirs[i])return;
  }
  const value=mine[0]==='auto'?mine[1]:mine.join('/');
  if(options[timeKey].test(value))return value;
}
// Three-way merge by preference. Same-setting collisions require an explicit choice.
export function merge(base,local,cloud,unconfirmed) {
  const prefs={...cloud},conflicts=[];
  for(const k of keys) {
    // An edit undone after a write started can still differ from the server
    // when the write committed but its reply never arrived.
    if(local[k]===base[k] && !unconfirmed?.has(k)) continue;
    if(cloud[k]!==base[k] && local[k]!==cloud[k]){
      if(k===timeKey){
        const value=mergeTime(base[k],local[k],cloud[k]);
        if(value!==undefined){prefs[k]=value;continue}
      }
      conflicts.push(k);
    }
    if(local[k]===undefined) delete prefs[k]; else prefs[k]=local[k];
  }
  return {prefs,conflicts};
}
