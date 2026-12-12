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
const objects = [
  'codex-dashboard-v1','codex-calcs-weekly-tracker-v1','codex-teshin-weekly-purchase-v1',
  'codex-circuit-wishlist-v1','codex-calcs-relic-settings-v1','codex-loadout-settings-v1',
  'codex-arbitrations-v1','codex-arbitrations-v1-configs','codex-arbitrations-v1-palette',
  'codex-fissure-favorites-v1'
];
export const keys = [...Object.keys(options),...lists,...objects];
const bytes = s => new TextEncoder().encode(s).length;
function safe(item,depth=0) {
  if(depth>10) return false;
  if(typeof item==='string') return item.length<=512 && !/[<>\x00-\x08]/.test(item);
  if(typeof item==='number') return Number.isFinite(item);
  if(!item || typeof item!=='object') return true;
  return Object.entries(item).every(([k,v])=>
    k.length<=120 && !/[<>]/.test(k) && !['__proto__','prototype','constructor'].includes(k)
    && !/^(?:email|password|session|token|refresh_token|access_token|secret|cookie|authorization)$/i.test(k)
    && safe(v,depth+1));
}
export function valid(prefs) {
  try {
    if(!prefs || typeof prefs!=='object' || Array.isArray(prefs) || bytes(JSON.stringify(prefs))>200000) return false;
    return Object.entries(prefs).every(([key,value])=>{
      if(!keys.includes(key) || typeof value!=='string') return false;
      if(Object.hasOwn(options,key)) return options[key].test(value);
      const item=JSON.parse(value);
      return item && typeof item==='object' && Array.isArray(item)===lists.includes(key) && safe(item);
    });
  } catch { return false; }
}
// Three-way merge by preference. Same-setting collisions require an explicit choice.
export function merge(base,local,cloud) {
  const prefs={...cloud},conflicts=[];
  for(const k of keys) {
    if(local[k]===base[k]) continue;
    if(cloud[k]!==base[k] && local[k]!==cloud[k]) conflicts.push(k);
    if(local[k]===undefined) delete prefs[k]; else prefs[k]=local[k];
  }
  return {prefs,conflicts};
}
