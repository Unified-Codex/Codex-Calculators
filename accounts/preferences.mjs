const options = {
  'rc-pal': /^(|gold|red|corpus|grineer|infested|sentient|lotus|wally)$/,
  'rc-pal-manual': /^1$/,
  'riven-language-preference': /^(auto|en|fr|es|pt|it|de|zh|ru|ja|ar|pl)$/,
  'codex-timezone-preference-v1': /^[\w+/.-]{1,80}$/,
  'codex-tools-default-page-v1': /^[a-z][\w-]{0,45}$/,
  'codex-dashboard-intro-v1': /^seen$/,
  'codex-circuit-mode-v1': /^(normal|steel)$/
};
const lists = [
  'codex-hidden-tools-v1','codex-tool-order-v2','codex-calcs-weekly-hidden-v1',
  'codex-bounties-v1-hidden','codex-bounties-v1','riven-calculator-saved-setups-v1'
];
export const purchaseKey='codex-teshin-weekly-purchase-v1',honorsKey='codex-teshin-v1';
const objects = [
  'codex-dashboard-v1','codex-calcs-weekly-tracker-v1',purchaseKey,
  'codex-circuit-wishlist-v1','codex-calcs-relic-settings-v1','codex-loadout-settings-v1',
  'codex-arbitrations-v1','codex-arbitrations-v1-configs','codex-arbitrations-v1-palette',
  honorsKey,'codex-fissure-favorites-v1'
];
export const audioKey='codex-bounties-v1-audio';
export const keys = [...Object.keys(options),...lists,...objects,audioKey];
export const tools=new Set('home dashboard riven weekly fissures arbitrations bounties drops teshin circuit gunco nightwave loadout relic coin duplicate invigorations portau'.split(' '));
const bytes = s => new TextEncoder().encode(s).length;
function safe(item,scope,depth=0,field='') {
  if(depth>10) return false;
  if(typeof item==='string') {
    // Comparisons in plain-text names and filters are ordinary user input.
    const compact=scope==='riven-calculator-saved-setups-v1'&&field==='name'||
      scope==='codex-arbitrations-v1'&&field==='q'||
      scope==='codex-arbitrations-v1-configs'&&['active','0'].includes(field)&&item.startsWith('c:');
    const text=compact?item.replace(/>|<(?=\s|\d|$)/g,''):
      ['name','q','search'].includes(field)?item.replace(/[<>](?=\s|\d|$)/g,''):item;
    return item.length<=512 && !/[<>\x00-\x08]/.test(text);
  }
  if(typeof item==='number') return Number.isFinite(item);
  if(!item || typeof item!=='object') return true;
  return Object.entries(item).every(([k,v])=>
    k.length<=120 && !/[<>]/.test(k) && !['__proto__','prototype','constructor'].includes(k)
    && !/^(?:email|password|session|token|refresh_token|access_token|secret|cookie|authorization)$/i.test(k)
    && safe(v,scope,depth+1,k));
}
export function valid(prefs) {
  try {
    if(!prefs || typeof prefs!=='object' || Array.isArray(prefs) || bytes(JSON.stringify(prefs))>200000) return false;
    return Object.entries(prefs).every(([key,value])=>{
      if(!keys.includes(key) || typeof value!=='string') return false;
      if(Object.hasOwn(options,key)) return options[key].test(value);
      const item=JSON.parse(value);
      // Only the server packs these two settings into one database slot.
      if(key===purchaseKey&&item&&Object.hasOwn(item,'honors'))return false;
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
// Three-way merge by preference. Same-setting collisions require an explicit choice.
export function merge(base,local,cloud,unconfirmed) {
  const prefs={...cloud},conflicts=[];
  for(const k of keys) {
    // An edit undone after a write started can still differ from the server
    // when the write committed but its reply never arrived.
    if(local[k]===base[k] && !unconfirmed?.has(k)) continue;
    if(cloud[k]!==base[k] && local[k]!==cloud[k]) conflicts.push(k);
    if(local[k]===undefined) delete prefs[k]; else prefs[k]=local[k];
  }
  return {prefs,conflicts};
}
