import assert from 'node:assert/strict';
const floors={Missions:9000,Relics:16000,'Enemy Drops':8500,Bounties:1800,Keys:550,Sorties:14,'Dynamic Rewards':650};
const chance=n=>Number.isFinite(n)&&n>0&&n<=100;
export function validateDrops(data){
  assert.equal(data.schema,2);
  const counts=new Map();
  for(const r of data.rows){
    assert(Array.isArray(r)&&r.length===8&&[0,1,2,3,5,7].every(i=>typeof r[i]==='string'));
    assert(r[0]&&r[1].trim()&&r[3].trim()&&!/^(enemy|unknown|source)$/i.test(r[1].trim()));
    assert(chance(r[4])&&(r[6]===null||chance(r[6])),'Invalid drop chance');
    counts.set(r[0],(counts.get(r[0])||0)+1);
  }
  for(const [name,min] of Object.entries(floors))assert(counts.get(name)>=min,name+' coverage');
  assert.deepEqual(Object.fromEntries(counts),data.coverage);
}
export function validateLoadouts(data){
  assert.equal(data.schema,2);
  for(const [name,min] of Object.entries({warframe:50,primary:75,secondary:65,melee:90,companion:12,archgun:10})){
    const items=data.categories[name];
    assert(items.length>=min&&items.every(i=>typeof i.name==='string'&&i.name.trim()&&typeof i.id==='string'&&i.id&&Array.isArray(i.aliases)),name);
    assert.equal(new Set(items.map(i=>i.id)).size,items.length);
  }
}
// Only the deployed copy is packed. Keep the source rows readable for data maintenance.
export function packDrops(data){
  const dictionaries=Array.from({length:8},()=>new Map());
  const columns=dictionaries.map(()=>[]);
  for(const row of data.rows)row.forEach((value,i)=>{
    const dict=dictionaries[i];
    if(!dict.has(value))dict.set(value,dict.size);
    columns[i].push(dict.get(value));
  });
  const {rows,checked_at,...meta}=data;
  return {...meta,updated_at:data.updated_at||checked_at,schema:3,dictionaries:dictionaries.map(m=>[...m.keys()]),columns};
}
