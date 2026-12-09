import '../js/catalog-validation.js';
export const {drops:validateDrops,loadouts:validateLoadouts}=globalThis.codexCatalog;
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
