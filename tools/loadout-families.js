window.codexFamilies=(()=>{
const CAT=['warframe','primary','secondary','melee','companion','archgun'];
// One roll per equipment family. Preserve true one-off names such as Kuva Bramma.
const PREFIX=/^(?:MK1[-\s]*|Kuva |Tenet |Coda |Prisma |Telos |Synoid |Rakta |Vaykor |Secura |Sancti |Dex |Carmine |Mara |Mutalist |Proboscis )/i;
const SUFFIX=/(?: Prime| Vandal| Wraith| Umbra)$/i;
const NATIVE_INCARNON=new Set(['felarx','innodem','laetum','phenmor','praedos','onos','ruvox','thalys']);
const GENESIS_INCARNON=new Set(window.codexGenesisWeeks.flat().map(n=>n.toLowerCase()));
function familyName(raw,cat){let n=String(raw||'').trim();if(cat==='warframe'&&/^(?:sirius\s*(?:&|and)\s*orion|orion\s*(?:&|and)\s*sirius|sirius|orion)$/i.test(n))return 'Sirius & Orion';if(cat==='warframe'&&/^Excalibur Umbra$/i.test(n))return 'Excalibur';
 let previous='';for(let i=0;i<4&&n!==previous;i++){previous=n;n=n.replace(PREFIX,'').replace(SUFFIX,'').trim();}
 if(cat==='melee'&&/^pangolin$/i.test(n))n='Pangolin Sword';
 if(cat==='archgun'&&/^Dual Decurions$/i.test(n))n='Dual Decurion';
 return n||String(raw||'').trim();}
function familyKey(cat,name){return cat+'|'+familyName(name,cat).toLocaleLowerCase('en-US');}
function keyOf(cat,obj){return familyKey(cat,obj.name);}
function canonicalExclusions(items){return [...new Set((Array.isArray(items)?items:[]).filter(x=>typeof x==='string'&&x.includes('|')&&CAT.includes(x.split('|')[0])).map(x=>{const [cat,...rest]=x.split('|');return familyKey(cat,rest.join('|'));}))].slice(0,5000);}
function makeFamilies(items,cat){const groups=new Map();for(const item of items){if(!item||typeof item.name!=='string'||typeof item.id!=='string'||item.name.trim().length<2||item.name.length>95||item.id.length>250)continue;
 const names=[item.name,...(Array.isArray(item.aliases)?item.aliases:[])].filter(x=>typeof x==='string'&&x.trim().length>=2);
 const root=familyName(item.name,cat),key=root.toLocaleLowerCase('en-US');
 let group=groups.get(key);if(!group){group={root,all:new Set(),direct:false,source:[]};groups.set(key,group);}
 names.forEach(n=>group.all.add(n.trim()));group.source.push(item.name.trim());if(item.name.trim().toLocaleLowerCase('en-US')===key)group.direct=true;
 }
 return [...groups.values()].map(g=>{const names=[...g.all],single=g.source[0];const specialOnly=/^(?:Kuva |Tenet |Coda )/i.test(single),trueStandalone=new Set(['gotva prime','dakra prime','reaper prime','vadarya prime','euphona prime','sagek prime','galariak prime']).has(single.toLowerCase());
 const name=g.direct||names.length>1||(!specialOnly&&!trueStandalone)?g.root:single;
 return {id:'family:'+cat+':'+g.root.toLocaleLowerCase('en-US'),name,aliases:names.filter(x=>x!==name).sort((a,b)=>a.localeCompare(b))};
 }).sort((a,b)=>a.name.localeCompare(b.name));}
function isNative(cat,item){return ['primary','secondary','melee'].includes(cat)&&NATIVE_INCARNON.has(familyName(item?.name||'',cat).toLowerCase());}
function isGenesis(cat,item){return ['primary','secondary','melee'].includes(cat)&&GENESIS_INCARNON.has(familyName(item?.name||'',cat).toLowerCase());}

return {CAT,familyKey,keyOf,canonicalExclusions,makeFamilies,isNative,isGenesis};
})();
