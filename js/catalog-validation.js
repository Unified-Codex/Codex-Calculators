// One contract for the publisher, browser and offline cache. No DOM dependencies.
globalThis.codexCatalog=(()=>{
  const floors={Missions:9000,Relics:16000,'Enemy Drops':8500,Bounties:1800,Keys:550,Sorties:14,'Dynamic Rewards':650};
  const equipment={warframe:50,primary:75,secondary:65,melee:90,companion:12,archgun:10};
  const chance=n=>Number.isFinite(n)&&n>0&&n<=100;
  const string=v=>typeof v==='string';
  const check=(ok,label)=>{if(!ok)throw Error('Invalid catalog '+label)};
  function drops(data){
    const {schema,columns,dictionaries,coverage,rows}=data||{};
    const packed=schema===3;
    if(packed){
      for(const a of [columns,dictionaries])check(Array.isArray(a)&&a.length===8&&a.every(Array.isArray),'columns');
      check(columns.every(c=>c.length===columns[0].length),'alignment');
    }else check(schema===2&&Array.isArray(rows),'schema');
    const length=packed?columns[0].length:rows.length;
    const counts=Object.create(null),buffer=[];
    for(let i=0;i<length;i++){
      if(packed)for(let j=0;j<8;j++){
        const index=columns[j][i];
        check(Number.isInteger(index)&&index>=0&&index<dictionaries[j].length,'index');
        buffer[j]=dictionaries[j][index];
      }
      const r=packed?buffer:rows[i];
      check(Array.isArray(r)&&r.length===8&&[0,1,2,3,5,7].every(k=>string(r[k])),'row');
      check(r[0]&&r[1].trim()&&r[3].trim()&&!/^(enemy|unknown|source)$/i.test(r[1].trim()),'source');
      check(chance(r[4])&&(r[6]===null||chance(r[6])),'chance');
      counts[r[0]]=(counts[r[0]]||0)+1;
    }
    for(const [name,min] of Object.entries(floors))check(counts[name]>=min,name);
    check(coverage&&Object.keys(coverage).length===Object.keys(counts).length&&Object.keys(counts).every(k=>counts[k]===coverage[k]),'coverage');
    if(data.sections!==undefined){
      check(Array.isArray(data.sections)&&data.sections.length&&data.sections[0]?.[0]===0,'sections');
      let previous=-1;
      for(const part of data.sections){
        check(Array.isArray(part)&&Number.isInteger(part[0])&&part[0]>previous&&part[0]<length&&string(part[1]),'section');
        previous=part[0];
      }
    }
    return data;
  }
  function loadouts(data){
    check(data?.schema===2,'equipment schema');
    for(const [name,min] of Object.entries(equipment)){
      const a=data.categories?.[name];
      check(Array.isArray(a)&&a.length>=min&&a.every(i=>string(i?.name)&&i.name.trim().length>=2&&i.name.length<=95&&string(i.id)&&i.id.trim()&&i.id.length<=250&&Array.isArray(i.aliases)&&i.aliases.every(string)),name);
      check(new Set(a.map(i=>i.id)).size===a.length,name+' ids');
    }
    return data;
  }
  return {drops,loadouts,equipment};
})();
